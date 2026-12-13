from fastapi import APIRouter, Query

from app.core.dependencies import DB, Actor, Current
from app.schemas.common import ID
from app.schemas.user import Profile
from app.services import user_service as service

router = APIRouter(prefix="/users")


@router.get("/me")
def me(user: Current, actor: Actor):
    return service.own(user)


@router.patch("/me")
def update_me(user: Current, db: DB, data: Profile):
    return service.update_user_profile(db, user.id, data)


@router.get("/search")
def search(actor: Actor, db: DB, q: str = Query(min_length=1, max_length=80)):
    return service.search_users(db, q, actor)


@router.get("/{user_id}")
def get_user(user_id: ID, actor: Actor, db: DB):
    return service.get_user_profile(db, user_id)
