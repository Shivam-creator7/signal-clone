from sqlalchemy import func

from app.models import Conversation, Message, Participant


def get_by_id(db, cid):
    return db.get(Conversation, cid)


def get_by_direct_key(db, key):
    return db.query(Conversation).filter_by(direct_key=key).first()


def get_participant(db, cid, uid):
    return db.query(Participant).filter_by(conversation_id=cid, user_id=uid).first()


def list_active_participants(db, cid):
    return db.query(Participant).filter_by(conversation_id=cid, left_at=None).all()


def shared_group_counts(db, uid):
    # Include only groups in which both users still participate.
    my_groups = (
        db.query(Participant.conversation_id)
        .join(Conversation, Conversation.id == Participant.conversation_id)
        .filter(
            Participant.user_id == uid,
            Participant.left_at.is_(None),
            Conversation.type == "GROUP",
        )
    )
    counts = (
        db.query(Participant.user_id, func.count(Participant.id))
        .filter(
            Participant.conversation_id.in_(my_groups),
            Participant.left_at.is_(None),
            Participant.user_id != uid,
        )
        .group_by(Participant.user_id)
    )
    return dict(counts.all())


def list_for_user(db, uid, cid=None):
    # Only load the latest visible message and unread count per chat.
    latest = (
        db.query(func.max(Message.sequence))
        .filter(
            Message.conversation_id == Conversation.id,
            Participant.left_at.is_(None),
            Message.deleted_at.is_(None),
            Message.sequence > Participant.cleared_before_sequence,
        )
        .correlate(Conversation, Participant)
        .scalar_subquery()
    )
    unread = (
        db.query(func.count(Message.sequence))
        .filter(
            Message.conversation_id == Conversation.id,
            Participant.left_at.is_(None),
            Message.sender_id != uid,
            Message.sequence > Participant.last_read_sequence,
            Message.deleted_at.is_(None),
            Message.sequence > Participant.cleared_before_sequence,
        )
        .correlate(Conversation, Participant)
        .scalar_subquery()
    )
    rows = (
        db.query(Conversation, Participant, Message, unread)
        .join(Participant, Participant.conversation_id == Conversation.id)
        .outerjoin(Message, Message.sequence == latest)
        .filter(
            Participant.user_id == uid,
            Participant.left_at.is_(None) | Participant.left_sequence.isnot(None),
            Participant.deleted_at.is_(None),
        )
    )
    if cid:
        rows = rows.filter(Conversation.id == cid)
    return rows.order_by(
        Participant.pinned_at.is_(None),
        Participant.pinned_at.desc(),
        func.coalesce(
            Participant.left_at, Conversation.last_message_at, Conversation.created_at
        ).desc(),
        Conversation.id,
    ).all()
