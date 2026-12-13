from datetime import timedelta

from app.db.session import SessionLocal
from app.models import OTPVerification, UserSession
from app.utils.time import now


def test_signup_profile_refresh_and_logout(client):
    phone = {"phone_number": "+1 (555) 000-0001"}
    start = client.post("/api/auth/register", json=phone)
    assert start.status_code == 201 and start.json()["mock"]
    verify = {"challenge_id": start.json()["challenge_id"], "otp": "123456"}
    login = client.post("/api/auth/verify-otp", json=verify)
    assert "httponly" in login.headers["set-cookie"].lower()
    assert not login.json()["user"]["profile_complete"]
    client.headers["authorization"] = "Bearer " + login.json()["access_token"]
    assert client.get("/api/contacts").status_code == 403
    assert client.get("/api/users/me").status_code == 403
    assert client.post("/api/auth/verify-otp", json=verify).status_code == 400
    assert client.post("/api/auth/register", json=phone).status_code == 409
    assert client.patch("/api/users/me", json={"display_name": " "}).status_code == 422
    result = client.patch(
        "/api/users/me",
        json={"display_name": " Jan ", "avatar_url": "green", "about": "Hi"},
    ).json()
    assert result["phone_number"] == "+15550000001" and result["display_name"] == "Jan"
    assert client.get("/api/auth/me").json() == result
    assert (
        client.post(
            "/api/auth/refresh", headers={"origin": "https://wrong.example"}
        ).status_code
        == 403
    )
    assert client.post("/api/auth/refresh").json()["user"] == result
    assert client.post("/api/auth/logout").status_code == 204
    assert client.get("/api/auth/me").status_code == 401
    assert client.post("/api/auth/refresh").status_code == 401
    challenge = client.post("/api/auth/login", json=phone).json()
    verify["challenge_id"] = challenge["challenge_id"]
    assert client.post("/api/auth/verify-otp", json=verify).json()["user"] == result
    with SessionLocal.begin() as db:
        db.query(UserSession).update({"expires_at": now() - timedelta(seconds=5)})
    assert client.post("/api/auth/refresh").status_code == 401


def test_challenge_limits(client):
    phone = {"phone_number": "+15550000001"}

    def issue():
        return client.post("/api/auth/register", json=phone)

    def check(cid, code="123456"):
        return client.post(
            "/api/auth/verify-otp", json={"challenge_id": cid, "otp": code}
        ).status_code

    first = issue().json()["challenge_id"]
    second = issue().json()["challenge_id"]
    assert check(first) == 400
    for _ in range(5):
        assert check(second, "000000") == 400
    assert check(second) == 429
    third = issue().json()["challenge_id"]
    with SessionLocal.begin() as db:
        db.get(OTPVerification, third).expires_at = now() - timedelta(minutes=1)
    assert check(third) == 400
    assert issue().status_code == 429
    assert (
        client.post("/api/auth/login", json={"phone_number": "invalid"}).status_code
        == 422
    )
