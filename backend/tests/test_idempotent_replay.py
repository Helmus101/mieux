"""A repeated POST gets the kept answer back, readable: the kept body is compressed and must say so (2026-12-24)."""
from fastapi.testclient import TestClient

from app import main


def test_replayed_answer_is_readable():
    @main.app.post("/v1/_replay_probe")
    def probe():
        return {"rows": ["x" * 50] * 100}

    route = main.app.router.routes.pop()
    main.app.router.routes.insert(0, route)      # before the catch-all route
    try:
        c = TestClient(main.app)
        h = {"Idempotency-Key": "probe", "X-Session-Id": "anon-replay-test-1", "Accept-Encoding": "gzip"}
        first, again = c.post("/v1/_replay_probe", headers=h), c.post("/v1/_replay_probe", headers=h)
        assert first.headers["content-encoding"] == "gzip"
        assert again.headers["idempotent-replay"] == "true"
        assert again.json() == first.json()
        plain = c.post("/v1/_replay_probe", headers={**h, "Accept-Encoding": "identity"})
        assert plain.json() == first.json()
    finally:
        main.app.router.routes.remove(route)
