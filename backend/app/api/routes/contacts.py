from fastapi import APIRouter, Query

from app.core.dependencies import DB, Actor
from app.schemas.common import ID
from app.schemas.contact import NewContact
from app.services import user_service as service

router = APIRouter(prefix="/contacts")


@router.get("")
def list_contacts(db: DB, actor: Actor, q: str = Query("", max_length=80)):
    return service.list_contacts(db, actor, q)


@router.post("", status_code=201)
def add_contact(data: NewContact, db: DB, actor: Actor):
    return service.add_contact(db, actor, data.contact_user_id)


@router.delete("/{contact_user_id}", status_code=204)
def remove_contact(contact_user_id: ID, db: DB, actor: Actor):
    service.remove_contact(db, actor, contact_user_id)
