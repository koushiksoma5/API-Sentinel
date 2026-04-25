from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query, HTTPException
from typing import List, Optional
import asyncio
from datetime import datetime, timezone
import json
import threading

from app.database import redis_client, SessionLocal
from app.models.api_log import APILog
from app.models.blocked_token import BlockedToken
from app.models.threat_event import ThreatEvent
from app.services.events import event_bus, THREAT_CHANNEL
from app.services.shieldcore import shieldcore_engine
from sqlalchemy.orm import Session
from sqlalchemy import func, desc

router = APIRouter()


# ─────────────────────────────────────────────────────
# WebSocket Connection Manager
# ─────────────────────────────────────────────────────

class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast(self, message: str):
        disconnected = []
        for connection in self.active_connections:
            try:
                await connection.send_text(message)
            except Exception:
                disconnected.append(connection)
        for conn in disconnected:
            self.disconnect(conn)


manager = ConnectionManager()


# ─────────────────────────────────────────────────────
# Helper: Gather dashboard stats
# ─────────────────────────────────────────────────────

from datetime import datetime, timezone

def get_dashboard_stats():
    db = SessionLocal()
    try:
        total_logs = db.query(APILog).count()
        blocked_count = db.query(BlockedToken).filter(
            BlockedToken.expires_at > datetime.now(timezone.utc)
        ).count()

        recent_blocks = db.query(BlockedToken).filter(
            BlockedToken.expires_at > datetime.now(timezone.utc)
        ).order_by(
            BlockedToken.blocked_at.desc()
        ).limit(10).all()
        alerts = [
            {
                "token": b.token,
                "reason": b.reason,
                "severity": b.severity,
                "timestamp": b.blocked_at.isoformat()
            } for b in recent_blocks
        ]

        active_tokens = len(redis_client.keys("wt:rate:*"))

        # Threat counts by severity
        high_count = db.query(ThreatEvent).filter(ThreatEvent.severity == "high").count()
        medium_count = db.query(ThreatEvent).filter(ThreatEvent.severity == "medium").count()
        low_count = db.query(ThreatEvent).filter(ThreatEvent.severity == "low").count()

        return {
            "total_requests": total_logs,
            "blocked_tokens": blocked_count,
            "active_tokens": active_tokens,
            "alerts": alerts,
            "requests_per_second": active_tokens * 2,
            "threat_breakdown": {
                "high": high_count,
                "medium": medium_count,
                "low": low_count,
            }
        }
    finally:
        db.close()


# ─────────────────────────────────────────────────────
# WebSocket: Real-time stats + event-driven alerts
# ─────────────────────────────────────────────────────

@router.websocket("/ws/stats")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    
    stop_event = asyncio.Event()
    
    async def pubsub_listener():
        """Listen for threat events AND live scan results from Redis."""
        pubsub = redis_client.pubsub()
        pubsub.subscribe(THREAT_CHANNEL, "LIVE_SCAN_RESULT")
        try:
            while not stop_event.is_set():
                message = await asyncio.to_thread(pubsub.get_message, True, 0.1)
                if message and message["type"] == "message":
                    channel = message["channel"].decode('utf-8')
                    event_data = json.loads(message["data"])
                    
                    if channel == THREAT_CHANNEL:
                        event_msg = json.dumps({"type": "threat_event", "data": event_data})
                    elif channel == "LIVE_SCAN_RESULT":
                        event_msg = json.dumps({"type": "live_scan", "data": event_data})
                    
                    try:
                        await websocket.send_text(event_msg)
                    except Exception:
                        break
        except Exception:
            pass
        finally:
            pubsub.unsubscribe()
            pubsub.close()
    
    # Start the Pub/Sub listener in background
    listener_task = asyncio.create_task(pubsub_listener())
    
    try:
        while True:
            stats = await asyncio.to_thread(get_dashboard_stats)
            stats_msg = json.dumps({"type": "stats_update", "data": stats})
            await websocket.send_text(stats_msg)
            await asyncio.sleep(1)
    except Exception as e:
        print(f"WebSocket error: {e}")
    finally:
        stop_event.set()
        listener_task.cancel()
        manager.disconnect(websocket)


# ─────────────────────────────────────────────────────
# REST API: Dashboard Stats (HTTP fallback)
# ─────────────────────────────────────────────────────

@router.get("/api/stats")
def api_stats():
    return get_dashboard_stats()


# ─────────────────────────────────────────────────────
# REST API: Paginated API Logs
# ─────────────────────────────────────────────────────

@router.get("/api/logs")
def api_logs(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    token: Optional[str] = None,
    ip: Optional[str] = None,
    endpoint: Optional[str] = None
):
    db = SessionLocal()
    try:
        query = db.query(APILog)

        if token:
            query = query.filter(APILog.token.ilike(f"%{token}%"))
        if ip:
            query = query.filter(APILog.ip_address.ilike(f"%{ip}%"))
        if endpoint:
            query = query.filter(APILog.endpoint.ilike(f"%{endpoint}%"))

        total = query.count()
        logs = query.order_by(desc(APILog.timestamp)).offset(
            (page - 1) * limit
        ).limit(limit).all()

        return {
            "total": total,
            "page": page,
            "limit": limit,
            "total_pages": (total + limit - 1) // limit,
            "data": [
                {
                    "id": log.id,
                    "token": log.token,
                    "ip_address": log.ip_address,
                    "endpoint": log.endpoint,
                    "method": log.method,
                    "response_time": round(log.response_time, 2),
                    "status_code": log.status_code,
                    "timestamp": log.timestamp.isoformat() if log.timestamp else None
                }
                for log in logs
            ]
        }
    finally:
        db.close()


# ─────────────────────────────────────────────────────
# REST API: Blocked Tokens
# ─────────────────────────────────────────────────────

@router.get("/api/blocked-tokens")
def api_blocked_tokens():
    db = SessionLocal()
    try:
        tokens = db.query(BlockedToken).order_by(
            desc(BlockedToken.blocked_at)
        ).all()
        return {
            "data": [
                {
                    "id": t.id,
                    "token": t.token,
                    "reason": t.reason,
                    "severity": t.severity,
                    "blocked_at": t.blocked_at.isoformat() if t.blocked_at else None,
                    "expires_at": t.expires_at.isoformat() if t.expires_at else None,
                    "is_active": t.expires_at > datetime.now(timezone.utc) if t.expires_at else True
                }
                for t in tokens
            ]
        }
    finally:
        db.close()


# ─────────────────────────────────────────────────────
# REST API: Unblock a Token
# ─────────────────────────────────────────────────────

@router.post("/api/unblock/{token}")
def api_unblock_token(token: str):
    from app.services.events import event_bus
    success = shieldcore_engine.unblock_token(token)
    if success:
        event_bus.publish_event("TOKEN_UNBLOCKED", {
            "token": token,
            "reason": "Manually unblocked by operator",
            "severity": "none",
            "action_taken": "UNBLOCKED"
        })
        return {"message": f"Token '{token}' has been unblocked."}
    raise HTTPException(status_code=404, detail="Token not found or already unblocked.")


# ─────────────────────────────────────────────────────
# REST API: Threat Timeline
# ─────────────────────────────────────────────────────

@router.get("/api/threat-timeline")
def api_threat_timeline(
    page: int = Query(1, ge=1),
    limit: int = Query(30, ge=1, le=100),
):
    db = SessionLocal()
    try:
        total = db.query(ThreatEvent).count()
        events = db.query(ThreatEvent).order_by(
            desc(ThreatEvent.timestamp)
        ).offset((page - 1) * limit).limit(limit).all()

        return {
            "total": total,
            "page": page,
            "limit": limit,
            "data": [
                {
                    "id": e.id,
                    "token": e.token,
                    "ip_address": e.ip_address,
                    "rule": e.rule,
                    "severity": e.severity,
                    "reason": e.reason,
                    "action_taken": e.action_taken,
                    "anomaly_score": e.anomaly_score,
                    "timestamp": e.timestamp.isoformat() if e.timestamp else None
                }
                for e in events
            ]
        }
    finally:
        db.close()
