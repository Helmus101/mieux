"""A labelled price RANGE for a product that has no price anywhere, from real priced products of the same kind.

Never a price for this product and never an input to the alternatives ranking: it only tells the person what this kind of
product usually costs (the median would score every product about average, so it gives no Value score). It uses the exact Mieux type first (sorbet among sorbets), and the whole category only
when the type has too few priced products; the range is the middle half of those prices (25th to 75th percentile), so a
few luxury or promotional outliers do not move it. Below the minimum count there is no estimate at all."""
import time
from typing import Any, Dict, List, Optional

MIN_TYPE = 8        # priced products of the exact type
MIN_CATEGORY = 25   # priced products of the category (a wider, rougher peer group)
_CACHE: Dict[Any, Any] = {}    # (market-free key) -> (time, sorted prices): the peer group of a type changes only when the index is rebuilt
TTL = 3600


def _quantile(v: List[float], q: float) -> float:
    i = (len(v) - 1) * q
    lo = int(i)
    hi = min(lo + 1, len(v) - 1)
    return v[lo] + (v[hi] - v[lo]) * (i - lo)


def typical(place: Optional[Dict[str, Any]], off, alt, quantity: Optional[Dict[str, Any]] = None, exclude: Optional[str] = None) -> Optional[Dict[str, Any]]:
    """{scope, n, low/median/high per 100 g (cents), per_kg_cents, pack_cents}, or None when the peer group is too small."""
    if not place:
        return None
    for scope, column, minimum in (("type", "type", MIN_TYPE), ("category", "category", MIN_CATEGORY)):
        value = place.get(column)
        if not value or (scope == "type" and place.get("level") != 3):
            continue
        key = (column, value, getattr(alt, "path", ""))
        hit = _CACHE.get(key)
        if hit and time.time() - hit[0] < TTL:
            vals = hit[1]
        else:
            vals = sorted(alt.per100_of(off.taxo_codes(column, value)))
            _CACHE[key] = (time.time(), vals)
        if len(vals) < minimum:
            continue
        low, med, high = _quantile(vals, .25), _quantile(vals, .5), _quantile(vals, .75)
        amount = (quantity or {}).get("amount")
        return {"scope": scope, "n": len(vals), "low_per100_cents": round(low, 1), "median_per100_cents": round(med, 1), "high_per100_cents": round(high, 1),
                "per_kg_cents": {"low": round(low * 10), "median": round(med * 10), "high": round(high * 10)},
                "pack_cents": None if not amount else {"low": round(low * amount / 100), "high": round(high * amount / 100)}}
    return None
