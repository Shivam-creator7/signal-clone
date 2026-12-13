from concurrent.futures import ThreadPoolExecutor

from app.db.session import SessionLocal
from app.services.conversation_service import get_or_create_direct_conversation


def test_uniqueness_and_order(people):
    a, b, c, _ = people

    def create(pair):
        with SessionLocal() as db:
            return get_or_create_direct_conversation(db, *pair)

    with ThreadPoolExecutor(2) as pool:
        results = list(pool.map(create, [(a.id, b.id), (b.id, a.id)]))
    assert sum(created for chat, created in results) == 1
    cid = a.direct(b, 200)
    assert b.direct(a, 200) == cid
    c.call("GET", f"/conversations/{cid}", 404)
    c.call("GET", f"/conversations/{cid}/messages", 404)
    c.send(cid, code=404)
    b.direct(c)
    a.send(cid, "First")
    row = b.call("GET", "/conversations")["items"][0]
    assert (
        row["id"] == cid
        and row["last_message"]["content"] == "First"
        and row["unread_count"] == 1
    )
    assert len(b.call("GET", "/conversations?q=Person%201")["items"]) == 1


def test_direct_profile_card_counts_only_shared_active_groups(people):
    a, b, c, _ = people
    cid = a.direct(b)
    path = f"/conversations/{cid}"
    summary = a.call("GET", path)
    assert summary["peer_id"] == b.id
    assert summary["created_at"].endswith("Z") and summary["last_message"] is None
    assert summary["shared_group_count"] == 0
    group = c.call("POST", "/groups", 201, name="Together", member_ids=[a.id, b.id])
    assert a.call("GET", path)["shared_group_count"] == 1
    c.call("DELETE", f"/groups/{group['id']}/members/{a.id}", 204)
    assert b.call("GET", path)["shared_group_count"] == 0


def test_conversation_context_actions(people):
    a, b, c, _ = people
    cid_ab = a.direct(b)
    cid_ac = a.direct(c)
    a.send(cid_ab, "Older in AB")
    c.send(cid_ac, "Newer in AC")
    assert a.call("GET", "/conversations")["items"][0]["id"] == cid_ac

    # Pinning moves AB above AC despite older activity.
    pinned = a.call("PATCH", f"/conversations/{cid_ab}/state", pinned=True)
    assert pinned["pinned"] is True
    assert a.call("GET", "/conversations")["items"][0]["id"] == cid_ab
    a.call("PATCH", f"/conversations/{cid_ab}/state", pinned=False)
    assert a.call("GET", "/conversations")["items"][0]["id"] == cid_ac

    # Mark as unread and mark as read (advances read watermark for incoming messages).
    unread = a.call("PATCH", f"/conversations/{cid_ab}/state", marked_unread=True)
    assert unread["marked_unread"] is True
    read = a.call("PATCH", f"/conversations/{cid_ac}/state", marked_unread=False)
    assert read["marked_unread"] is False and read["unread_count"] == 0

    # Mute and unmute.
    muted = a.call("PATCH", f"/conversations/{cid_ab}/state", mute_duration="1h")
    assert muted["muted"] is True and muted["muted_until"] is not None
    unmuted = a.call("PATCH", f"/conversations/{cid_ab}/state", muted=False)
    assert unmuted["muted"] is False and unmuted["muted_until"] is None

    # Archive and automatic unarchive on new unmuted incoming message.
    archived = a.call("PATCH", f"/conversations/{cid_ab}/state", archived=True)
    assert archived["archived"] is True
    b.send(cid_ab, "Wake up archived")
    assert a.call("GET", f"/conversations/{cid_ab}")["archived"] is False

    # Per-user delete hides chat and clears history only for deleter.
    a.call("DELETE", f"/conversations/{cid_ab}", 204)
    assert all(
        item["id"] != cid_ab for item in a.call("GET", "/conversations")["items"]
    )
    assert len(b.call("GET", f"/conversations/{cid_ab}/messages")["items"]) == 2
    b.send(cid_ab, "After delete")
    a_msgs = a.call("GET", f"/conversations/{cid_ab}/messages")["items"]
    assert [m["content"] for m in a_msgs] == ["After delete"]

    # Non-participant cannot mutate or delete.
    c.call("PATCH", f"/conversations/{cid_ab}/state", 404, pinned=True)
    c.call("DELETE", f"/conversations/{cid_ab}", 404)
