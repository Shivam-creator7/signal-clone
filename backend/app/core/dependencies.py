from typing import Annotated

from fastapi import Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models import User
from app.services.auth_service import get_user_from_access_token

from .config import ORIGIN

DB = Annotated[Session, Depends(get_db)]


def bearer(request: Request):
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    return token if scheme.lower() == "bearer" else ""


def check_origin(request: Request):
    if request.headers.get("origin") != ORIGIN:
        raise HTTPException(403, "Origin not allowed.")


def get_current_user(request: Request, db: DB):
    return get_user_from_access_token(db, bearer(request))[0]


Current = Annotated[User, Depends(get_current_user)]


def require_profile(user: Current):
    if not user.display_name:
        raise HTTPException(403, "Complete your profile first.")
    return user.id


Actor = Annotated[str, Depends(require_profile)]
