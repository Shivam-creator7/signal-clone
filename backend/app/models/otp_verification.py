from sqlalchemy import CheckConstraint, Column, DateTime, Integer, String

from app.db.base import Base, created, primary_id


class OTPVerification(Base):
    __tablename__ = "otp_verifications"
    id = primary_id()
    phone_number = Column(String, nullable=False, index=True)
    purpose = Column(String, nullable=False)
    otp_hash = Column(String, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    verified_at = Column(DateTime)
    attempts = Column(Integer, nullable=False, default=0)
    created_at = created()
    __table_args__ = (
        CheckConstraint("purpose IN ('REGISTER','LOGIN')"),
        CheckConstraint("attempts BETWEEN 0 AND 5"),
    )
