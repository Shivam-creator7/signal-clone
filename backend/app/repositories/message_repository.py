from sqlalchemy import func
from sqlalchemy.orm import raiseload, selectinload

from app.models import HiddenMessage, Message, Participant, Receipt


def search_visible(db, uid, text, cid, before, limit):
    query = (
        db.query(Message)
        .join(Participant, Participant.conversation_id == Message.conversation_id)
        .filter(
            Participant.user_id == uid,
            Participant.left_at.is_(None)
            | (Message.sequence <= Participant.left_sequence),
            Participant.deleted_at.is_(None),
            Message.sequence > Participant.cleared_before_sequence,
            Message.deleted_at.is_(None),
            ~Message.id.in_(
                db.query(HiddenMessage.message_id).filter(HiddenMessage.user_id == uid)
            ),
            func.instr(func.casefold(Message.content), text.casefold()) > 0,
        )
        .options(raiseload(Message.receipts))
    )
    if cid:
        query = query.filter(Message.conversation_id == cid)
    if before:
        query = query.filter(Message.sequence < before)
    return query.order_by(Message.sequence.desc()).limit(limit + 1).all()


def get_by_id(db, mid):
    return db.query(Message).filter_by(id=mid).first()


def get_by_client_id(db, sender, key):
    return db.query(Message).filter_by(sender_id=sender, client_message_id=key).first()


def latest_sequence(db, cid):
    return (
        db.query(func.max(Message.sequence)).filter_by(conversation_id=cid).scalar()
        or 0
    )


def list_page(db, cid, cursor, min_sequence=0, max_sequence=None, viewer_id=None):
    query = db.query(Message).filter(
        Message.conversation_id == cid,
        Message.deleted_at.is_(None),
        Message.sequence > min_sequence,
    )
    if viewer_id is not None:
        query = query.filter(
            ~Message.id.in_(
                db.query(HiddenMessage.message_id).filter(
                    HiddenMessage.user_id == viewer_id
                )
            )
        )
    if max_sequence is not None:
        query = query.filter(Message.sequence <= max_sequence)
    if cursor.after is not None:
        query = query.filter(Message.sequence > cursor.after).order_by(Message.sequence)
    else:
        if cursor.before is not None:
            query = query.filter(Message.sequence < cursor.before)
        query = query.order_by(Message.sequence.desc())
    return query.limit(cursor.limit + 1).all()


def create(db, cid, sender, content, key, recipients):
    message = Message(
        conversation_id=cid,
        sender_id=sender,
        content=content,
        client_message_id=key,
        receipts=[Receipt(user_id=uid) for uid in recipients],
    )
    db.add(message)
    db.flush()
    return message


def list_receipts(db, cid, uid, ids=None, through=None):
    query = (
        db.query(Receipt)
        .join(Message)
        .filter(Message.conversation_id == cid, Receipt.user_id == uid)
    )
    if ids is not None:
        query = query.filter(Receipt.message_id.in_(ids))
    if through is not None:
        query = query.filter(Message.sequence <= through, Receipt.read_at.is_(None))
    return query.options(
        selectinload(Receipt.message).selectinload(Message.receipts)
    ).all()
