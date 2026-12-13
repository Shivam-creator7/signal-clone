import asyncio
import time
from dataclasses import dataclass, field

from fastapi import WebSocket, WebSocketDisconnect

from app.db.session import SessionLocal
from app.models import UserSession
from app.repositories.conversation_repository import get_participant
from app.services import presence_service as presence
from app.services.conversation_service import get_active_participant_ids
from app.utils.time import iso, now


@dataclass
class Connection:
    uid: str
    sid: str
    expiry: int
    lock: asyncio.Lock = field(default_factory=asyncio.Lock)


def envelope(event, data):
    return {"event": event, "data": data, "sent_at": iso(now())}


class ConnectionManager:
    def __init__(self):
        self.connections: dict[WebSocket, Connection] = {}

    async def connect(self, user_id, session_id, socket, expiry):
        await socket.accept()
        first = not presence.is_user_online(user_id)
        self.connections[socket] = Connection(user_id, session_id, expiry)
        presence.set_user_online(user_id)
        await self.send(socket, "ready", {"user_id": user_id})
        if first and socket in self.connections:
            await self.send_to_users(
                presence.audience(user_id),
                "presence.update",
                {"user_id": user_id, "online": True, "last_seen_at": None},
            )

    async def disconnect(self, socket):
        conn = self.connections.pop(socket, None)
        if conn and not any(c.uid == conn.uid for c in self.connections.values()):
            stamp = presence.set_user_offline(conn.uid)
            await self.send_to_users(
                presence.audience(conn.uid),
                "presence.update",
                {"user_id": conn.uid, "online": False, "last_seen_at": stamp},
            )

    async def close(self, socket, code=4401):
        await self.disconnect(socket)
        try:
            await asyncio.wait_for(socket.close(code), 2)
        except (WebSocketDisconnect, RuntimeError, OSError, TimeoutError):
            pass

    async def close_session(self, sid):
        for socket, c in list(self.connections.items()):
            if c.sid == sid:
                await self.close(socket)

    async def send(self, socket, event, data):
        c = self.connections.get(socket)
        if not c:
            return
        try:
            async with c.lock:
                # Re-check after queueing, as logout/removal can race a broadcast.
                with SessionLocal() as db:
                    session = db.get(UserSession, c.sid)
                    expired = (
                        not session
                        or session.revoked_at
                        or session.expires_at <= now()
                        or c.expiry <= time.time()
                    )
                    if "conversation_id" in data and event != "group.revoked":
                        p = get_participant(db, data["conversation_id"], c.uid)
                        if not p or p.left_at:
                            return
                        if (
                            data.get("reply")
                            and data["reply"]["sequence"] <= p.cleared_before_sequence
                        ):
                            data = {**data, "reply": None}
                if expired:
                    await self.close(socket)
                    return
                await asyncio.wait_for(socket.send_json(envelope(event, data)), 2)
        except (WebSocketDisconnect, RuntimeError, OSError, TimeoutError):
            await self.close(socket, 1011)

    async def send_to_users(self, uids, event, data):
        await asyncio.gather(
            *(
                self.send(ws, event, data)
                for ws, c in list(self.connections.items())
                if c.uid in uids
            )
        )

    async def send_to_user(self, uid, event, data):
        await self.send_to_users({uid}, event, data)

    async def group_change(self, cid, change, removed=None):
        if removed:
            await self.send_to_user(removed, "group.revoked", {"conversation_id": cid})
        with SessionLocal() as db:
            active = get_active_participant_ids(db, cid)
        await self.send_to_users(
            active, "group.updated", {"conversation_id": cid, "change_type": change}
        )
        await self.send_to_users(
            active, "conversation.updated", {"conversation_id": cid}
        )

    async def receipts(self, changes):
        for sender, data in changes:
            await self.send_to_users(
                {sender, data["recipient_id"]}, "message.status", data
            )


manager = ConnectionManager()
