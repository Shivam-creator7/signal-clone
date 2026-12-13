import base64

from app.db.session import SessionLocal
from app.models import Message
from app.services.expiry import expire_due
from app.utils.ids import new_id
from app.utils.time import now


def test_attachment_access_persistence_and_expiry(people):
    a, b, c, _ = people
    cid = a.direct(b)
    path = f"/conversations/{cid}/messages"
    file = {
        "name": "notes.txt",
        "media_type": "text/plain",
        "data": base64.b64encode(b"hello").decode(),
    }
    payload = {
        "content": "notes.txt",
        "client_message_id": new_id(),
        "attachment": file,
    }
    sent = a.call("POST", path, 201, **payload)
    assert sent["attachment"] == {"name": "notes.txt", "media_type": "text/plain"}
    assert a.call("POST", path, 200, **payload)["id"] == sent["id"]
    download = path + "/" + sent["id"] + "/attachment"
    assert b.call("GET", download) == file
    c.call("GET", download, 404)
    a.call("POST", path, 409, **{**payload, "attachment": {**file, "data": "d29ybGQ="}})
    for invalid in (
        {**file, "name": "../notes.txt"},
        {**file, "data": "!"},
        {**file, "media_type": "image/png"},
    ):
        a.call(
            "POST",
            path,
            422,
            content="invalid",
            client_message_id=new_id(),
            attachment=invalid,
        )
    b.call("DELETE", "/conversations/" + cid, 204)
    a.send(cid, "new")
    b.call("GET", download, 404)
    with SessionLocal() as db:
        message = db.query(Message).filter_by(id=sent["id"]).one()
        message.expires_at = now()
        db.commit()
    expire_due()
    a.call("GET", download, 404)
    with SessionLocal() as db:
        assert db.query(Message).filter_by(id=sent["id"]).one().attachment is None


def test_reaction_replacement_removal_and_membership(people):
    a, b, c, _ = people
    cid = a.direct(b)
    sent = a.send(cid)
    path = f"/conversations/{cid}/messages/{sent['id']}/reaction"
    assert b.call("POST", path, emoji="👍")["reactions"] == {b.id: "👍"}
    assert b.call("POST", path, emoji="❤️")["reactions"] == {b.id: "❤️"}
    c.call("POST", path, 404, emoji="👍")
    b.call("POST", path, 422, emoji="arbitrary text")
    assert b.call("POST", path, emoji=None)["reactions"] == {}
