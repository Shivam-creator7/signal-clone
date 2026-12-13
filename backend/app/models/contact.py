from sqlalchemy import CheckConstraint, Column, ForeignKey, UniqueConstraint
from sqlalchemy.orm import relationship

from app.db.base import Base, created, primary_id


class Contact(Base):
    __tablename__ = "contacts"
    id = primary_id()
    owner_id = Column(ForeignKey("users.id"), nullable=False)
    contact_user_id = Column(ForeignKey("users.id"), nullable=False)
    created_at = created()
    user = relationship("User", foreign_keys=[contact_user_id], lazy="joined")
    __table_args__ = (
        UniqueConstraint("owner_id", "contact_user_id"),
        CheckConstraint("owner_id != contact_user_id"),
    )
