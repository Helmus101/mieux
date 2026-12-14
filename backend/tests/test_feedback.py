from fastapi.testclient import TestClient
from app.main import app

H = {"X-Session-Id": "feedback-session-1", "X-Country": "FR", "X-Lang": "fr"}


def test_feedback_is_validated_stored_without_session_and_admin_only(monkeypatch):
    monkeypatch.setenv("ADMIN_KEY", "k-test")
    c = TestClient(app)
    assert c.post("/v1/feedback", headers=H, json={"message": "  "}).status_code == 422
    assert c.post("/v1/feedback", headers=H, json={"message": "x" * 2001}).status_code == 422
    r = c.post("/v1/feedback", headers=H, json={"kind": "price", "message": "Le prix est faux chez Lidl", "barcode": "3017620422003", "path": "/app/product/3017620422003"})
    assert r.status_code == 200
    c.post("/v1/feedback", headers=H, json={"kind": "hack", "message": "bonne appli", "barcode": "<script>"})
    assert c.get("/v1/admin/feedback").status_code == 404
    rows = c.get("/v1/admin/feedback", headers={"X-Admin-Key": "k-test"}).json()["feedback"]
    mine = [x for x in rows if x["message"] in ("Le prix est faux chez Lidl", "bonne appli")]
    assert {x["kind"] for x in mine} == {"price", "other"}
    assert {x["barcode"] for x in mine} == {"3017620422003", None}
    assert "feedback-session-1" not in str(rows)
