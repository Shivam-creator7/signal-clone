import pytest
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from app.db.session import SessionLocal
from app.models import Contact, Message
from app.repositories import message_repository


def test_rollback(people, monkeypatch):
    a, b, *_ = people
    cid = a.direct(b)
    with SessionLocal() as db:
        assert db.scalar(text("pragma foreign_keys")) == 1
        assert db.scalar(text("pragma journal_mode")) == "wal"
        db.add(Contact(owner_id=a.id, contact_user_id=a.id))
        with pytest.raises(IntegrityError):
            db.commit()
    create = message_repository.create

    def fail(*args):
        create(*args)
        raise IntegrityError("test", {}, Exception())

    monkeypatch.setattr(message_repository, "create", fail)
    a.send(cid, code=503)
    with SessionLocal() as db:
        assert not db.query(Message).count()
