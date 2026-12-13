def test_health_reports_only_valid_git_revision(client, monkeypatch):
    for invalid in ("", "invalid-value"):
        monkeypatch.setenv("RAILWAY_GIT_COMMIT_SHA", invalid)
        assert client.get("/health").json() == {"status": "ok"}

    revision = "ab" * 20
    monkeypatch.setenv("RAILWAY_GIT_COMMIT_SHA", revision)
    assert client.get("/health").json() == {"status": "ok", "revision": revision}


def test_health_is_not_cached(client):
    assert client.get("/health").headers["cache-control"] == "no-store"
