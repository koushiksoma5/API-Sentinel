import time
from datetime import datetime, timedelta, timezone
from typing import Optional

from app.database import redis_client, SessionLocal
from app.models.blocked_token import BlockedToken
from sqlalchemy.orm import Session


class ShieldCore:
    def __init__(self):
        self.redis = redis_client
        self.BLOCK_DURATION = 1800

    def _sync_save_block(self, token, reason, severity, duration):
        db = SessionLocal()
        try:
            now_utc = datetime.now(timezone.utc)
            existing = db.query(BlockedToken).filter(BlockedToken.token == token).first()
            if existing:
                existing.expires_at = now_utc + timedelta(seconds=duration)
                existing.reason = reason
                existing.severity = severity
            else:
                new_block = BlockedToken(
                    token=token, reason=reason, severity=severity,
                    expires_at=now_utc + timedelta(seconds=duration)
                )
                db.add(new_block)
            db.commit()
        except Exception as e:
            print(f"Error saving block to DB: {e}")
            db.rollback()
        finally:
            db.close()

    def execute_defense(self, token, analysis_result):
        if token == "anonymous" or not analysis_result.get("flagged"):
            return None
        severity = analysis_result.get("severity")
        reason = analysis_result.get("reason")
        block_key = f"shield:block:{token}"
        throttle_key = f"shield:throttle:{token}"
        if severity == "high":
            self.redis.setex(block_key, self.BLOCK_DURATION, "blocked")
            self._sync_save_block(token, reason, severity, self.BLOCK_DURATION)
            return "BLOCKED"
        elif severity == "medium":
            self.redis.setex(throttle_key, self.BLOCK_DURATION, "throttled")
            return "THROTTLED"
        return None

    def is_request_allowed(self, token):
        if token == "anonymous":
            return True, ""
        block_key = f"shield:block:{token}"
        throttle_key = f"shield:throttle:{token}"
        if self.redis.exists(block_key):
            return False, "Token is blocked due to high severity abuse."
        if self.redis.exists(throttle_key):
            throttle_count_key = f"shield:throttle_count:{token}"
            current_count = self.redis.incr(throttle_count_key)
            if current_count == 1:
                self.redis.expire(throttle_count_key, 60)
            if current_count > 5:
                return False, "Token is throttled. Rate limit of 5 req/min exceeded."
        return True, ""

    def unblock_token(self, token):
        block_key = f"shield:block:{token}"
        throttle_key = f"shield:throttle:{token}"
        throttle_count_key = f"shield:throttle_count:{token}"
        self.redis.delete(block_key, throttle_key, throttle_count_key)
        db = SessionLocal()
        try:
            existing = db.query(BlockedToken).filter(BlockedToken.token == token).first()
            if existing:
                existing.expires_at = datetime.utcnow()
                db.commit()
                return True
        except Exception as e:
            print(f"Error unblocking token in DB: {e}")
            db.rollback()
        finally:
            db.close()
        return False


shieldcore_engine = ShieldCore()
