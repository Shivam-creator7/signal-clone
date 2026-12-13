def test_groups(people):
    a, b, c, d = people
    a.call("POST", "/groups", 422, name="Test", member_ids=[])
    a.call("POST", "/groups", 409, name="Test", member_ids=[b.id, b.id])
    cid = a.call("POST", "/groups", 201, name="Study", member_ids=[b.id, c.id])["id"]
    path = f"/groups/{cid}"
    members = path + "/members"
    b.call("PATCH", path, 403, name="No")
    assert a.call("PATCH", path, name="Book club")["name"] == "Book club"
    assert c.call("GET", path)["name"] == "Book club"
    roles = {m["user"]["id"]: m["role"] for m in c.call("GET", members)["items"]}
    assert roles == {a.id: "ADMIN", b.id: "MEMBER", c.id: "MEMBER"}
    b.call("POST", members, 403, user_id=d.id)
    b.call("DELETE", members + "/" + c.id, 403)
    a.call("POST", members, 201, user_id=d.id)
    a.call("POST", members, 409, user_id=d.id)
    a.call("DELETE", members + "/" + c.id, 204)
    c.send(cid, code=404)
    c.call("GET", path, 404)
    history = f"/conversations/{cid}"
    c.call("GET", history + "/messages", 404)
    m = a.send(cid)
    assert m["receipt_counts"]["total"] == 2
    b.call("POST", history + "/read", 204, through_message_id=m["id"])
    assert a.call("GET", history)["last_message"]["status"] != "READ"
    a.call("POST", members, 201, user_id=c.id)
    assert c.call("GET", history)["unread_count"] == 0
    assert not c.call("GET", history + "/messages")["items"][0]["can_acknowledge"]
    c.call("POST", history + "/delivered", 404, message_ids=[m["id"]])


def test_leave_and_transfer(people):
    a, b, c, _ = people
    cid = a.call("POST", "/groups", 201, name="Study", member_ids=[b.id])["id"]
    group = "/groups/" + cid
    chat = "/conversations/" + cid
    b.send(cid, "earlier")
    a.call("DELETE", group + "/members/" + a.id, 204)
    assert b.call("GET", group + "/members")["items"][0]["role"] == "ADMIN"
    b.call("PATCH", group, name="Renamed")
    b.call("POST", group + "/members", 201, user_id=c.id)
    b.send(cid, "later")
    a.send(cid, code=404)
    a.call("GET", group, 404)
    old = a.call("GET", chat)
    assert old["left_at"] and old["member_count"] == 1 and old["title"] == "Study"
    assert old["last_message"] is None and old["unread_count"] == 0
    assert [m["content"] for m in a.call("GET", chat + "/messages")["items"]] == [
        "earlier"
    ]
    assert not a.call("GET", "/conversations/search/messages?q=later")["items"]
    assert a.call("GET", "/conversations/search/messages?q=earlier")["items"]
    c.call("DELETE", group + "/members/" + c.id, 204)
    assert c.call("GET", chat)["left_at"]
    b.call("POST", group + "/members", 201, user_id=c.id)
    assert not c.call("GET", chat).get("left_at")


def test_sole_admin_leaves_pending_invitations(people):
    a, b, c, _ = people
    cid = a.call(
        "POST", "/groups", 201, name="Class", member_ids=[b.id, c.id], invite=True
    )["id"]
    group = "/groups/" + cid
    a.call("DELETE", group + "/members/" + a.id, 204)
    b.call("POST", group + "/invitations/" + b.id + "?accept=true", 204)
    assert b.call("GET", group + "/members")["items"][0]["role"] == "ADMIN"
    old = a.call("GET", "/conversations/" + cid)
    assert old["member_count"] == 0 and old["invited"] == 2
