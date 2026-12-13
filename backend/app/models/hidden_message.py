from sqlalchemy import Column, ForeignKey, UniqueConstraint

from app.db.base import Base, created, primary_id


class HiddenMessage(Base):
    __tablename__ = "hidden_messages"
    id = primary_id()
    user_id = Column(ForeignKey("users.id"), nullable=False, index=True)
    message_id = Column(
        ForeignKey("messages.id", ondelete="CASCADE"), nullable=False, index=True
    )
    created_at = created()
    __table_args__ = (UniqueConstraint("user_id", "message_id"),)
