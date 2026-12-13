from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.db.base import Base, created, primary_id


class Participant(Base):
    __tablename__ = "conversation_participants"
    id = primary_id()
    conversation_id = Column(
        ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False
    )
    user_id = Column(ForeignKey("users.id"), nullable=False)
    role = Column(String, default="MEMBER", nullable=False)
    joined_at = created()
    left_at = Column(DateTime)
    left_sequence = Column(Integer)
    departure = Column(JSON(none_as_null=True))
    last_read_at = Column(DateTime)
    last_read_sequence = Column(Integer, nullable=False, default=0)
    marked_unread = Column(Boolean, nullable=False, default=False)
    pinned_at = Column(DateTime)
    muted_until = Column(DateTime)
    archived_at = Column(DateTime)
    deleted_at = Column(DateTime)
    cleared_before_sequence = Column(Integer, nullable=False, default=0)
    user = relationship("User", lazy="joined")
    __table_args__ = (
        UniqueConstraint("conversation_id", "user_id"),
        Index("ix_active_user", "user_id", "left_at"),
        CheckConstraint("role IN ('ADMIN','MEMBER')"),
        CheckConstraint("last_read_sequence >= 0"),
        CheckConstraint("cleared_before_sequence >= 0"),
    )
