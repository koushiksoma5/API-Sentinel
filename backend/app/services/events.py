"""
Redis Pub/Sub Event Bus for real-time threat event broadcasting.
Celery workers publish events here, and WebSocket connections subscribe to receive them.
"""
import json
import time
from typing import Optional
from app.database import redis_client


THREAT_CHANNEL = "channel:threat_events"


class EventBus:
    """Publishes and subscribes to threat detection events via Redis Pub/Sub."""

    def __init__(self):
        self.redis = redis_client

    def publish_event(self, event_type: str, data: dict):
        """
        Publish a threat event to the Redis Pub/Sub channel.
        
        event_type: THREAT_DETECTED, TOKEN_BLOCKED, TOKEN_THROTTLED, TOKEN_UNBLOCKED
        data: dict with token, severity, reason, rule, etc.
        """
        event = {
            "event_type": event_type,
            "timestamp": time.time(),
            "iso_timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            **data
        }
        self.redis.publish(THREAT_CHANNEL, json.dumps(event))
        
        # Also persist the last 100 events in a Redis list for new clients
        self.redis.lpush("threat_events:history", json.dumps(event))
        self.redis.ltrim("threat_events:history", 0, 99)

    def get_recent_events(self, count: int = 20) -> list:
        """Get the most recent events from the Redis history list."""
        raw_events = self.redis.lrange("threat_events:history", 0, count - 1)
        return [json.loads(e) for e in raw_events]

    def publish(self, channel: str, data: dict):
        """Generic publish to any channel."""
        self.redis.publish(channel, json.dumps(data))

    def create_subscriber(self, channel: str = THREAT_CHANNEL):
        """Create a new Pub/Sub subscriber for a specific channel."""
        pubsub = self.redis.pubsub()
        pubsub.subscribe(channel)
        return pubsub


event_bus = EventBus()
