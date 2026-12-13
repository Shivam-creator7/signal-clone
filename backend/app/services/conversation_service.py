from datetime import datetime, timedelta

from fastapi import HTTPException

from app.db.session import write
from app.models import Conversation, Participant
from app.models.group_detail import Invitation
from app.repositories import conversation_repository as repo
from app.repositories import group_repository as groups
from app.repositories import message_repository as messages
from app.utils.time import iso, now

from .message_service import mark_messages_read, require_participant, serialize_message
from .presence_service import get_user_presence
from .user_service import require_user


def build_direct_key(a, b):
    return ":".join(sorted([a, b]))


def get_active_participant_ids(db, cid):
    return [p.user_id for p in repo.list_active_participants(db, cid)]


def get_or_create_direct_conversation(db, uid, other):
    with write(db):
        if uid == other:
            raise HTTPException(400, "Choose someone else.")
        require_user(db, other)
        key = build_direct_key(uid, other)
        chat = repo.get_by_direct_key(db, key)
        created = not chat
        if created:
            chat = Conversation(type="DIRECT", created_by=uid, direct_key=key)
            db.add(chat)
            db.flush()
            db.add_all(
                [
                    Participant(conversation_id=chat.id, user_id=user)
                    for user in (uid, other)
                ]
            )
        else:
            member = repo.get_participant(db, chat.id, uid)
            if member and member.deleted_at is not None:
                member.deleted_at = None
    return get_conversation_for_user(db, chat.id, uid), created


def list_user_conversations(db, uid, q="", cid=None):
    items = []
    shared = repo.shared_group_counts(db, uid)
    query = q.strip().casefold()
    phone_query = "".join(ch for ch in query if ch not in " ()-") or query
    stamp = now()
    for chat, participant, last, unread in repo.list_for_user(db, uid, cid):
        if chat.type == "DIRECT":
            other = next(
                p.user
                for p in repo.list_active_participants(db, chat.id)
                if p.user_id != uid
            )
            title, avatar = other.display_name, other.avatar_url
            info = get_user_presence(other)
            info.update(peer_id=other.id, shared_group_count=shared.get(other.id, 0))
            if query not in title.casefold() and phone_query not in other.phone_number:
                continue
        elif participant.left_at:
            snapshot = participant.departure
            title, avatar = snapshot["title"], snapshot["avatar"]
            if query not in title.casefold():
                continue
            info = {
                "online": None,
                "last_seen_at": None,
                "created_by_me": chat.created_by == uid,
                "left_at": iso(participant.left_at),
                "member_count": snapshot["member_count"],
                "invited": snapshot["invited"],
            }
        else:
            group = groups.get_details(db, chat.id)
            title, avatar = group.name, group.avatar_url
            info = {
                "online": None,
                "last_seen_at": None,
                "created_by_me": chat.created_by == uid,
                "member_count": len(groups.list_members(db, chat.id)),
                "invited": db.query(Invitation)
                .filter_by(conversation_id=chat.id)
                .filter(Invitation.inviter_id.isnot(None))
                .count(),
            }
            if query not in title.casefold():
                continue
        muted = bool(participant.muted_until and participant.muted_until > stamp)
        items.append(
            dict(
                id=chat.id,
                type=chat.type,
                title=title,
                created_at=iso(chat.created_at),
                avatar_url=avatar,
                unread_count=unread,
                marked_unread=bool(participant.marked_unread),
                pinned=participant.pinned_at is not None,
                pinned_at=iso(participant.pinned_at),
                muted=muted,
                muted_until=iso(participant.muted_until) if muted else None,
                archived=participant.archived_at is not None,
                last_message_at=iso(participant.left_at or chat.last_message_at),
                last_message=serialize_message(last, uid) if last else None,
                **info,
            )
        )
    return {"items": items}


def get_conversation_for_user(db, cid, uid):
    rows = list_user_conversations(db, uid, cid=cid)["items"]
    if not rows:
        raise HTTPException(404, "Conversation unavailable.")
    return rows[0]


def history_participant(db, cid, uid):
    member = repo.get_participant(db, cid, uid)
    if (
        member
        and member.left_at
        and member.left_sequence is not None
        and not member.deleted_at
    ):
        return member
    return require_participant(db, cid, uid)


def get_conversation_messages(db, cid, uid, cursor):
    member = history_participant(db, cid, uid)
    rows = messages.list_page(
        db,
        cid,
        cursor,
        min_sequence=member.cleared_before_sequence,
        max_sequence=member.left_sequence,
        viewer_id=uid,
    )
    page = rows[: cursor.limit]
    if cursor.after is None:
        page.reverse()
    return {
        "items": [
            dict(serialize_message(m, uid), can_acknowledge=False)
            if member.left_at
            else serialize_message(m, uid)
            for m in page
        ],
        "has_more": len(rows) > cursor.limit,
        "next_before": page[0].sequence if page else None,
        "next_after": page[-1].sequence if page else None,
    }


def mark_conversation_read(db, cid, uid, mid):
    with write(db):
        member = require_participant(db, cid, uid)
        member.marked_unread = False
        target = messages.get_by_id(db, mid)
        if not target or target.conversation_id != cid or target.sender_id == uid:
            raise HTTPException(404, "Incoming message unavailable.")
        if target.sequence <= member.last_read_sequence:
            return []
        member.last_read_sequence = target.sequence
        member.last_read_at = now()
        return mark_messages_read(db, cid, uid, target.sequence)


MUTE_DELTAS = {
    "1h": timedelta(hours=1),
    "8h": timedelta(hours=8),
    "24h": timedelta(days=1),
    "7d": timedelta(days=7),
}


def update_conversation_state(db, cid, uid, data):
    changes = []
    with write(db):
        member = history_participant(db, cid, uid)
        if member.deleted_at is not None:
            raise HTTPException(404, "Conversation unavailable.")
        stamp = now()
        if data.marked_unread is True:
            member.marked_unread = True
        elif data.marked_unread is False:
            member.marked_unread = False
            latest_seq = messages.latest_sequence(db, cid)
            if not member.left_at and latest_seq > member.last_read_sequence:
                member.last_read_sequence = latest_seq
                member.last_read_at = stamp
                changes = mark_messages_read(db, cid, uid, latest_seq)
        if data.pinned is True:
            member.pinned_at = member.pinned_at or stamp
        elif data.pinned is False:
            member.pinned_at = None
        if data.archived is True:
            member.archived_at = member.archived_at or stamp
        elif data.archived is False:
            member.archived_at = None
        if data.muted is False:
            member.muted_until = None
        elif data.mute_duration == "always":
            member.muted_until = datetime(9999, 12, 31, 23, 59, 59)
        elif data.mute_duration in MUTE_DELTAS:
            member.muted_until = stamp + MUTE_DELTAS[data.mute_duration]
    return get_conversation_for_user(db, cid, uid), changes


def delete_conversation_for_user(db, cid, uid):
    with write(db):
        member = history_participant(db, cid, uid)
        latest_seq = messages.latest_sequence(db, cid)
        member.deleted_at = now()
        member.cleared_before_sequence = max(member.cleared_before_sequence, latest_seq)
        member.last_read_sequence = max(member.last_read_sequence, latest_seq)
        member.marked_unread = False
        member.pinned_at = None
        member.archived_at = None
