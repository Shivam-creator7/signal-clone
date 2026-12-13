from app.utils.ids import new_id


def test_reply_visibility_and_retry(people):
    a, b, c, _ = people
    cid = a.direct(b)
    original = b.send(cid, "Original")
    path = f"/conversations/{cid}/messages"
    payload = {
        "content": "Reply",
        "client_message_id": new_id(),
        "reply_to_id": original["id"],
    }
    sent = a.call("POST", path, 201, **payload)
    assert sent["reply"]["content"] == "Original"
    assert a.call("POST", path, 200, **payload)["id"] == sent["id"]
    payload["reply_to_id"] = None
    a.call("POST", path, 409, **payload)
    other = a.direct(c)
    a.call(
        "POST",
        f"/conversations/{other}/messages",
        404,
        content="Wrong chat",
        client_message_id=new_id(),
        reply_to_id=original["id"],
    )
    a.call("DELETE", "/conversations/" + cid, 204)
    b.send(cid, "New activity")
    a.call(
        "POST",
        path,
        404,
        content="Hidden",
        client_message_id=new_id(),
        reply_to_id=original["id"],
    )
