from fastapi import APIRouter

from app.core.dependencies import DB, Actor
from app.schemas.common import ID, UserId
from app.schemas.group import EditGroup, GroupBatch, Join, NewGroup
from app.services import group_service as service
from app.websocket.manager import manager

router = APIRouter(prefix="/groups")


@router.post("", status_code=201)
async def create_group(db: DB, actor: Actor, data: NewGroup):
    chat = service.create_group(db, actor, data)
    db.close()
    await manager.group_change(chat["id"], "created")
    if data.invite:
        await manager.send_to_users(data.member_ids, "invitations.updated", {})
    return chat


@router.get("/invitations")
def inbox(db: DB, actor: Actor):
    return service.inbox(db, actor)


@router.post("/requests", status_code=204)
async def request_join(db: DB, actor: Actor, data: Join):
    cid = service.request_join(db, actor, data.key)
    await manager.group_change(cid, "edited")


@router.post("/{conversation_id}/batch", status_code=204)
async def batch(conversation_id: ID, db: DB, actor: Actor, data: GroupBatch):
    service.batch(db, conversation_id, actor, data)
    await manager.group_change(conversation_id, "edited")
    if data.invite:
        await manager.send_to_users(data.member_ids, "invitations.updated", {})


@router.post("/{conversation_id}/invitations/{user_id}", status_code=204)
async def resolve_invite(
    conversation_id: ID, user_id: ID, accept: bool, db: DB, actor: Actor
):
    service.resolve(db, conversation_id, actor, user_id, accept)
    await manager.group_change(conversation_id, "edited")
    await manager.send_to_user(user_id, "invitations.updated", {})


@router.get("/{conversation_id}")
def get_group(conversation_id: ID, db: DB, actor: Actor):
    return service.get_group_details(db, conversation_id, actor)


@router.patch("/{conversation_id}")
async def update_group(conversation_id: ID, db: DB, actor: Actor, data: EditGroup):
    group = service.update_group_details(db, conversation_id, actor, data)
    await manager.group_change(conversation_id, "edited")
    return group


@router.get("/{conversation_id}/members")
def members(conversation_id: ID, db: DB, actor: Actor):
    return service.list_group_members(db, conversation_id, actor)


@router.post("/{conversation_id}/members", status_code=201)
async def add_member(conversation_id: ID, db: DB, actor: Actor, data: UserId):
    member = service.add_group_member(db, conversation_id, actor, data.user_id)
    await manager.group_change(conversation_id, "added")
    return member


@router.delete("/{conversation_id}/members/{user_id}", status_code=204)
async def remove_member(conversation_id: ID, user_id: ID, db: DB, actor: Actor):
    service.remove_group_member(db, conversation_id, actor, user_id)
    if actor == user_id:
        await manager.group_change(conversation_id, "edited")
        await manager.send_to_user(actor, "groups.changed", {})
    else:
        await manager.group_change(conversation_id, "removed", user_id)
