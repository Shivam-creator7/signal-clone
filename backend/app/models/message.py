from sqlalchemy import (
    JSON,
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.db.base import Base, created
from app.utils.ids import new_id


class Message(Base):
    __tablename__ = "messages"
    sequence = Column(Integer, primary_key=True)
    id = Column(String(36), default=new_id, nullable=False, unique=True)
    conversation_id = Column(
        ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False
    )
    sender_id = Column(ForeignKey("users.id"), nullable=False, index=True)
    content = Column(Text, nullable=False)
    message_type = Column(String, nullable=False, default="TEXT")
    client_message_id = Column(String(36), nullable=False)
    created_at = created()
    edited_at = Column(DateTime)
    timer = Column(Integer, nullable=False, default=0)
    expires_at = Column(DateTime)
    deleted_at = Column(DateTime)
    reply_to_id = Column(String(36))
    reactions = Column(JSON, nullable=False, default=dict)
    attachment = Column(JSON)
    sender = relationship("User", lazy="joined")
    receipts = relationship(
        "Receipt", back_populates="message", lazy="selectin", passive_deletes=True
    )
    __table_args__ = (
        UniqueConstraint("sender_id", "client_message_id"),
        Index("ix_history", "conversation_id", "sequence"),
        CheckConstraint("message_type = 'TEXT'"),
        CheckConstraint(
            "length(content) BETWEEN 1 AND 4000 AND trim(content) = content"
        ),
        {"sqlite_autoincrement": True},
    )
