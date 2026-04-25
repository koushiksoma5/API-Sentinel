from app.database import SessionLocal
from app.models.blocked_token import BlockedToken
import datetime

db = SessionLocal()
tokens = db.query(BlockedToken).all()
for t in tokens:
    print(f"Token: {t.token}, blocked_at: {t.blocked_at}, expires_at: {t.expires_at}")
db.close()
