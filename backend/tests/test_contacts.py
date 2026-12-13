def test_directional_contacts(people):
    a, b, c, _ = people
    assert "phone_number" not in a.call("GET", f"/users/{b.id}")
    assert a.call("GET", "/users/search?q=Person")["items"][0]["id"] == b.id
    assert a.call("GET", "/users/search?q=5550000002")["items"][0]["id"] == b.id
    a.call("POST", "/contacts", 400, contact_user_id=a.id)
    a.call("POST", "/contacts", 201, contact_user_id=b.id)
    a.call("POST", "/contacts", 409, contact_user_id=b.id)
    assert a.call("GET", "/contacts?q=2")["items"][0]["user"]["id"] == b.id
    assert not b.call("GET", "/contacts")["items"]
    assert not a.call("GET", "/conversations")["items"]
    c.call("DELETE", f"/contacts/{b.id}", 404)
    a.call("DELETE", f"/contacts/{b.id}", 204)
    assert not a.call("GET", "/contacts")["items"]
