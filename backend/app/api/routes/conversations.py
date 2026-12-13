from typing import Annotated

from fastapi import APIRouter, Query, Response

from app.core.dependencies import DB, Actor
from app.schemas.common import ID, UserId
from app.schemas.conversation import ConversationStateUpdate, Cursor
from app.schemas.message import Delivered, NewMessage, Read
from app.services import conversation_service as service
from app.services import message_service
from app.websocket.manager import manager

router = APIRouter(prefix="/conversations")


@router.get("")
def list_conversations(db: DB, actor: Actor, q: str = Query("", max_length=80)):
    return service.list_user_conversations(db, actor, q)


@router.post("/direct", status_code=201)
async def create_direct(db: DB, actor: Actor, data: UserId, response: Response):
    chat, created = service.get_or_create_direct_conversation(db, actor, data.user_id)
    if created:
        db.close()
        await manager.send_to_users(
            [actor, data.user_id],
            "conversation.updated",
            {"conversation_id": chat["id"]},
        )
    else:
        response.status_code = 200
    return chat


@router.get("/search/messages")
def search_messages(
    db: DB,
    actor: Actor,
    q: str = Query(min_length=1, max_length=80, pattern=r"\S"),
    conversation_id: ID | None = None,
    before: int | None = Query(None, ge=1, le=2**63 - 1),
    limit: int = Query(50, ge=1, le=100),
):
    return message_service.search_messages(db, actor, q, conversation_id, before, limit)


@router.get("/{conversation_id}")
def get_conversation(conversation_id: ID, db: DB, actor: Actor):
    return service.get_conversation_for_user(db, conversation_id, actor)


@router.get("/{conversation_id}/messages")
def get_messages(
    conversation_id: ID, db: DB, actor: Actor, cursor: Annotated[Cursor, Query()]
):
    return service.get_conversation_messages(db, conversation_id, actor, cursor)


@router.post("/{conversation_id}/messages", status_code=201)
async def send_message(
    conversation_id: ID, db: DB, actor: Actor, data: NewMessage, response: Response
):
    message, participants = message_service.send_text_message(
        db, conversation_id, actor, data
    )
    if participants:
        await manager.send_to_users(
            set(participants) - {actor},
            "message.new",
            {**message, "can_acknowledge": True},
        )
        await manager.send_to_user(actor, "message.new", message)
    else:
        response.status_code = 200
    return message


@router.post("/{conversation_id}/delivered", status_code=204)
async def delivered(conversation_id: ID, db: DB, actor: Actor, data: Delivered):
    await manager.receipts(
        message_service.mark_message_delivered(
            db, conversation_id, actor, data.message_ids
        )
    )


@router.post("/{conversation_id}/read", status_code=204)
async def read(conversation_id: ID, db: DB, actor: Actor, data: Read):
    await manager.receipts(
        service.mark_conversation_read(
            db, conversation_id, actor, data.through_message_id
        )
    )


@router.patch("/{conversation_id}/state")
async def update_state(
    conversation_id: ID, db: DB, actor: Actor, data: ConversationStateUpdate
):
    chat, changes = service.update_conversation_state(db, conversation_id, actor, data)
    if changes:
        await manager.receipts(changes)
    return chat


@router.delete("/{conversation_id}", status_code=204)
def delete_conversation(conversation_id: ID, db: DB, actor: Actor):
    service.delete_conversation_for_user(db, conversation_id, actor)
