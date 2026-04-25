import time
import uuid
from typing import Dict, Any
from app.database import redis_client

class Watchtower:
    def __init__(self):
        self.redis = redis_client

    def _track_unique_values(self, key: str, value: str, window_seconds: int) -> int:
        """Tracks unique values (e.g., IPs or Endpoints) in a sliding window using ZSET"""
        now = time.time()
        pipeline = self.redis.pipeline()
        pipeline.zremrangebyscore(key, 0, now - window_seconds)
        pipeline.zadd(key, {value: now})
        pipeline.expire(key, window_seconds)
        pipeline.zcard(key)
        return pipeline.execute()[-1]

    def _track_event_count(self, key: str, window_seconds: int) -> int:
        """Tracks number of events in a sliding window using ZSET"""
        now = time.time()
        event_id = f"{now}-{uuid.uuid4().hex[:8]}"
        pipeline = self.redis.pipeline()
        pipeline.zremrangebyscore(key, 0, now - window_seconds)
        pipeline.zadd(key, {event_id: now})
        pipeline.expire(key, window_seconds)
        pipeline.zcard(key)
        return pipeline.execute()[-1]

    def analyze_request(self, token: str, ip_address: str, endpoint: str) -> Dict[str, Any]:
        """
        Run all Watchtower rules on the incoming request.
        Rules:
        A: Token Replay (>2 IPs in 5 mins) -> High Severity
        B: Rate Abuse (>50 reqs in 60 secs) -> Medium Severity
        C: Abnormal Endpoint Switching (>=10 endpoints in 2 mins) -> Low/Medium Severity
        """
        # If no token, we track by IP as the identifier to still prevent single-IP rate abuse
        identifier = f"token:{token}" if token != "anonymous" else f"ip:{ip_address}"

        ip_key = f"wt:ips:{identifier}"
        rate_key = f"wt:rate:{identifier}"
        endpoint_key = f"wt:endpoints:{identifier}"

        # Rule A: Token Replay
        # Only tracks for actual authenticated tokens
        if token != "anonymous":
            unique_ips = self._track_unique_values(ip_key, ip_address, 300) # 5 minutes
            if unique_ips > 2:
                return {
                    "flagged": True,
                    "reason": f"Token accessed from {unique_ips} different IPs in 5 minutes.",
                    "severity": "high",
                    "rule": "TOKEN_REPLAY"
                }

        # Rule B: Rate Abuse
        req_count = self._track_event_count(rate_key, 60) # 60 seconds
        if req_count > 50:
            return {
                "flagged": True,
                "reason": f"More than 50 requests ({req_count}) within 60 seconds.",
                "severity": "medium",
                "rule": "RATE_ABUSE"
            }

        # Rule C: Abnormal Endpoint Switching
        unique_endpoints = self._track_unique_values(endpoint_key, endpoint, 120) # 2 minutes
        if unique_endpoints >= 10:
            return {
                "flagged": True,
                "reason": f"Accessed {unique_endpoints} unique endpoints in 2 minutes.",
                "severity": "low",
                "rule": "WORKFLOW_ABUSE"
            }

        return {
            "flagged": False,
            "reason": "Traffic pattern normal.",
            "severity": "none",
            "rule": "NONE"
        }

watchtower_engine = Watchtower()
