from sqlalchemy import or_

from app.models import User


def get_by_id(db, user_id):
    return db.get(User, user_id)


def get_by_phone(db, phone):
    return db.query(User).filter_by(phone_number=phone).first()


def matches(q):
    cleaned = "".join(ch for ch in q if ch not in " ()-")
    return or_(
        User.display_name.icontains(q, autoescape=True),
        User.phone_number.contains(cleaned or q, autoescape=True),
    )


def search(db, q, me):
    return (
        db.query(User)
        .filter(User.id != me, User.display_name != "", matches(q))
        .order_by(User.display_name)
        .limit(30)
        .all()
    )
