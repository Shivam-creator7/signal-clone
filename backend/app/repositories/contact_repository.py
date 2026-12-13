from app.models import Contact, User

from .user_repository import matches


def list_by_owner(db, owner, q=""):
    query = (
        db.query(Contact)
        .join(User, User.id == Contact.contact_user_id)
        .filter(Contact.owner_id == owner)
    )
    if q:
        query = query.filter(matches(q))
    return query.order_by(User.display_name).all()


def get_pair(db, owner, user):
    return db.query(Contact).filter_by(owner_id=owner, contact_user_id=user).first()


def add(db, owner, user):
    entry = Contact(owner_id=owner, contact_user_id=user)
    db.add(entry)
    db.flush()
    return entry


def remove(db, entry):
    db.delete(entry)
