from datetime import timedelta

from app.db.session import SessionLocal
from app.models import Message
from app.services.expiry import expire_due
from app.utils.time import now


def test_invites_links_and_timer(people):
    a, b, c, d = people
    chat = a.call(
        "POST",
        "/groups",
        201,
        name="Class",
        member_ids=[b.id, c.id],
        invite=True,
        timer=30,
    )
    cid = chat["id"]
    path = "/groups/" + cid
    assert b.call("GET", "/groups/invitations")["items"][0]["id"] == cid
    b.call("GET", path, 404)
    b.send(cid, code=404)
    a.call("POST", path + "/members", 409, user_id=b.id)
    a.call("POST", path + "/invitations/" + b.id + "?accept=true", 403)
    b.call("POST", path + "/invitations/" + b.id + "?accept=true", 204)
    a.call("POST", path + "/invitations/" + c.id + "?accept=false", 204)
    assert not c.call("GET", "/groups/invitations")["items"]
    msg = a.send(cid, "vanish")
    b.call("POST", f"/conversations/{cid}/read", 204, through_message_id=msg["id"])
    with SessionLocal.begin() as db:
        row = db.get(Message, msg["sequence"])
        assert now() < row.expires_at <= now() + timedelta(seconds=30)
        row.expires_at = now() - timedelta(seconds=1)
    assert expire_due()
    assert not b.call("GET", f"/conversations/{cid}/messages")["items"]
    assert not a.call("GET", "/conversations/search/messages?q=vanish")["items"]
    assert not a.call("GET", "/conversations/" + cid)["last_message"]
    key = a.call("PATCH", path, link=True)["join_key"]
    d.call("POST", "/groups/requests", 204, key=key)
    d.call("GET", path, 404)
    b.call("POST", path + "/invitations/" + d.id + "?accept=true", 403)
    a.call("POST", path + "/invitations/" + d.id + "?accept=true", 204)
    d.call("GET", path)
    d.call("DELETE", path + "/members/" + d.id, 204)
    d.call("GET", path, 404)
