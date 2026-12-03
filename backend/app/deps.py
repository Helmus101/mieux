"""Dependencies shared by every route module: rate limiter, database session, language and the anonymous user.

They live here, not in main.py, so route modules (app/routes/*) can import them without importing main (a cycle)."""
import os
import re
from typing import Iterator, Optional

from fastapi import Depends, Header, HTTPException, Request
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from . import db


def client_ip(request: Request) -> str:
    """Rate limit per real client address. Fly sets Fly-Client-IP itself (a client cannot forge it); the first X-Forwarded-For hop
    is client-controlled, so it is only a last resort when neither Fly's header nor a socket address is available."""
    return request.headers.get("fly-client-ip") or get_remote_address(request) or (request.headers.get("x-forwarded-for") or "").split(",")[-1].strip() or "unknown"


# Every route has a ceiling per client address (the explicit @limiter.limit decorators are stricter); anonymous
# sessions are free to create, so without this the write routes were unbounded. Health checks are exempt.
limiter = Limiter(key_func=client_ip, default_limits=[os.getenv("DEFAULT_RATE_LIMIT", "300/minute")])


def lang_of(x_lang: Optional[str] = Header(None)) -> str:
    return "en" if (x_lang or "fr").lower().startswith("en") else "fr"


def get_db(request: Request) -> Iterator[Session]:
    s = request.app.state.sessions()
    try:
        yield s
    finally:
        s.close()


_SESSION_ID = re.compile(r"^[A-Za-z0-9_.:-]{8,128}$")   # bounded and plain: an id is a row key, never free text


def user(x_session_id: Optional[str] = Header(None), s: Session = Depends(get_db)) -> str:
    """Every request is anonymous: the device sends X-Session-Id and that is the user. No accounts, no tokens."""
    if not x_session_id or not _SESSION_ID.match(x_session_id):
        raise HTTPException(401, "X-Session-Id header required")
    uid = x_session_id
    if not s.get(db.User, uid):
        try:
            s.add(db.User(id=uid))
            s.commit()
        except IntegrityError:  # a parallel first request created it
            s.rollback()
    return uid


def is_account(s: Session, uid: str) -> bool:
    """A signed-in (Supabase) person: nothing about them is stored except a scan counter."""
    row = s.get(db.User, uid)
    return bool(row and row.supabase_id)


def admin_ok(x_admin_key: Optional[str]) -> bool:
    """True only when ADMIN_KEY is set and the request sent it as X-Admin-Key (compared in constant time)."""
    import secrets
    key = os.environ.get("ADMIN_KEY")
    return bool(key and x_admin_key and secrets.compare_digest(x_admin_key, key))
