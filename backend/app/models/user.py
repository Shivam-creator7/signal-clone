from sqlalchemy import CheckConstraint, Column, DateTime, String

from app.db.base import Base, created, primary_id, updated


class User(Base):
    __tablename__ = "users"
    id = primary_id()
    phone_number = Column(String, nullable=False, unique=True, index=True)
    display_name = Column(String, nullable=False, default="")
    avatar_url = Column(String)
    about = Column(String)
    created_at = created()
    updated_at = updated()
    last_seen_at = Column(DateTime)
    __table_args__ = (
        CheckConstraint(
            "length(display_name) <= 80 AND trim(display_name) = display_name"
        ),
        CheckConstraint("length(about) <= 200"),
    )
