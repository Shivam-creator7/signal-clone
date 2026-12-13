from fastapi import APIRouter, Request, Response

from app.core import config
from app.core.dependencies import DB, Current, bearer, check_origin
from app.schemas.auth import Phone, Verify
from app.services import auth_service as service
from app.services.user_service import own
from app.websocket.manager import manager

router = APIRouter(prefix="/auth")


@router.post("/register", status_code=201)
def start_registration(data: Phone, request: Request, db: DB):
    return service.start_registration(db, data.phone_number, request.client.host)


@router.post("/login")
def start_login(data: Phone, request: Request, db: DB):
    return service.start_login(db, data.phone_number, request.client.host)


@router.post("/verify-otp")
def verify_otp(data: Verify, response: Response, db: DB):
    result, raw = service.verify_otp(db, data)
    response.set_cookie(
        "refresh",
        raw,
        httponly=True,
        secure=config.PRODUCTION or config.ORIGIN.startswith("https:"),
        samesite="lax",
        path="/api/auth",
        max_age=config.SESSION_SECONDS,
    )
    return result


@router.post("/refresh")
def refresh(request: Request, db: DB):
    check_origin(request)
    return service.refresh_session(db, request.cookies.get("refresh"))


@router.post("/logout", status_code=204)
async def logout(request: Request, response: Response, db: DB):
    token = bearer(request)
    if not token or request.headers.get("origin"):
        check_origin(request)
    sid = service.logout_session(db, request.cookies.get("refresh"), token)
    response.delete_cookie("refresh", path="/api/auth")
    await manager.close_session(sid)


@router.get("/me")
def me(user: Current):
    return own(user)
