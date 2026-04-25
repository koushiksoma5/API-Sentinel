from sqlalchemy import Column, Integer, String, DateTime
from sqlalchemy.sql import func
from app.database import Base

class BlockedToken(Base):
    __tablename__ = "blocked_tokens"

    id = Column(Integer, primary_key=True, index=True)
    token = Column(String, index=True, nullable=False, unique=True)
    reason = Column(String, nullable=False)
    severity = Column(String, nullable=False) # low, medium, high
    blocked_at = Column(DateTime(timezone=True), server_default=func.now())
    expires_at = Column(DateTime(timezone=True), nullable=True) # None means permanent block
