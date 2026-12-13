from fastapi import HTTPException

from app.db.session import write
from app.repositories import contact_repository as contacts
from app.repositories import user_repository as users
from app.utils.time import iso


def public(user):
    return {
        "id": user.id,
        "display_name": user.display_name,
        "avatar_url": user.avatar_url,
        "about": user.about,
    }


def own(user):
    return dict(
        **public(user),
        phone_number=user.phone_number,
        profile_complete=bool(user.display_name),
    )


def require_user(db, uid):
    user = users.get_by_id(db, uid)
    if not user or not user.display_name:
        raise HTTPException(404, "User unavailable.")
    return user


def get_user_profile(db, uid):
    return public(require_user(db, uid))


def update_user_profile(db, uid, data):
    with write(db):
        user = users.get_by_id(db, uid)
        for key, value in data.model_dump(exclude_unset=True).items():
            setattr(user, key, value)
        if not user.display_name:
            raise HTTPException(422, "Enter a display name.")
        return own(user)


def search_users(db, q, uid):
    if not q.strip():
        raise HTTPException(422, "Enter a name or phone number.")
    return {"items": [public(u) for u in users.search(db, q.strip(), uid)]}


def contact(entry):
    return {
        "id": entry.id,
        "user": public(entry.user),
        "created_at": iso(entry.created_at),
    }


def list_contacts(db, uid, q=""):
    return {"items": [contact(c) for c in contacts.list_by_owner(db, uid, q.strip())]}


def add_contact(db, uid, other):
    with write(db):
        require_user(db, other)
        if uid == other:
            raise HTTPException(400, "You cannot add yourself.")
        if contacts.get_pair(db, uid, other):
            raise HTTPException(409, "Already in your contacts.")
        return contact(contacts.add(db, uid, other))


def remove_contact(db, uid, other):
    with write(db):
        entry = contacts.get_pair(db, uid, other)
        if not entry:
            raise HTTPException(404, "Contact not found.")
        contacts.remove(db, entry)
