from sqlalchemy import Column, Integer, String, Float, DateTime
from sqlalchemy.sql import func
from app.database import Base

class APILog(Base):
    __tablename__ = "api_logs"

    id = Column(Integer, primary_key=True, index=True)
    token = Column(String, index=True, nullable=False) # Extracted from JWT
    ip_address = Column(String, index=True, nullable=False)
    endpoint = Column(String, index=True, nullable=False)
    method = Column(String, nullable=False)
    response_time = Column(Float, nullable=False) # In milliseconds
    status_code = Column(Integer, nullable=False)
    timestamp = Column(DateTime(timezone=True), server_default=func.now())
