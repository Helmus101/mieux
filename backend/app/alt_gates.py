"""The gates that decide which candidates may be offered as alternatives, kept apart from the web layer so each can be tested alone.

    retrieve -> market / supermarket / price -> substitution gate (taxonomy.py) -> mieux_gate -> quality_floor -> rank (engine.py)
    and, at the very end, is_great_already() decides whether a list is worth showing at all.

Every function here is pure: it gets what it needs as arguments (the Open Food Facts client, the scanned product, the candidates).
"""
import os
import re
import unicodedata
from functools import lru_cache
from typing import Any, Dict, List, Optional

from . import taxo1000, value_index

MIN_ALT_QUALITY = 0       # no quality floor: only a missing score excludes a candidate (see quality_floor)
MIN_SAME_MIEUX_TYPE = 5   # with at least this many same-type candidates (enough for a full list), no other type is offered
GREAT_CHEAPER_BY = 0.10   # an already-great product only lists equivalents at least 10 % cheaper per 100 g
SIBLINGS_FILE = os.path.join(os.path.dirname(__file__), "data", "sibling_types.txt")   # declared groups of interchangeable types
_FORM_WORDS = re.compile(r"\b(rape|rapee|rapes|grated|shredded|en poudre|powder|tranche|tranches|tranchee|sliced|slices|en des|cubes|des de|emiette|miettes|flakes)\b")
GREAT_ALREADY = 90        # both the Valeur and the quality score above this: nothing is worth suggesting instead


@lru_cache(maxsize=1)
def _sibling_groups() -> Dict[str, frozenset]:
    """type id -> the ids of its declared sibling types (app/data/sibling_types.txt, by name_fr; a name used twice maps to both)."""
    import json
    nodes = json.load(open(os.path.join(os.path.dirname(__file__), "mieux_taxonomy.json")))["nodes"]
    by_name: Dict[str, List[str]] = {}
    for n in nodes:
        if n.get("node_type") == "product_type":
            by_name.setdefault(n["name_fr"], []).append(n["id"])
    out: Dict[str, set] = {}
    for line in open(SIBLINGS_FILE, encoding="utf-8"):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        ids = {i for name in line.split("|") for i in by_name.get(name.strip(), [])}
        for i in ids:
            out.setdefault(i, set()).update(ids - {i})
    return {k: frozenset(v) for k, v in out.items()}


def siblings_of(types) -> frozenset:
    g = _sibling_groups()
    return frozenset(x for t in types for x in g.get(t, ()))


def _plain(s: Optional[str]) -> str:
    return unicodedata.normalize("NFD", (s or "").lower()).encode("ascii", "ignore").decode()


def mieux_gate(off: Any, orig: Dict[str, Any], kept: List[Dict[str, Any]]) -> Optional[List[Dict[str, Any]]]:
    """The Mieux taxonomy gate. Only products placed at a specific type take part: a candidate must be in the scanned product's
    category, and in its exact type whenever enough of those exist. Returns None when the gate does not apply (the scanned
    product is not placed, or the index is missing): the older gates alone decide then.

    A placement on a specific type, or one made from the product's own name, is final: a thin type then yields few or no alternatives
    rather than wrong ones. A category-only placement made from tags is a softer gate, used when it leaves at least 3 candidates."""
    fn = getattr(off, "taxo_places", None)
    if fn is None or not kept:
        return None
    places = fn([c["barcode"] for c in kept] + ([orig["barcode"]] if orig.get("barcode") else []))
    # The scanned product's stored placement (built from its raw OFF tags, the same input as every candidate's) comes first: a
    # re-classification from the API's formatted category names can differ ("2 Boudins blancs" read as offal, a plain fromage
    # blanc as a dairy dessert), and the pool must be cut with the same placement the candidates were cut with.
    o = taxo1000.classify(orig.get("name"), None, orig.get("brand"), orig.get("categories"))
    st = (places or {}).get(orig.get("barcode") or "")
    if st and st.get("level") in (2, 3) and st.get("category"):
        o = {**o, "type": st.get("type") if st.get("level") == 3 else None, "category": st["category"], "level": st["level"],
             "types": [t for t in (o.get("types") or []) if st.get("level") == 3 and t == st.get("type")]}
    if o.get("level") not in (2, 3) or not o.get("category"):
        return None
    if not places:
        return None
    in_cat = [c for c in kept if (places.get(c["barcode"]) or {}).get("level") == 3 and places[c["barcode"]]["category"] == o["category"]]
    own = {t for t in ([o.get("type")] + list(o.get("types") or [])) if t}   # "sliced smoked salmon" also counts plain "smoked salmon"
    exact = [c for c in in_cat if places[c["barcode"]]["type"] in own]
    exact = [{**c, "mieux_match": "exact"} for c in exact]   # the Mieux type is the authority: main.py grades these as level 1
    if len(exact) >= MIN_SAME_MIEUX_TYPE:
        pool = exact
    else:
        # A thin type is NOT widened to its whole category: the ranking would then put the cheapest neighbour first (fromage frais for
        # Beaufort, vinaigrette for ketchup, cow's milk for goat's milk). Only a close sibling - same use and form - fills in.
        sib = siblings_of(own)
        o_form = set(_FORM_WORDS.findall(_plain(orig.get("name"))))

        def close(c: Dict[str, Any]) -> bool:
            # Only a declared sibling type fills in, and never in another form (grated for a block, sliced for a piece).
            return places[c["barcode"]]["type"] in sib and set(_FORM_WORDS.findall(_plain(c.get("name")))) == o_form
        ids = {c["barcode"] for c in exact}
        pool = exact + [{**c, "mieux_match": "sibling"} for c in in_cat if c["barcode"] not in ids and close(c)]
    # A product placed on a specific type keeps its own pool, even a thin one: handing a thin type back to the older tag gates filled
    # the list with other kinds (sweet desserts for plain fromage blanc, margarine for avocado oil, tripe for boudin blanc).
    if o.get("source") == "name" or o.get("level") == 3 or len(pool) >= 3:
        return pool
    return None


def quality_floor(peers: List[Dict[str, Any]], orig_score: Optional[float] = None) -> List[Dict[str, Any]]:
    """No minimum quality score, and no exclusion for a missing one any more: a category can sit under any fixed number by nature
    (smoked salmon, saucisson are capped at 49 by salt), and raw meat and fish often have no nutrition data at all. The value ranking
    (engine.rank_best_value) lists an unscored product of the exact same type after the scored ones, on price only, with its
    quality left unknown - never treated as 0 and never as better than yours."""
    return list(peers)


def cheaper_only(alternatives: List[Dict[str, Any]], price100: Optional[float]) -> List[Dict[str, Any]]:
    """For an already-great product: the rows at least GREAT_CHEAPER_BY cheaper per 100 g. No price on either side, no row."""
    if not price100:
        return []
    cap = price100 * (1 - GREAT_CHEAPER_BY)
    return [a for a in alternatives if isinstance(a.get("price_per_100_cents"), (int, float)) and a["price_per_100_cents"] <= cap]


def is_great_already(orig: Dict[str, Any], price100: Optional[float]) -> bool:
    """True when the scanned product is above GREAT_ALREADY on BOTH numbers its page shows: the price-quality Valeur (value_index)
    and the quality score. One high number alone still leaves a list worth showing; a missing one never counts as high."""
    q = (orig.get("score") or {}).get("total")
    if not price100 or not isinstance(q, (int, float)):
        return False
    vi = value_index.value_index(taxo1000.classify(orig.get("name"), None, orig.get("brand"), orig.get("categories")).get("type"), q, price100)
    return bool(vi) and min(vi["value_score"], q) > GREAT_ALREADY
