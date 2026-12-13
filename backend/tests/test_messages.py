from app.db.session import SessionLocal
from app.models import Message, Receipt
from app.utils.ids import new_id


def test_message_search_scope_paging_and_cleared_history(people):
    a, b, c, d = people
    ab, ac = a.direct(b), a.direct(c)
    first = b.send(ab, "HÉLLO 100%")
    second = a.send(ac, "héllo there")
    path = "/conversations/search/messages?q=héllo"
    page = a.call("GET", path + "&limit=1")
    assert page["has_more"] and page["items"][0]["sequence"] == second["sequence"]
    assert (
        a.call("GET", path + f"&before={second['sequence']}")["items"][0]["content"]
        == first["content"]
    )
    assert len(a.call("GET", path + "&conversation_id=" + ab)["items"]) == 1
    assert not d.call("GET", path + "&conversation_id=" + ab)["items"]
    assert len(a.call("GET", "/conversations/search/messages?q=%25")["items"]) == 1
    a.call("DELETE", "/conversations/" + ab, 204)
    b.send(ab, "new")
    assert not a.call("GET", path + "&conversation_id=" + ab)["items"]
    assert len(b.call("GET", path)["items"]) == 1


def test_replay_read_boundary_and_delivery(people):
    a, b, c, _ = people
    cid = a.direct(b)
    path = f"/conversations/{cid}"
    a.send(cid, " ", 422)
    a.send(cid, "x" * 4001, 422)
    a.call(
        "POST",
        path + "/messages",
        422,
        content="test",
        client_message_id=new_id(),
        sender_id=c.id,
    )
    key = new_id()
    first = a.send(cid, " First ", key=key)
    assert first["content"] == "First" and first["created_at"].endswith("Z")
    assert a.send(cid, "First", 200, key) == first
    a.send(cid, "changed", 409, key)
    later = a.send(cid)
    c.call("POST", path + "/delivered", 404, message_ids=[first["id"]])
    b.call("POST", path + "/delivered", 404, message_ids=[first["id"], new_id()])
    assert a.call("GET", path + "/messages")["items"][0]["status"] == "SENT"
    b.call("POST", path + "/delivered", 204, message_ids=[first["id"]])
    assert a.call("GET", path + "/messages")["items"][0]["status"] == "DELIVERED"
    b.call("POST", path + "/read", 204, through_message_id=first["id"])
    assert b.call("GET", path)["unread_count"] == 1
    b.call("POST", path + "/read", 204, through_message_id=later["id"])
    b.call("POST", path + "/read", 204, through_message_id=first["id"])
    assert b.call("GET", path)["unread_count"] == 0
    with SessionLocal() as db:
        assert db.query(Message).count() == 2
        assert all(r.delivered_at <= r.read_at for r in db.query(Receipt))


def test_message_edit_and_delete(people):
    a, b, c, _ = people
    cid = a.direct(b)
    msg = a.send(cid, "Initial text")
    m_path = f"/conversations/{cid}/messages/{msg['id']}"

    b.call("PATCH", m_path, 403, content="Tamper")
    edited = a.call("PATCH", m_path, 200, content="Updated text")
    assert edited["content"] == "Updated text" and edited["edited_at"] is not None
    assert (
        b.call("GET", f"/conversations/{cid}/messages")["items"][0]["content"]
        == "Updated text"
    )

    # Delete for me hides only for requester.
    b.call("DELETE", m_path + "?scope=me", 204)
    assert not b.call("GET", f"/conversations/{cid}/messages")["items"]
    assert len(a.call("GET", f"/conversations/{cid}/messages")["items"]) == 1

    # Only sender can delete for everyone.
    b.call("DELETE", m_path + "?scope=everyone", 404)
    msg2 = a.send(cid, "Second")
    b.call("DELETE", f"/conversations/{cid}/messages/{msg2['id']}?scope=everyone", 403)
    a.call("DELETE", f"/conversations/{cid}/messages/{msg2['id']}?scope=everyone", 204)
    assert [
        m["id"] for m in a.call("GET", f"/conversations/{cid}/messages")["items"]
    ] == [msg["id"]]
    c.call("PATCH", m_path, 404, content="No access")
