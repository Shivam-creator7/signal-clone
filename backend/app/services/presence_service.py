from sqlalchemy import or_

from app.db.session import SessionLocal, write
from app.models import Contact, Participant, User
from app.utils.time import iso, now

online = set()


def set_user_online(uid):
    online.add(uid)


def set_user_offline(uid):
    online.discard(uid)
    with SessionLocal() as db, write(db):
        user = db.get(User, uid)
        user.last_seen_at = now()
        return iso(user.last_seen_at)


def is_user_online(uid):
    return uid in online


def get_user_presence(user):
    return {"online": is_user_online(user.id), "last_seen_at": iso(user.last_seen_at)}


def audience(uid):
    with SessionLocal() as db:
        chats = db.query(Participant.conversation_id).filter_by(
            user_id=uid, left_at=None
        )
        peers = {
            p
            for (p,) in db.query(Participant.user_id).filter(
                Participant.conversation_id.in_(chats), Participant.left_at.is_(None)
            )
        }
        for entry in db.query(Contact).filter(
            or_(Contact.owner_id == uid, Contact.contact_user_id == uid)
        ):
            peers.update([entry.owner_id, entry.contact_user_id])
        return peers - {uid}
