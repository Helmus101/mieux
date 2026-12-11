import os

# Before any test file imports app.main: real env vars beat backend/.env, so no test can write to the developer's
# foodiq.db (some files import main without setting this, and the suite then wrote to it) or to the live Supabase.
os.environ["DATABASE_URL"] = "sqlite:///:memory:"
for _k in ("SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY"):
    os.environ[_k] = ""

collect_ignore = ["load_test.py"]


import pytest


@pytest.fixture(autouse=True)
def _no_live_web_search(monkeypatch):
    """Tests never call the live search API (importing main loads the real .env keys)."""
    for k in ("PARALLEL_API_KEY", "LANGSEARCH_API_KEY", "GEMINI_API_KEY", "BRAVE_API_KEY", "SERPER_API_KEY"):
        monkeypatch.delenv(k, raising=False)
    monkeypatch.setenv("WEBPRICE_PARALLEL", "1")   # tests of the provider order exercise Parallel when its key is set; production leaves it off
    # The daily search/AI-call budgets are plain module-level dicts, shared mutable state across the whole pytest
    # process: whichever test happens to run first "spends" them for every test after it, in whatever order the
    # runner picks. Reset both before every test so no test's pass/fail depends on execution order.
    from app import webprice
    webprice._day.update(d="", n=0)
    webprice._ai_day.update(d="", n=0)


@pytest.fixture(autouse=True)
def _no_overture_branch_list(monkeypatch):
    """The shipped France branch list must not change what the OpenStreetMap-based tests see: tests of the list install their own file."""
    from app import retail
    monkeypatch.setattr(retail, "_OV", {})


@pytest.fixture(autouse=True)
def _no_local_alt_index(monkeypatch):
    """A developer's locally built alt_index.db must not change what a test sees: tests that exercise it install their own."""
    from app import main
    monkeypatch.setattr(main.app.state, "alt", None, raising=False)
