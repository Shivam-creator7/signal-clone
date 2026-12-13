from app.models import GroupDetail

from .conversation_repository import list_active_participants


def get_details(db, cid):
    return db.get(GroupDetail, cid)


def list_members(db, cid):
    return list_active_participants(db, cid)
