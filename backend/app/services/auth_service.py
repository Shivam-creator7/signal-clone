import hmac
import re
import secrets
from datetime import timedelta

from fastapi import HTTPException

from app.core import config, security
from app.db.session import write
from app.models import OTPVerification, User, UserSession
from app.repositories import user_repository as users
from app.utils.ids import new_id
from app.utils.time import iso, now

from .user_service import own

recent_requests = {}


def normalize_phone_number(phone_number):
    phone = re.sub(r"[ ()-]", "", phone_number)
    if not re.fullmatch(r"\+[1-9][0-9]{7,14}", phone):
        raise HTTPException(422, "Include a country code, e.g. +15550000001.")
    return phone


def start_registration(db, phone, ip):
    return challenge(db, phone, ip, "REGISTER")


def start_login(db, phone, ip):
    return challenge(db, phone, ip, "LOGIN")


def challenge(db, raw, ip, purpose):
    phone = normalize_phone_number(raw)
    with write(db):
        stamp = now()
        cutoff = stamp - timedelta(minutes=1)
        requests = [t for t in recent_requests.get(ip, []) if t > cutoff]
        existing = db.query(OTPVerification).filter_by(phone_number=phone)
        if (
            len(requests) >= config.OTP_IP_LIMIT
            or existing.filter(OTPVerification.created_at > cutoff).count() >= 3
        ):
            raise HTTPException(429, "Too many requests. Wait one minute.")
        recent_requests[ip] = [*requests, stamp]
        user = users.get_by_phone(db, phone)
        if purpose == "LOGIN" and not user:
            raise HTTPException(404, "Number not registered. Create an account first.")
        if purpose == "REGISTER" and user:
            raise HTTPException(409, "Already registered. Sign in instead.")
        existing.filter_by(purpose=purpose, verified_at=None).filter(
            OTPVerification.expires_at > stamp
        ).update({"expires_at": stamp})
        cid = new_id()
        expiry = stamp + timedelta(minutes=5)
        db.add(
            OTPVerification(
                id=cid,
                phone_number=phone,
                purpose=purpose,
                expires_at=expiry,
                otp_hash=security.otp_hash(cid, config.OTP),
            )
        )
        return {"challenge_id": cid, "expires_at": iso(expiry), "mock": True}


def create_user(db, phone_number):
    user = User(phone_number=phone_number)
    db.add(user)
    db.flush()
    return user


def response(user, session):
    return {
        "user": own(user),
        "access_token": security.issue_token(session),
        "expires_in": config.ACCESS_SECONDS,
    }


def create_session(db, user):
    raw = secrets.token_urlsafe(32)
    session = UserSession(
        user_id=user.id,
        refresh_token_hash=security.token_hash(raw),
        expires_at=now() + timedelta(seconds=config.SESSION_SECONDS),
    )
    db.add(session)
    db.flush()
    return response(user, session), raw


def verify_otp(db, data):
    with write(db):
        row = db.get(OTPVerification, data.challenge_id)
        if not row or row.verified_at or row.expires_at <= now():
            raise HTTPException(
                400, "Code expired or already used. Request a new code."
            )
        if row.attempts >= 5:
            raise HTTPException(429, "Too many attempts. Request a new code.")
        row.attempts += 1
        if hmac.compare_digest(row.otp_hash, security.otp_hash(row.id, data.otp)):
            row.verified_at = now()
            user = users.get_by_phone(db, row.phone_number)
            if row.purpose == "REGISTER":
                if user:
                    raise HTTPException(409, "Number already registered.")
                user = create_user(db, row.phone_number)
            if not user:
                raise HTTPException(404, "Account unavailable.")
            return create_session(db, user)
    # Raising outside the transaction preserves the failed attempt.
    raise HTTPException(400, "Incorrect verification code.")


def valid(session):
    if not session or session.revoked_at or session.expires_at <= now():
        raise HTTPException(401, "Session expired. Sign in again.")
    return session


def from_cookie(db, cookie):
    return valid(
        db.query(UserSession)
        .filter_by(refresh_token_hash=security.token_hash(cookie or ""))
        .first()
    )


def refresh_session(db, cookie):
    session = from_cookie(db, cookie)
    return response(users.get_by_id(db, session.user_id), session)


def get_user_from_access_token(db, token):
    claims = security.claims(token)
    session = valid(db.get(UserSession, claims["sid"]))
    if session.user_id != claims["sub"]:
        raise HTTPException(401, "Invalid session.")
    return users.get_by_id(db, session.user_id), session


def logout_session(db, cookie, token):
    with write(db):
        if token:
            _, session = get_user_from_access_token(db, token)
        else:
            session = from_cookie(db, cookie)
        session.revoked_at = now()
        return session.id
