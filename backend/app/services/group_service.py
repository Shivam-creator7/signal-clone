from fastapi import HTTPException

from app.db.session import write
from app.models import Conversation, GroupDetail, Participant
from app.models.group_detail import Invitation
from app.repositories import conversation_repository as chats
from app.repositories import group_repository as repo
from app.repositories import message_repository as messages
from app.utils.ids import new_id
from app.utils.time import now

from .conversation_service import get_conversation_for_user
from .message_service import require_participant
from .user_service import public, require_user


def is_group_admin(member):
    return member.role == "ADMIN" and member.left_at is None


def access(db, cid, uid, admin=False):
    participant = require_participant(db, cid, uid)
    group = repo.get_details(db, cid)
    if not group:
        raise HTTPException(404, "Group unavailable.")
    if admin and not is_group_admin(participant):
        raise HTTPException(403, "Only group admins can do that.")
    return group


def details(group):
    return {
        "conversation_id": group.conversation_id,
        "name": group.name,
        "description": group.description,
        "avatar_url": group.avatar_url,
        "timer": group.timer,
        "join_key": group.join_key,
        "allow_add": group.allow_add,
    }


def create_group(db, creator, data):
    with write(db):
        members = [creator, *data.member_ids]
        if len(set(members)) != len(members):
            raise HTTPException(409, "Choose each member only once.")
        for uid in members:
            require_user(db, uid)
        chat = Conversation(type="GROUP", created_by=creator)
        db.add(chat)
        db.flush()
        db.add(
            GroupDetail(
                conversation_id=chat.id,
                name=data.name,
                avatar_url=data.avatar_url,
                timer=data.timer,
            )
        )
        db.flush()
        for uid in members:
            if data.invite and uid != creator:
                db.add(
                    Invitation(conversation_id=chat.id, user_id=uid, inviter_id=creator)
                )
                continue
            db.add(
                Participant(
                    conversation_id=chat.id,
                    user_id=uid,
                    role="ADMIN" if uid == creator else "MEMBER",
                )
            )
    return get_conversation_for_user(db, chat.id, creator)


def get_group_details(db, cid, uid):
    group = access(db, cid, uid)
    result = details(group)
    admin = is_group_admin(chats.get_participant(db, cid, uid))
    pending = db.query(Invitation).filter_by(conversation_id=cid).all()
    result["pending"] = [
        {
            "user": public(i.user),
            "request": i.inviter_id is None,
            "mine": i.inviter_id == uid,
        }
        for i in pending
        if admin or i.inviter_id == uid
    ]
    result["invited"] = sum(i.inviter_id is not None for i in pending)
    if not admin:
        result["join_key"] = None
    return result


def update_group_details(db, cid, uid, data):
    with write(db):
        group = access(db, cid, uid, admin=True)
        for key, value in data.model_dump(exclude_unset=True).items():
            if key == "link":
                group.join_key = new_id() if value else None
            else:
                setattr(group, key, value)
        return details(group)


def list_group_members(db, cid, uid):
    access(db, cid, uid)
    return {
        "items": [
            {"user": public(m.user), "role": m.role} for m in repo.list_members(db, cid)
        ]
    }


def add_group_member(db, cid, uid, target):
    with write(db):
        access(db, cid, uid, admin=True)
        if db.get(Invitation, (cid, target)):
            raise HTTPException(409, "An invitation or request is already pending.")
        return enroll(db, cid, target)


def enroll(db, cid, target):
    user = require_user(db, target)
    member = chats.get_participant(db, cid, target)
    if member and member.left_at is None:
        raise HTTPException(409, "Already a member.")
    reserved = (
        db.query(Invitation)
        .filter_by(conversation_id=cid)
        .filter(Invitation.inviter_id.isnot(None), Invitation.user_id != target)
        .count()
    )
    if len(repo.list_members(db, cid)) + reserved >= 51:
        raise HTTPException(400, "This group is full.")
    if not member:
        member = Participant(conversation_id=cid, user_id=target)
        db.add(member)
    pending = db.get(Invitation, (cid, target))
    if pending:
        db.delete(pending)
    member.deleted_at = None
    member.departure = None
    member.left_sequence = None
    member.role = (
        "ADMIN"
        if not any(is_group_admin(p) for p in repo.list_members(db, cid))
        else "MEMBER"
    )
    member.joined_at = now()
    member.left_at = None
    member.last_read_sequence = messages.latest_sequence(db, cid)
    return {"user": public(user), "role": member.role}


def remove_group_member(db, cid, uid, target):
    with write(db):
        group = access(db, cid, uid, admin=target != uid)
        member = require_participant(db, cid, target)
        remaining = [p for p in repo.list_members(db, cid) if p.user_id != target]
        if is_group_admin(member) and not any(is_group_admin(p) for p in remaining):
            if uid != target:
                raise HTTPException(409, "Cannot remove the last admin.")
            if remaining:
                min(remaining, key=lambda p: (p.joined_at, p.id)).role = "ADMIN"
            else:
                group.join_key = None
        if uid == target:
            member.left_sequence = messages.latest_sequence(db, cid)
            member.departure = {
                "title": group.name,
                "avatar": group.avatar_url,
                "member_count": len(remaining),
                "invited": db.query(Invitation)
                .filter_by(conversation_id=cid)
                .filter(Invitation.inviter_id.isnot(None))
                .count(),
            }
            member.marked_unread = False
            member.deleted_at = None
            member.archived_at = None
        member.left_at = now()


def batch(db, cid, uid, data):
    with write(db):
        group = access(db, cid, uid)
        admin = is_group_admin(chats.get_participant(db, cid, uid))
        if not admin and not (group.allow_add and data.invite):
            raise HTTPException(403, "Only admins can do that.")
        if len(set(data.member_ids)) != len(data.member_ids):
            raise HTTPException(409, "Duplicate member.")
        for target in data.member_ids:
            require_user(db, target)
            member = chats.get_participant(db, cid, target)
            if (member and not member.left_at) or db.get(Invitation, (cid, target)):
                raise HTTPException(409, "Already a member or invited.")
            if data.invite:
                db.add(Invitation(conversation_id=cid, user_id=target, inviter_id=uid))
            else:
                enroll(db, cid, target)
            db.flush()
        if (
            len(repo.list_members(db, cid))
            + db.query(Invitation)
            .filter_by(conversation_id=cid)
            .filter(Invitation.inviter_id.isnot(None))
            .count()
            > 51
        ):
            raise HTTPException(409, "This group is full.")


def inbox(db, uid):
    return {
        "items": [
            {
                "id": i.conversation_id,
                "name": i.group.name,
                "avatar_url": i.group.avatar_url,
            }
            for i in db.query(Invitation)
            .filter_by(user_id=uid)
            .filter(Invitation.inviter_id.isnot(None))
        ]
    }


def request_join(db, uid, key):
    with write(db):
        group = db.query(GroupDetail).filter_by(join_key=key).first()
        if not group:
            raise HTTPException(404, "Group link is inactive.")
        cid = group.conversation_id
        member = chats.get_participant(db, cid, uid)
        if member and not member.left_at:
            raise HTTPException(409, "Already a member.")
        if db.get(Invitation, (cid, uid)):
            raise HTTPException(409, "An invitation or request is already pending.")
        db.add(Invitation(conversation_id=cid, user_id=uid))
        return cid


def resolve(db, cid, actor, target, accept):
    with write(db):
        pending = db.get(Invitation, (cid, target))
        if not pending:
            raise HTTPException(404, "Invitation no longer available.")
        if pending.inviter_id and actor == target:
            pass
        elif not accept and actor == pending.inviter_id:
            access(db, cid, actor)
        else:
            access(db, cid, actor, admin=True)
            if accept and pending.inviter_id:
                raise HTTPException(403, "Only the invitee can accept.")
        if accept:
            enroll(db, cid, target)
        else:
            db.delete(pending)
