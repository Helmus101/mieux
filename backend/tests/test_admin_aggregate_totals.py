"""The admin totals endpoint is read-only, private, and fails closed."""
import json
import urllib.error

import pytest
from fastapi.testclient import TestClient

from app import main, supabase_sync


@pytest.fixture(autouse=True)
def setup(monkeypatch):
    monkeypatch.setattr(main.limiter, "enabled", False)
    monkeypatch.setenv("ADMIN_KEY", "local-admin-test")
    monkeypatch.setenv("SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setenv("SUPABASE_SECRET_KEY", "sb_secret_test")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test")


class FakeResponse:
    def __init__(self, rows):
        self.body = json.dumps(rows).encode()

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def read(self, limit):
        return self.body[:limit]


def test_only_admin_can_read_and_gets_aggregate_counts(monkeypatch):
    calls = []

    def fake_open(req, timeout):
        calls.append(req)
        assert timeout == 8
        if "/onboarding_total?" in req.full_url:
            return FakeResponse([{"id": 1, "total": 7}])
        assert "/scan_total?" in req.full_url
        return FakeResponse([{"id": 1, "total": 13}])

    monkeypatch.setattr(supabase_sync.urllib.request, "urlopen", fake_open)
    c = TestClient(main.app)
    path = "/v1/admin/aggregate-totals"
    for headers in ({}, {"X-Admin-Key": "incorrect"}, {"X-Session-Id": "ordinary-user-001"}):
        response = c.get(path, headers=headers)
        assert response.status_code == 404
        assert response.headers["cache-control"] == "no-store"
        assert calls == []
    response = c.get(path, headers={"X-Admin-Key": "local-admin-test"})
    assert response.status_code == 200
    assert response.json() == {
        "onboarding_presses": 7,
        "scans": 13,
        "note": "Aggregate event counts, not unique users. Onboarding counts Get started presses.",
    }
    assert response.headers["cache-control"] == "no-store"
    assert len(calls) == 2
    assert all(r.method == "GET" and r.data is None for r in calls)
    assert all(r.get_header("Apikey") == "sb_secret_test" for r in calls)
    assert all(r.get_header("Authorization") is None for r in calls)
    assert "sb_secret_test" not in response.text
    assert c.post(path, headers={"X-Admin-Key": "local-admin-test"}).status_code == 405


def test_no_admin_key_is_closed(monkeypatch):
    monkeypatch.delenv("ADMIN_KEY", raising=False)
    monkeypatch.setattr(supabase_sync, "read_aggregate_totals", lambda: pytest.fail("must not read"))
    assert TestClient(main.app).get("/v1/admin/aggregate-totals", headers={"X-Admin-Key": "local-admin-test"}).status_code == 404


def test_missing_secret_does_not_fall_back_to_publishable_key(monkeypatch):
    monkeypatch.delenv("SUPABASE_SECRET_KEY")
    monkeypatch.setattr(supabase_sync.urllib.request, "urlopen", lambda *a, **k: pytest.fail("must not call Supabase"))
    r = TestClient(main.app).get("/v1/admin/aggregate-totals", headers={"X-Admin-Key": "local-admin-test"})
    assert r.status_code == 503 and r.json() == {"detail": "Aggregate totals unavailable"}
    assert r.headers["cache-control"] == "no-store"


def test_legacy_scan_column_and_jwt_secret(monkeypatch):
    monkeypatch.setenv("SUPABASE_SECRET_KEY", "eyJ-test")
    calls = []
    def fake_open(req, timeout):
        calls.append(req)
        return FakeResponse([{"total": 0}] if "onboarding_total" in req.full_url else [{"scans": 3}])
    monkeypatch.setattr(supabase_sync.urllib.request, "urlopen", fake_open)
    assert supabase_sync.read_aggregate_totals() == {"onboarding_total": 0, "scan_total": 3}
    assert all(r.get_header("Authorization") == "Bearer eyJ-test" for r in calls)


@pytest.mark.parametrize("rows", [[], [{"total": None}], [{"total": -1}], [{"total": True}],
                                  [{"total": 1}, {"total": 2}], [{"scans": 1, "total": 2}],
                                  [{"other": 1}], {"total": 1}])
def test_invalid_upstream_data_never_becomes_a_zero_or_partial_result(monkeypatch, rows):
    def fake_open(req, timeout):
        return FakeResponse([{"total": 5}] if "onboarding_total" in req.full_url else rows)
    monkeypatch.setattr(supabase_sync.urllib.request, "urlopen", fake_open)
    r = TestClient(main.app).get("/v1/admin/aggregate-totals", headers={"X-Admin-Key": "local-admin-test"})
    assert r.status_code == 503 and r.json() == {"detail": "Aggregate totals unavailable"}
    assert "5" not in r.text


def test_upstream_failure_is_sanitized(monkeypatch):
    def fail(*args, **kwargs):
        raise OSError("sb_secret_test sensitive upstream detail")
    monkeypatch.setattr(supabase_sync.urllib.request, "urlopen", fail)
    r = TestClient(main.app).get("/v1/admin/aggregate-totals", headers={"X-Admin-Key": "local-admin-test"})
    assert r.status_code == 503 and "sb_secret_test" not in r.text


def test_automated_clients_are_not_counted(monkeypatch):
    """Scripts, crawlers and test browsers never move the onboarding total; a normal phone does."""
    calls = []
    monkeypatch.setattr(supabase_sync, "push_onboarding", lambda *a, **k: calls.append(1) or True)
    c = TestClient(main.app)
    for ua in ("curl/8.4", "Mozilla/5.0 HeadlessChrome/120", "python-requests/2.31", "Googlebot/2.1", ""):
        assert c.post("/v1/usage/onboarding", headers={"User-Agent": ua}).status_code == 200
    assert calls == []
    phone = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1"
    assert c.post("/v1/usage/onboarding", headers={"User-Agent": phone}).status_code == 200
    assert calls == [1]
