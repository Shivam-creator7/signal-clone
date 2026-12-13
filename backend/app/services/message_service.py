from datetime import timedelta

from fastapi import HTTPException

from app.db.session import write
from app.models import GroupDetail
from app.repositories import conversation_repository as chats
from app.repositories import message_repository as repo
from app.utils.time import iso, now

from .user_service import public


def search_messages(db, uid, q, cid, before, limit):
    rows = repo.search_visible(db, uid, q.strip(), cid, before, limit)
    return {
        "items": [
            {
                "sequence": m.sequence,
                "conversation_id": m.conversation_id,
                "sender": public(m.sender),
                "content": m.content,
                "created_at": iso(m.created_at),
            }
            for m in rows[:limit]
        ],
        "has_more": len(rows) > limit,
    }


def require_participant(db, cid, uid):
    member = chats.get_participant(db, cid, uid)
    if not member or member.left_at:
        raise HTTPException(404, "Conversation unavailable.")
    return member


def get_message_recipients(db, cid, sender):
    return [
        p.user_id
        for p in chats.list_active_participants(db, cid)
        if p.user_id != sender
    ]


def counts(message):
    return {
        "total": len(message.receipts),
        "delivered": sum(r.delivered_at is not None for r in message.receipts),
        "read": sum(r.read_at is not None for r in message.receipts),
    }


def get_message_status(stats):
    if stats["total"] and stats["read"] == stats["total"]:
        return "READ"
    if stats["total"] and stats["delivered"] == stats["total"]:
        return "DELIVERED"
    return "SENT"


def serialize_message(message, viewer):
    stats = counts(message)
    return {
        "id": message.id,
        "sequence": message.sequence,
        "conversation_id": message.conversation_id,
        "sender": public(message.sender),
        "content": message.content,
        "client_message_id": message.client_message_id,
        "created_at": iso(message.created_at),
        "timer": message.timer,
        "message_type": message.message_type,
        "status": get_message_status(stats),
        "receipt_counts": stats,
        "can_acknowledge": any(
            r.user_id == viewer and not r.delivered_at for r in message.receipts
        ),
    }


def send_text_message(db, cid, sender, data):
    with write(db):
        sender_member = require_participant(db, cid, sender)
        previous = repo.get_by_client_id(db, sender, data.client_message_id)
        if previous:
            if previous.deleted_at:
                raise HTTPException(409, "Message expired.")
            if previous.conversation_id != cid or previous.content != data.content:
                raise HTTPException(409, "Message ID already used for another message.")
            return serialize_message(previous, sender), []
        stamp = now()
        sender_member.marked_unread = False
        sender_member.deleted_at = None
        sender_member.archived_at = None
        active = chats.list_active_participants(db, cid)
        recipients = []
        for p in active:
            if p.user_id == sender:
                continue
            p.deleted_at = None
            if not p.muted_until or p.muted_until <= stamp:
                p.archived_at = None
            recipients.append(p.user_id)
        message = repo.create(
            db, cid, sender, data.content, data.client_message_id, recipients
        )
        chat = chats.get_by_id(db, cid)
        if chat.type == "GROUP":
            message.timer = db.get(GroupDetail, cid).timer
            if message.timer and not recipients:
                message.expires_at = stamp + timedelta(seconds=message.timer)
        chat.last_message_at = message.created_at
        return serialize_message(message, sender), [sender, *recipients]


def update_receipts(rows, read=False):
    stamp = now()
    changes = []
    for row in rows:
        if row.read_at or (not read and row.delivered_at):
            continue
        row.delivered_at = row.delivered_at or stamp
        if read:
            row.read_at = stamp
        m = row.message
        if read and m.timer and not m.expires_at and all(r.read_at for r in m.receipts):
            m.expires_at = stamp + timedelta(seconds=m.timer)
        changes.append(
            (
                m.sender_id,
                {
                    "conversation_id": m.conversation_id,
                    "message_id": m.id,
                    "recipient_id": row.user_id,
                    "delivered_at": iso(row.delivered_at),
                    "read_at": iso(row.read_at),
                    "receipt_counts": counts(m),
                },
            )
        )
    return changes


def mark_message_delivered(db, cid, uid, ids):
    with write(db):
        if cid is None:
            message = repo.get_by_id(db, ids[0])
            if not message:
                raise HTTPException(404, "Unknown message.")
            cid = message.conversation_id
        require_participant(db, cid, uid)
        rows = repo.list_receipts(db, cid, uid, ids=ids)
        if len(rows) != len(set(ids)):
            raise HTTPException(404, "Message unavailable.")
        return update_receipts(rows)


def mark_messages_read(db, cid, uid, through):
    return update_receipts(repo.list_receipts(db, cid, uid, through=through), read=True)
