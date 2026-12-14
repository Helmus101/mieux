"""People: the profile name and city a device saves, the optional newsletter, and the admin list of who uses Mieux."""
import hashlib
import hmac
import os
import re
import secrets
from datetime import timedelta
from typing import Any, Dict, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, Header, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from .. import db, supabase_sync
from ..deps import admin_ok, get_db, is_account, lang_of, limiter, user

router = APIRouter()


class MeIdentity(BaseModel):
    name: Optional[str] = None
    city: Optional[str] = None
    postcode: Optional[str] = None
    platform: Optional[str] = None  # web | ios | android | native


def _identity(row: Optional[db.User]) -> Dict[str, Any]:
    if row is None:
        return {"name": None, "city": None, "postcode": None, "platform": None, "first_seen": None, "last_seen": None}
    return {"name": row.name, "city": row.city, "postcode": row.postcode, "platform": row.platform,
            "first_seen": row.created_at.isoformat() if row.created_at else None,
            "last_seen": row.last_seen_at.isoformat() if row.last_seen_at else None}


@router.get("/v1/me/profile")
def get_identity(uid: str = Depends(user), s: Session = Depends(get_db)):
    """What is stored about this person: a first name and a city. No account, no e-mail, no password."""
    return _identity(s.get(db.User, uid))


@router.put("/v1/me/profile")
def put_identity(body: MeIdentity, uid: str = Depends(user), s: Session = Depends(get_db)):
    """Save the first name and city typed in the profile, so the owner can see who uses Mieux and the profile
    survives a cleared browser. Everything else (scans, receipts, prices) stays on the device."""
    if is_account(s, uid):
        return _identity(None)
    row = s.get(db.User, uid) or db.User(id=uid)
    row.name = (body.name or "").strip()[:80] or None
    row.city = (body.city or "").strip()[:80] or None
    row.postcode = (body.postcode or "").strip()[:12] or None
    row.platform = (body.platform or "").strip()[:16] or None
    row.last_seen_at = db.now()
    s.merge(row)
    s.commit()
    return _identity(row)


class NewsletterIn(BaseModel):
    email: str
    consent: bool = False


_EMAIL_RE = re.compile(r"^[^@\s]{1,64}@[^@\s]{1,255}\.[^@\s.]{2,}$")


@router.post("/v1/newsletter")
@limiter.limit("10/minute")
def newsletter_subscribe(request: Request, background: BackgroundTasks, body: NewsletterIn, s: Session = Depends(get_db), lang: str = Depends(lang_of)):
    """Optional news by email. Only stored with an explicit tick of the consent box; one row per address."""
    email = body.email.strip().lower()
    if not body.consent:
        raise HTTPException(422, "Consent is required")
    if len(email) > 320 or not _EMAIL_RE.match(email):
        raise HTTPException(422, "Invalid email")
    if not s.query(db.Subscriber).filter(db.Subscriber.email == email).first():
        s.add(db.Subscriber(email=email, lang=lang, country=request.headers.get("x-country", "FR")[:2].upper()))
        s.commit()
    background.add_task(supabase_sync.push_subscriber, email, lang, request.headers.get("x-country", "FR")[:2].upper())
    return {"ok": True}


def _unsub_token(email: str) -> str:
    """Proof that an unsubscribe comes from the address's owner: the token travels in the link of each email."""
    salt = os.getenv("USAGE_SALT") or os.getenv("JWT_SECRET_KEY")
    if not salt:
        raise RuntimeError("USAGE_SALT or JWT_SECRET_KEY environment variable must be set")
    return hmac.new(salt.encode(), f"unsub|{email}".encode(), hashlib.sha256).hexdigest()[:32]


@router.delete("/v1/newsletter")
@limiter.limit("10/minute")
def newsletter_unsubscribe(request: Request, background: BackgroundTasks, email: str, token: Optional[str] = None,
                           x_admin_key: Optional[str] = Header(None), s: Session = Depends(get_db)):
    """Needs the address's own token (from the email link) or the admin key: before, anyone could unsubscribe anyone."""
    if not admin_ok(x_admin_key) and not (token and secrets.compare_digest(token, _unsub_token(email.strip().lower()))):
        raise HTTPException(403, "Invalid unsubscribe link")
    s.query(db.Subscriber).filter(db.Subscriber.email == email.strip().lower()).delete()
    s.commit()
    background.add_task(supabase_sync.delete_subscriber, email.strip().lower())
    return {"ok": True}


@router.get("/v1/newsletter/subscribers")
@limiter.limit("10/minute")
def newsletter_list(request: Request, x_admin_key: Optional[str] = Header(None), s: Session = Depends(get_db)):
    """The list of addresses: closed (404) unless ADMIN_KEY is set and sent as X-Admin-Key."""
    if not admin_ok(x_admin_key):
        raise HTTPException(404, "Not found")
    rows = s.query(db.Subscriber).order_by(db.Subscriber.consent_at.desc()).all()
    return {"count": len(rows), "subscribers": [{"email": r.email, "lang": r.lang, "country": r.country, "at": r.consent_at.isoformat() if r.consent_at else None, "unsubscribe_token": _unsub_token(r.email)} for r in rows]}


class FeedbackIn(BaseModel):
    kind: str = "other"
    message: str
    barcode: Optional[str] = None
    path: Optional[str] = None
    version: Optional[str] = None


_KINDS = {"idea", "bug", "price", "other"}
_BARCODE = re.compile(r"^[0-9]{6,14}$")


@router.post("/v1/feedback")
@limiter.limit("5/minute")
def feedback_send(request: Request, body: FeedbackIn, s: Session = Depends(get_db), lang: str = Depends(lang_of)):
    """The in-app feedback form. Stores the text only (no session id, no address), so it cannot be traced back to a person."""
    msg = body.message.strip()
    if not 3 <= len(msg) <= 2000:
        raise HTTPException(422, "Message must be 3 to 2000 characters")
    s.add(db.Feedback(kind=body.kind if body.kind in _KINDS else "other", message=msg,
                      barcode=body.barcode if body.barcode and _BARCODE.match(body.barcode) else None,
                      path=(body.path or "")[:200] or None, version=(body.version or "")[:40] or None, lang=lang))
    s.commit()
    return {"ok": True}


@router.get("/v1/admin/feedback")
@limiter.limit("10/minute")
def feedback_list(request: Request, x_admin_key: Optional[str] = Header(None), s: Session = Depends(get_db)):
    """Feedback messages, newest first: closed (404) unless ADMIN_KEY is set and sent as X-Admin-Key."""
    if not admin_ok(x_admin_key):
        raise HTTPException(404, "Not found")
    rows = s.query(db.Feedback).order_by(db.Feedback.created_at.desc()).limit(500).all()
    return {"count": len(rows), "feedback": [{"kind": r.kind, "message": r.message, "barcode": r.barcode, "path": r.path, "version": r.version, "lang": r.lang,
                                              "at": r.created_at.isoformat() if r.created_at else None} for r in rows]}


@router.get("/v1/admin/aggregate-totals")
@limiter.limit("10/minute")
def aggregate_totals(request: Request, x_admin_key: Optional[str] = Header(None)):
    """Aggregate event counters, not unique people; requires the existing admin key."""
    if not admin_ok(x_admin_key):
        raise HTTPException(404, "Not found", headers={"Cache-Control": "no-store"})
    try:
        totals = supabase_sync.read_aggregate_totals()
    except Exception:  # Do not reveal credentials, upstream details or partial counts.
        raise HTTPException(503, "Aggregate totals unavailable", headers={"Cache-Control": "no-store"}) from None
    return JSONResponse({
        "onboarding_presses": totals["onboarding_total"],
        "scans": totals["scan_total"],
        "note": "Aggregate event counts, not unique users. Onboarding counts Get started presses.",
    }, headers={"Cache-Control": "no-store"})


@router.get("/v1/admin/scan-counts")
@limiter.limit("10/minute")
def scan_counts(request: Request, limit: int = 100, x_admin_key: Optional[str] = Header(None)):
    """Scans per person, most active first. `person` is a salted hash of the session id (see supabase_sync module
    docstring): it is stable across scans but cannot be turned back into a session id or device."""
    if not admin_ok(x_admin_key):
        raise HTTPException(404, "Not found", headers={"Cache-Control": "no-store"})
    try:
        rows = supabase_sync.read_scan_counts(limit)
    except Exception:
        raise HTTPException(503, "Scan counts unavailable", headers={"Cache-Control": "no-store"}) from None
    return JSONResponse({"people": rows, "note": "person is a salted hash of the session id, not the id itself."},
                         headers={"Cache-Control": "no-store"})


@router.get("/v1/people")
@limiter.limit("10/minute")
def people(request: Request, days: int = 30, limit: int = 100,
           x_admin_key: Optional[str] = Header(None), s: Session = Depends(get_db)):
    """Who is using Mieux: the names and cities people saved, newest activity first. Closed unless ADMIN_KEY is set
    and sent as X-Admin-Key, so this list is never public."""
    if not admin_ok(x_admin_key):
        raise HTTPException(404, "Not found")
    days, limit = max(1, min(365, days)), max(1, min(500, limit))
    since = db.now() - timedelta(days=days)
    rows = [r for r in s.query(db.User).order_by(db.User.created_at.desc()).limit(5000).all() if (r.last_seen_at or r.created_at) and (r.last_seen_at or r.created_at) >= since]
    rows.sort(key=lambda r: r.last_seen_at or r.created_at, reverse=True)
    rows = rows[:limit]
    scans = dict(s.query(db.Scan.user_id, func.count(db.Scan.id)).group_by(db.Scan.user_id).all())
    return {"total_users": s.query(func.count(db.User.id)).scalar() or 0,
            "with_name": s.query(func.count(db.User.id)).filter(db.User.name.isnot(None)).scalar() or 0,
            "window_days": days,
            "people": [{**_identity(r), "id": r.id, "scans": scans.get(r.id, 0)} for r in rows],
            "note": "Sans compte : un identifiant d'appareil, le prénom et la ville saisis dans le profil."}
