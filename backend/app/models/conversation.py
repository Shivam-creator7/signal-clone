from sqlalchemy import CheckConstraint, Column, DateTime, ForeignKey, String

from app.db.base import Base, created, primary_id, updated


class Conversation(Base):
    __tablename__ = "conversations"
    id = primary_id()
    type = Column(String, nullable=False)
    direct_key = Column(String, unique=True)
    created_by = Column(ForeignKey("users.id"), nullable=False)
    created_at = created()
    updated_at = updated()
    last_message_at = Column(DateTime, index=True)
    __table_args__ = (
        CheckConstraint(
            "(type='DIRECT' AND direct_key IS NOT NULL) OR (type='GROUP' AND direct_key IS NULL)"
        ),
    )
