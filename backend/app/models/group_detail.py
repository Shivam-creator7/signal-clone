from sqlalchemy import Boolean, CheckConstraint, Column, ForeignKey, Integer, String
from sqlalchemy.orm import relationship

from app.db.base import Base, created, updated


class GroupDetail(Base):
    __tablename__ = "group_details"
    conversation_id = Column(
        ForeignKey("conversations.id", ondelete="CASCADE"), primary_key=True
    )
    name = Column(String, nullable=False)
    description = Column(String)
    avatar_url = Column(String)
    timer = Column(Integer, nullable=False, default=0)
    join_key = Column(String)
    allow_add = Column(Boolean, nullable=False, default=False)
    created_at = created()
    updated_at = updated()
    __table_args__ = (
        CheckConstraint("length(name) BETWEEN 1 AND 80 AND trim(name) = name"),
        CheckConstraint("length(description) <= 200"),
    )


class Invitation(Base):
    __tablename__ = "group_invitations"
    conversation_id = Column(
        ForeignKey("group_details.conversation_id", ondelete="CASCADE"),
        primary_key=True,
    )
    user_id = Column(ForeignKey("users.id"), primary_key=True)
    inviter_id = Column(ForeignKey("users.id"), nullable=True)
    user = relationship("User", foreign_keys=[user_id], lazy="joined")
    group = relationship("GroupDetail", lazy="joined")
    created_at = created()
