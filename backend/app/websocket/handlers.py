import time

from fastapi import HTTPException

from app.schemas.common import Input
from app.schemas.websocket import Delivery, ReadEvent, Typing
from app.services import conversation_service as chats
from app.services import message_service as messages

from .manager import manager


async def handle_typing(socket, db, uid, event):
    cid = Typing.model_validate(event.data).conversation_id
    messages.require_participant(db, cid, uid)
    typing = event.event == "typing.start"
    if typing:
        stamp = time.monotonic()
        if stamp - socket.state.last_start.get(cid, 0) < 2:
            return
        socket.state.last_start[cid] = stamp
    peers = messages.get_message_recipients(db, cid, uid)
    db.rollback()
    await manager.send_to_users(
        peers,
        "typing.update",
        {"user_id": uid, "conversation_id": cid, "is_typing": typing},
    )


async def handle_delivery(db, uid, event):
    data = Delivery.model_validate(event.data)
    await manager.receipts(
        messages.mark_message_delivered(db, None, uid, [data.message_id])
    )


async def handle_read(db, uid, event):
    data = ReadEvent.model_validate(event.data)
    await manager.receipts(
        chats.mark_conversation_read(
            db, data.conversation_id, uid, data.through_message_id
        )
    )


async def handle_ping(socket, event):
    Input.model_validate(event.data)
    await manager.send(socket, "presence.pong", {})


async def handle_event(socket, db, uid, event):
    if event.event == "presence.ping":
        db.rollback()
        await handle_ping(socket, event)
    elif event.event in ("typing.start", "typing.stop"):
        await handle_typing(socket, db, uid, event)
    elif event.event == "message.delivered":
        await handle_delivery(db, uid, event)
    elif event.event == "message.read":
        await handle_read(db, uid, event)
    else:
        raise HTTPException(400, "Unknown event.")
