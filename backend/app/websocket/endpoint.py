import asyncio
import time

from fastapi import APIRouter, HTTPException, WebSocket, WebSocketDisconnect
from pydantic import ValidationError

from app.core.config import ORIGIN
from app.core.security import claims
from app.db.session import SessionLocal
from app.schemas.websocket import Event
from app.services.auth_service import get_user_from_access_token
from app.utils.time import now

from .handlers import handle_event
from .manager import manager

router = APIRouter()


@router.websocket("/ws")
async def websocket(socket: WebSocket):
    token = socket.query_params.get("token", "")
    try:
        if socket.headers.get("origin") != ORIGIN:
            await socket.close(4403)
            return
        with SessionLocal() as db:
            user, session = get_user_from_access_token(db, token)
            complete = bool(user.display_name)
            uid, sid = user.id, session.id
            expiry = min(
                claims(token)["exp"],
                time.time() + (session.expires_at - now()).total_seconds(),
            )
        if not complete:
            await socket.close(4403)
            return
        socket.state.last_start = {}
        await manager.connect(uid, sid, socket, expiry)
        while socket in manager.connections:
            frame = await asyncio.wait_for(
                socket.receive(), max(0, expiry - time.time())
            )
            if frame["type"] == "websocket.disconnect":
                break
            raw = frame.get("text") or ""
            if len(raw.encode()) > 4096:
                await manager.close(socket, 1009)
                break
            try:
                with SessionLocal() as db:
                    get_user_from_access_token(db, token)
                    event = Event.model_validate_json(raw)
                    await handle_event(socket, db, uid, event)
            except ValidationError:
                await manager.send(
                    socket, "error", {"code": 422, "message": "Invalid event."}
                )
            except HTTPException as error:
                if error.status_code == 401:
                    raise
                await manager.send(
                    socket,
                    "error",
                    {"code": error.status_code, "message": error.detail},
                )
    except (TimeoutError, HTTPException):
        await manager.close(socket)
    except WebSocketDisconnect:
        pass
    finally:
        await manager.disconnect(socket)
