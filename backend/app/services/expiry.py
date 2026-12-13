import asyncio
import logging

from fastapi import HTTPException
from sqlalchemy.exc import SQLAlchemyError

from app.db.session import SessionLocal, write
from app.models import Message
from app.repositories.conversation_repository import list_active_participants
from app.utils.time import now
from app.websocket.manager import manager


def expire_due():
    stamp = now()
    with SessionLocal() as db:
        if not db.query(Message.id).filter(Message.expires_at <= stamp).first():
            return []
        db.rollback()
        with write(db):
            changes = []
            for m in db.query(Message).filter(Message.expires_at <= stamp):
                # Keep sequence and retry key so replay cannot resurrect the message.
                m.content = "[expired]"
                m.attachment = None
                m.reactions = {}
                m.deleted_at = stamp
                m.expires_at = None
                changes.append(
                    (
                        [
                            p.user_id
                            for p in list_active_participants(db, m.conversation_id)
                        ],
                        {"conversation_id": m.conversation_id, "sequence": m.sequence},
                    )
                )
            return changes


async def sweep():
    while True:
        await asyncio.sleep(1)
        try:
            for recipients, data in expire_due():
                await manager.send_to_users(recipients, "message.expired", data)
        except (SQLAlchemyError, HTTPException):
            logging.getLogger(__name__).exception("Expiry sweep failed")
