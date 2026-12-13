import pytest
from fastapi import WebSocketDisconnect

from app.websocket.manager import manager


def event(ws, name):
    frame = ws.receive_json()
    assert frame["event"] == name and frame["sent_at"].endswith("Z")
    return frame["data"]


def test_invitation_notifications_without_group_access(people):
    admin, guest, *_ = people
    with guest.socket() as ws:
        event(ws, "ready")
        group = admin.call(
            "POST", "/groups", 201, name="Invites", member_ids=[guest.id], invite=True
        )
        assert event(ws, "invitations.updated") == {}
        cid = group["id"]
        guest.call("GET", "/groups/" + cid, 404)
        admin.call("POST", f"/groups/{cid}/invitations/{guest.id}?accept=false", 204)
        assert event(ws, "invitations.updated") == {}


def test_live_and_revocation(people):
    a, b, c, _ = people
    cid = a.direct(b)
    with pytest.raises(WebSocketDisconnect), a.socket("https://wrong.example"):
        pass
    with pytest.raises(WebSocketDisconnect), a.client.websocket_connect("/ws"):
        pass
    with a.socket() as sender:
        event(sender, "ready")
        with b.socket() as receiver:
            event(receiver, "ready")
            assert event(sender, "presence.update")["online"]
            with b.socket() as tab:
                event(tab, "ready")
            sender.send_text("bad")
            event(sender, "error")
            for action in ["start", "stop"]:
                sender.send_json(
                    {"event": "typing." + action, "data": {"conversation_id": cid}}
                )
                assert event(receiver, "typing.update")["is_typing"] == (
                    action == "start"
                )
            m = a.send(cid)
            assert event(receiver, "message.new")["id"] == m["id"]
            event(sender, "message.new")
            receiver.send_json(
                {"event": "message.delivered", "data": {"message_id": m["id"]}}
            )
            assert event(sender, "message.status")["delivered_at"]
            event(receiver, "message.status")
            receiver.send_json(
                {
                    "event": "message.read",
                    "data": {"conversation_id": cid, "through_message_id": m["id"]},
                }
            )
            assert event(sender, "message.status")["read_at"]
            event(receiver, "message.status")
            b.call("POST", "/auth/logout", 204)
            with pytest.raises(WebSocketDisconnect):
                receiver.receive_json()
        assert not event(sender, "presence.update")["online"]
    assert not manager.connections
    with c.socket() as outsider:
        event(outsider, "ready")
        outsider.send_json({"event": "typing.start", "data": {"conversation_id": cid}})
        assert event(outsider, "error")["code"] == 404
