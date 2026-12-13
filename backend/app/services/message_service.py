from datetime import timedelta

from fastapi import HTTPException

from app.db.session import write
from app.models import GroupDetail, HiddenMessage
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
    from sqlalchemy.orm import object_session

    db = object_session(message)
    quoted = repo.get_by_id(db, message.reply_to_id) if message.reply_to_id else None
    member = chats.get_participant(db, message.conversation_id, viewer)
    visible = (
        quoted
        and member
        and not quoted.deleted_at
        and quoted.conversation_id == message.conversation_id
        and quoted.sequence > member.cleared_before_sequence
        and (not member.left_at or quoted.sequence <= member.left_sequence)
    )
    return {
        "reply_to_id": message.reply_to_id,
        "reactions": message.reactions or {},
        "attachment": {k: v for k, v in message.attachment.items() if k != "data"}
        if message.attachment
        else None,
        "reply": {
            "id": quoted.id,
            "sequence": quoted.sequence,
            "sender": public(quoted.sender),
            "content": quoted.content,
            "created_at": iso(quoted.created_at),
            "conversation_id": quoted.conversation_id,
        }
        if visible
        else None,
        "id": message.id,
        "sequence": message.sequence,
        "conversation_id": message.conversation_id,
        "sender": public(message.sender),
        "content": message.content,
        "client_message_id": message.client_message_id,
        "created_at": iso(message.created_at),
        "edited_at": iso(message.edited_at),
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
            if (
                previous.conversation_id != cid
                or previous.content != data.content
                or previous.reply_to_id != data.reply_to_id
                or previous.attachment
                != (data.attachment.model_dump() if data.attachment else None)
            ):
                raise HTTPException(409, "Message ID already used for another message.")
            return serialize_message(previous, sender), []
        stamp = now()
        if data.reply_to_id:
            quoted = repo.get_by_id(db, data.reply_to_id)
            if (
                not quoted
                or quoted.deleted_at
                or quoted.conversation_id != cid
                or quoted.sequence <= sender_member.cleared_before_sequence
            ):
                raise HTTPException(404, "Quoted message unavailable.")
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
        message.reply_to_id = data.reply_to_id
        message.attachment = data.attachment.model_dump() if data.attachment else None
        chat = chats.get_by_id(db, cid)
        if chat.type == "GROUP":
            message.timer = db.get(GroupDetail, cid).timer
            if message.timer and not recipients:
                message.expires_at = stamp + timedelta(seconds=message.timer)
        chat.last_message_at = message.created_at
        return serialize_message(message, sender), [sender, *recipients]


def visible_message(db, cid, uid, mid):
    from .conversation_service import history_participant

    member = history_participant(db, cid, uid)
    message = repo.get_by_id(db, mid)
    hidden = (
        db.query(HiddenMessage).filter_by(user_id=uid, message_id=mid).first()
        is not None
    )
    if (
        not message
        or hidden
        or message.conversation_id != cid
        or message.deleted_at
        or message.sequence <= member.cleared_before_sequence
        or (member.left_at and message.sequence > member.left_sequence)
    ):
        raise HTTPException(404, "Message unavailable.")
    return message


def edit_message(db, cid, uid, mid, data):
    with write(db):
        require_participant(db, cid, uid)
        message = visible_message(db, cid, uid, mid)
        if message.sender_id != uid:
            raise HTTPException(403, "You can only edit your own messages.")
        message.content = data.content
        message.edited_at = now()
        payload = {
            "conversation_id": cid,
            "message_id": mid,
            "content": message.content,
            "edited_at": iso(message.edited_at),
        }
        return payload, [uid, *get_message_recipients(db, cid, uid)]


def delete_message(db, cid, uid, mid, scope):
    with write(db):
        require_participant(db, cid, uid)
        message = visible_message(db, cid, uid, mid)
        payload = {
            "conversation_id": cid,
            "sequence": message.sequence,
            "message_id": mid,
        }
        if scope == "everyone":
            if message.sender_id != uid:
                raise HTTPException(
                    403, "You can only delete your own messages for everyone."
                )
            message.content = "[deleted]"
            message.attachment = None
            message.reactions = {}
            message.deleted_at = now()
            message.expires_at = None
            return [uid, *get_message_recipients(db, cid, uid)], payload
        if not db.query(HiddenMessage).filter_by(user_id=uid, message_id=mid).first():
            db.add(HiddenMessage(user_id=uid, message_id=mid))
        return [uid], payload


def react(db, cid, uid, mid, emoji):
    with write(db):
        require_participant(db, cid, uid)
        message = visible_message(db, cid, uid, mid)
        reactions = dict(message.reactions or {})
        if emoji:
            reactions[uid] = emoji
        else:
            reactions.pop(uid, None)
        message.reactions = reactions
        return {"conversation_id": cid, "message_id": mid, "reactions": reactions}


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
