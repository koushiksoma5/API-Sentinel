"""
Backend simulation endpoints — allows triggering attack patterns 
directly from the frontend dashboard without needing a Python script.
"""
import time
import random
import threading
from fastapi import APIRouter, BackgroundTasks
from pydantic import BaseModel
from typing import Optional

from app.utils.security import create_access_token
from app.database import redis_client, SessionLocal
from app.models.api_log import APILog
from app.utils.logger import sync_save_log
from app.services.watchtower import watchtower_engine
from app.services.ml_engine import ml_engine_svc
from app.services.shieldcore import shieldcore_engine
from app.services.events import event_bus
from app.utils.logger import sync_save_threat_event

router = APIRouter()


def _run_detection_pipeline(token: str, ip_address: str, endpoint: str, response_time: float):
    """Run the full Watchtower + ML + ShieldCore pipeline for a simulated request."""
    # 1. Save the API log
    log_data = {
        "token": token,
        "ip_address": ip_address,
        "endpoint": endpoint,
        "method": "GET",
        "response_time": response_time,
        "status_code": 200
    }
    sync_save_log(log_data)

    # 2. Rule-based detection
    rule_result = watchtower_engine.analyze_request(token, ip_address, endpoint)

    # 3. ML-based detection
    identifier = f"token:{token}" if token != "anonymous" else f"ip:{ip_address}"
    req_freq = watchtower_engine.redis.zcard(f"wt:rate:{identifier}") or 1
    unique_ips = watchtower_engine.redis.zcard(f"wt:ips:{identifier}") or 1
    unique_endpoints = watchtower_engine.redis.zcard(f"wt:endpoints:{identifier}") or 1

    ml_features = {
        "req_freq": req_freq,
        "unique_ips": unique_ips,
        "resp_time": response_time,
        "endpoint_div": unique_endpoints
    }
    ml_result = ml_engine_svc.predict_anomaly(ml_features)

    # 4. Aggregate
    final_result = None
    severity_rank = {"none": 0, "low": 1, "medium": 2, "high": 3}
    if rule_result["flagged"] and ml_result["flagged"]:
        final_result = rule_result if severity_rank[rule_result["severity"]] >= severity_rank[ml_result["severity"]] else ml_result
    elif rule_result["flagged"]:
        final_result = rule_result
    elif ml_result["flagged"]:
        final_result = ml_result

    # 5. Execute defense + publish event
    if final_result:
        shieldcore_engine.execute_defense(token, final_result)
        severity = final_result.get("severity", "none")
        action_taken = "BLOCKED" if severity == "high" else "THROTTLED" if severity == "medium" else "LOGGED"
        event_type = "TOKEN_BLOCKED" if severity == "high" else "TOKEN_THROTTLED" if severity == "medium" else "THREAT_DETECTED"

        threat_data = {
            "token": token,
            "ip_address": ip_address,
            "rule": final_result.get("rule", "UNKNOWN"),
            "severity": severity,
            "reason": final_result.get("reason", ""),
            "action_taken": action_taken,
        }
        sync_save_threat_event(threat_data)
        event_bus.publish_event(event_type, {**threat_data, "endpoint": endpoint})

    return final_result


# ─────────────────────────────────────────────────────
# Simulation: Normal Traffic
# ─────────────────────────────────────────────────────
def _simulate_normal_traffic():
    """Send 8 normal requests with random tokens."""
    results = []
    for i in range(8):
        token = f"normal-user-{random.randint(1, 5)}"
        ip = f"10.0.1.{random.randint(1, 50)}"
        resp_time = random.uniform(30, 150)
        result = _run_detection_pipeline(token, ip, "/api/protected", resp_time)
        results.append({"request": i + 1, "token": token, "flagged": bool(result)})
        time.sleep(0.2)
    return results


# ─────────────────────────────────────────────────────
# Simulation: Rate Abuse
# ─────────────────────────────────────────────────────
def _simulate_rate_abuse():
    """Flood 60 requests from one token to trigger rate abuse."""
    token = f"rate-abuser-{random.randint(100, 999)}"
    ip = f"10.0.2.{random.randint(1, 10)}"
    blocked = 0
    for i in range(60):
        result = _run_detection_pipeline(token, ip, "/api/protected", random.uniform(20, 80))
        if result and result.get("flagged"):
            blocked += 1
        time.sleep(0.03)
    return {"token": token, "total_requests": 60, "flagged": blocked}


# ─────────────────────────────────────────────────────
# Simulation: Token Replay (Multi-IP)
# ─────────────────────────────────────────────────────
def _simulate_token_replay():
    """Same token from 5 different IPs."""
    token = f"stolen-token-{random.randint(100, 999)}"
    ips = [f"192.168.{random.randint(1, 255)}.{random.randint(1, 255)}" for _ in range(5)]
    results = []
    for ip in ips:
        result = _run_detection_pipeline(token, ip, "/api/protected", random.uniform(50, 120))
        results.append({"ip": ip, "flagged": bool(result and result.get("flagged"))})
        time.sleep(0.3)
    return {"token": token, "ips_used": len(ips), "results": results}


# ─────────────────────────────────────────────────────
# Simulation: Endpoint Scanning
# ─────────────────────────────────────────────────────
def _simulate_endpoint_scan():
    """Rapidly cycle through 12 unique endpoints."""
    token = f"scanner-{random.randint(100, 999)}"
    ip = f"10.0.3.{random.randint(1, 10)}"
    endpoints = ["/api/protected", "/api/data/1", "/api/data/2", "/api/data/3",
                 "/api/data/4", "/api/data/5", "/api/data/6", "/api/data/7",
                 "/api/data/8", "/api/data/9", "/api/data/10", "/api/data/11"]
    flagged = 0
    for ep in endpoints:
        result = _run_detection_pipeline(token, ip, ep, random.uniform(40, 100))
        if result and result.get("flagged"):
            flagged += 1
        time.sleep(0.1)
    return {"token": token, "endpoints_scanned": len(endpoints), "flagged": flagged}


# ─────────────────────────────────────────────────────
# Simulation: Combined Attack
# ─────────────────────────────────────────────────────
def _simulate_combined():
    """Run rate abuse + endpoint scan simultaneously."""
    results = {}

    def rate():
        results["rate_abuse"] = _simulate_rate_abuse()

    def scan():
        results["endpoint_scan"] = _simulate_endpoint_scan()

    t1 = threading.Thread(target=rate)
    t2 = threading.Thread(target=scan)
    t1.start()
    t2.start()
    t1.join()
    t2.join()
    return results


# ─────────────────────────────────────────────────────
# API Endpoints
# ─────────────────────────────────────────────────────

ATTACK_MAP = {
    "normal": ("Normal Traffic", _simulate_normal_traffic),
    "rate_abuse": ("Rate Abuse (Burst)", _simulate_rate_abuse),
    "token_replay": ("Token Replay (Multi-IP)", _simulate_token_replay),
    "endpoint_scan": ("Endpoint Scanning", _simulate_endpoint_scan),
    "combined": ("Combined Attack", _simulate_combined),
}


@router.get("/api/simulator/patterns")
def list_patterns():
    """List available attack patterns."""
    return {
        "patterns": [
            {"id": key, "name": name, "description": _get_description(key)}
            for key, (name, _) in ATTACK_MAP.items()
        ]
    }


@router.post("/api/simulator/run/{pattern_id}")
def run_simulation(pattern_id: str, background_tasks: BackgroundTasks):
    """Trigger an attack simulation. Runs in background for real-time effect."""
    if pattern_id not in ATTACK_MAP:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail=f"Unknown pattern: {pattern_id}")

    name, func = ATTACK_MAP[pattern_id]

    # Run in background so the API returns immediately and the user sees
    # events flow into the dashboard in real-time via WebSocket
    background_tasks.add_task(func)

    return {
        "status": "started",
        "pattern": name,
        "message": f"Simulation '{name}' is running. Watch the dashboard for real-time events!"
    }


@router.post("/api/simulator/run-all")
def run_all_simulations(background_tasks: BackgroundTasks):
    """Run all attack patterns sequentially."""
    def _run_all():
        for key, (name, func) in ATTACK_MAP.items():
            func()
            time.sleep(1)

    background_tasks.add_task(_run_all)
    return {
        "status": "started",
        "message": "Running all attack patterns sequentially. Watch the dashboard!"
    }


def _get_description(key):
    descriptions = {
        "normal": "8 normal requests from random users (baseline — should NOT trigger defenses)",
        "rate_abuse": "60 burst requests from one token (triggers >50 req/min RATE_ABUSE rule)",
        "token_replay": "Same token from 5 different IPs (triggers >2 IPs TOKEN_REPLAY rule)",
        "endpoint_scan": "Rapid cycling through 12 endpoints (triggers ≥10 endpoint WORKFLOW_ABUSE rule)",
        "combined": "Rate abuse + endpoint scan running simultaneously (multi-vector attack)",
    }
    return descriptions.get(key, "")
