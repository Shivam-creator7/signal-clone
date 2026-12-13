import hashlib
import hmac
import time

import jwt
from fastapi import HTTPException

from .config import ACCESS_SECONDS, SECRET


def token_hash(value):
    return hashlib.sha256(value.encode()).hexdigest()


def otp_hash(challenge_id, code):
    return hmac.new(
        SECRET.encode(), f"{challenge_id}:{code}".encode(), "sha256"
    ).hexdigest()


def issue_token(session):
    return jwt.encode(
        {
            "sub": session.user_id,
            "sid": session.id,
            "exp": int(time.time()) + ACCESS_SECONDS,
        },
        SECRET,
        algorithm="HS256",
    )


def claims(token):
    try:
        return jwt.decode(
            token,
            SECRET,
            algorithms=["HS256"],
            options={"require": ["exp", "sub", "sid"]},
        )
    except jwt.InvalidTokenError as exc:
        raise HTTPException(401, "Sign in again.") from exc
