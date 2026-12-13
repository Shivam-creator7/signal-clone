import os
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Configure an isolated database before importing the application.
tmp = tempfile.TemporaryDirectory()
os.environ["DATABASE_URL"] = "sqlite:///" + (Path(tmp.name) / "test.db").as_posix()
os.environ["ENVIRONMENT"] = "development"
os.environ["FRONTEND_ORIGIN"] = "http://localhost:3011"
os.environ["MOCK_OTP"] = "123456"

from app.core.config import ORIGIN
from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.main import app
from app.models import User
from app.services.auth_service import create_session, recent_requests
from app.utils.ids import new_id


@pytest.fixture
def client():
    recent_requests.clear()
    with TestClient(app, headers={"origin": ORIGIN}) as c:
        yield c
    Base.metadata.drop_all(engine)
    engine.dispose()


class Person:
    def __init__(self, c, i):
        self.client = c
        with SessionLocal.begin() as db:
            user = User(phone_number=f"+1555000000{i}", display_name=f"Person {i}")
            db.add(user)
            db.flush()
            self.id = user.id
            self.token = create_session(db, user)[0]["access_token"]
            self.headers = {"authorization": "Bearer " + self.token}

    def call(self, method, path, code=200, **body):
        r = self.client.request(
            method, "/api" + path, headers=self.headers, json=body or None
        )
        assert r.status_code == code, (path, r.status_code, r.text[:150])
        if r.content:
            return r.json()

    def direct(self, other, code=201):
        return self.call("POST", "/conversations/direct", code, user_id=other.id)["id"]

    def send(self, cid, text="hello", code=201, key=None):
        return self.call(
            "POST",
            f"/conversations/{cid}/messages",
            code,
            content=text,
            client_message_id=key or new_id(),
        )

    def socket(self, origin=ORIGIN):
        return self.client.websocket_connect(
            "/ws?token=" + self.token, headers={"origin": origin}
        )


@pytest.fixture
def people(client):
    return [Person(client, i) for i in range(1, 5)]
