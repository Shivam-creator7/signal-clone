from sqlalchemy import Column, DateTime, ForeignKey, String

from app.db.base import Base, created, primary_id


class UserSession(Base):
    __tablename__ = "user_sessions"
    id = primary_id()
    user_id = Column(ForeignKey("users.id"), nullable=False, index=True)
    refresh_token_hash = Column(String, unique=True, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    revoked_at = Column(DateTime)
    created_at = created()
