from sqlalchemy import CheckConstraint, Column, DateTime, ForeignKey, UniqueConstraint
from sqlalchemy.orm import relationship

from app.db.base import Base, primary_id


class Receipt(Base):
    __tablename__ = "message_receipts"
    id = primary_id()
    message_id = Column(ForeignKey("messages.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(ForeignKey("users.id"), nullable=False)
    delivered_at = Column(DateTime)
    read_at = Column(DateTime)
    message = relationship("Message", back_populates="receipts")
    __table_args__ = (
        UniqueConstraint("message_id", "user_id"),
        CheckConstraint("read_at IS NULL OR delivered_at IS NOT NULL"),
    )
