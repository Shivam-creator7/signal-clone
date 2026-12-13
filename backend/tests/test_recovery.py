from app.db.session import SessionLocal, engine
from app.repositories.message_repository import create
from app.utils.ids import new_id


def test_offline_pages_and_restart(people):
    a, b, *_ = people
    cid = a.direct(b)
    with SessionLocal.begin() as db:
        for i in range(107):
            create(db, cid, a.id, str(i), new_id(), [b.id])
    engine.dispose()
    path = f"/conversations/{cid}/messages"
    b.call("GET", path + "?after=1&before=5", 422)
    first = b.call("GET", path + "?after=0&limit=100")
    second = b.call("GET", path + "?after=" + str(first["next_after"]))
    assert first["has_more"] and not second["has_more"]
    assert [int(m["content"]) for m in first["items"] + second["items"]] == list(
        range(107)
    )
    newest = b.call("GET", path)
    older = b.call("GET", path + "?before=" + str(newest["next_before"]))
    assert older["next_after"] + 1 == newest["next_before"]
