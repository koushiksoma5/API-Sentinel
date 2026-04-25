from sqlalchemy import Column, Integer, String, Float, DateTime
from sqlalchemy.sql import func
from app.database import Base


class ThreatEvent(Base):
    __tablename__ = "threat_events"

    id = Column(Integer, primary_key=True, index=True)
    token = Column(String, index=True, nullable=False)
    ip_address = Column(String, nullable=True)
    rule = Column(String, nullable=False)           # TOKEN_REPLAY, RATE_ABUSE, WORKFLOW_ABUSE, ML_ANOMALY
    severity = Column(String, nullable=False)        # low, medium, high
    reason = Column(String, nullable=False)
    action_taken = Column(String, nullable=False)    # BLOCKED, THROTTLED, LOGGED
    anomaly_score = Column(Float, nullable=True)     # ML score if applicable
    timestamp = Column(DateTime(timezone=True), server_default=func.now(), index=True)
