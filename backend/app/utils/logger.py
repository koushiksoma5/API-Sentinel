import asyncio
from typing import Dict, Any
from app.database import SessionLocal
from app.models.api_log import APILog
from app.models.threat_event import ThreatEvent
from sqlalchemy.orm import Session


def sync_save_log(log_data: Dict[str, Any]):
    db: Session = SessionLocal()
    try:
        new_log = APILog(**log_data)
        db.add(new_log)
        db.commit()
    except Exception as e:
        print(f"Error saving log: {e}")
        db.rollback()
    finally:
        db.close()


async def async_save_log(log_data: Dict[str, Any]):
    """Non-blocking log save operation using asyncio.to_thread"""
    await asyncio.to_thread(sync_save_log, log_data)


def sync_save_threat_event(event_data: Dict[str, Any]):
    """Save a threat detection event to PostgreSQL (synchronous, for Celery worker)."""
    db: Session = SessionLocal()
    try:
        new_event = ThreatEvent(**event_data)
        db.add(new_event)
        db.commit()
    except Exception as e:
        print(f"Error saving threat event: {e}")
        db.rollback()
    finally:
        db.close()
