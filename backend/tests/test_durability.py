"""Regression tests for actual interpreter restart and late notifications."""

import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from fastapi import HTTPException

from app.db.session import SessionLocal
from app.models import Message
from app.schemas.message import NewMessage
from app.services import group_service, message_service
from app.utils.ids import new_id
from app.websocket.manager import manager


def test_process_restart_and_repeat_seed(tmp_path):
    directory = Path(__file__).resolve().parents[1]
    env = {
        **os.environ,
        "DATABASE_URL": "sqlite:///" + (tmp_path / "restart.db").as_posix(),
    }
    for _ in range(2):
        subprocess.run(
            [sys.executable, "-m", "app.seed.seed_data"],
            env=env,
            cwd=directory,
            check=True,
        )
    program = """
from app.db.session import SessionLocal
from app.models import User,Conversation,Message,Participant,GroupDetail
from app.services import message_service
from app.schemas.message import NewMessage
from app.utils.ids import new_id
import sys
with SessionLocal() as db:
    assert db.query(User).count()==8
    assert db.query(Conversation).count()==8
    assert db.query(GroupDetail).count()==2
    group=db.query(GroupDetail).filter_by(name="Weekend crew").one()
    assert db.query(Participant).filter_by(conversation_id=group.conversation_id,left_at=None).count()==4
    admin=db.query(User).filter_by(phone_number="+15550000001").one()
    if sys.argv[1]=="send":
        assert db.query(Message).count()==33
        for kind in ("DIRECT","GROUP"):
            chat=db.query(Conversation).filter_by(type=kind).first()
            message_service.send_text_message(db,chat.id,admin.id,NewMessage(content="Restart "+kind,client_message_id=new_id()))
    else:
        assert db.query(Message).count()==35
        for kind in ("DIRECT","GROUP"):
            row=db.query(Message).filter_by(content="Restart "+kind).one()
            assert row.receipts and row.sender_id==admin.id
"""
    for stage in ("send", "read"):
        subprocess.run(
            [sys.executable, "-c", program, stage], env=env, cwd=directory, check=True
        )


def test_failed_broadcast_is_recoverable(people, monkeypatch):
    a, b, *_ = people
    cid = a.direct(b)

    async def drop(*args):
        with SessionLocal() as db:
            assert db.query(Message).filter_by(conversation_id=cid).count() == 1

    monkeypatch.setattr(manager, "send_to_users", drop)
    key = new_id()
    m = a.send(cid, "missed event", key=key)
    assert a.send(cid, "missed event", 200, key)["id"] == m["id"]
    page = b.call("GET", f"/conversations/{cid}/messages?after=0")
    assert len(page["items"]) == 1 and page["items"][0]["id"] == m["id"]


def test_removal_and_send_are_serialized(people):
    a, b, c, _ = people
    cid = a.call("POST", "/groups", 201, name="Race", member_ids=[b.id, c.id])["id"]

    def remove():
        with SessionLocal() as db:
            group_service.remove_group_member(db, cid, a.id, b.id)

    def send():
        with SessionLocal() as db:
            try:
                message_service.send_text_message(
                    db,
                    cid,
                    b.id,
                    NewMessage(content="Race", client_message_id=new_id()),
                )
                return True
            except HTTPException as exc:
                assert exc.status_code == 404
                return False

    with ThreadPoolExecutor(2) as pool:
        future = pool.submit(remove)
        sent = pool.submit(send).result()
        future.result()
    b.send(cid, code=404)
    with SessionLocal() as db:
        assert db.query(Message).count() == int(sent)
    assert a.send(cid)["receipt_counts"]["total"] == 1


def test_revoked_socket_and_alias_validation(people):
    a, b, c, _ = people
    cid = a.call("POST", "/groups", 201, name="Review", member_ids=[b.id, c.id])["id"]
    with b.socket() as socket:
        assert socket.receive_json()["event"] == "ready"
        a.call("DELETE", f"/groups/{cid}/members/{b.id}", 204)
        assert socket.receive_json()["event"] == "group.revoked"
        a.send(cid, "private")
        socket.send_json({"event": "presence.ping", "data": {}})
        assert socket.receive_json()["event"] == "presence.pong"
        socket.send_json(
            {"event": "typing.start", "data": {"conversation_id": cid, "user_id": a.id}}
        )
        assert socket.receive_json()["data"]["code"] == 422
        socket.send_json({"event": "typing.start", "data": {"conversation_id": cid}})
        assert socket.receive_json()["data"]["code"] == 404
