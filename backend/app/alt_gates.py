"""The gates that decide which candidates may be offered as alternatives, kept apart from the web layer so each can be tested alone.

    retrieve -> market / supermarket / price -> substitution gate (taxonomy.py) -> mieux_gate -> quality_floor -> rank (engine.py)
    and, at the very end, is_great_already() decides whether a list is worth showing at all.

Every function here is pure: it gets what it needs as arguments (the Open Food Facts client, the scanned product, the candidates).
"""
import re
import unicodedata
from typing import Any, Dict, List, Optional

from . import taxo1000, taxonomy, value_index

MIN_ALT_QUALITY = 0       # no quality floor: only a missing score excludes a candidate (see quality_floor)
MIN_SAME_MIEUX_TYPE = 5   # with at least this many same-type candidates (enough for a full list), no other type is offered
MAX_SIBLING_LEVEL = 1     # below that, only close siblings fill in: taxonomy.substitution level 1 (same family: Beaufort / Comté)...
CUT_DEPTS = ("D_02_VIANDES_VOLAILLES", "D_03_POISSONS_FRUITS_MER")   # ...or level 2 for meat and fish, where cuts substitute (gigot / épaule)
NO_SIBLING_DEPTS = ("D_11_SAUCES_CONDIMENTS",)   # every sauce is its own thing: béchamel is no Worcestershire, whatever the family says
# A sibling in another form is not a substitute: grated cheese for a block, a powder for a liquid, slices for a whole piece.
_FORM_WORDS = re.compile(r"\b(rape|rapee|rapes|grated|shredded|en poudre|powder|tranche|tranches|tranchee|sliced|slices|en des|cubes|des de|emiette|miettes|flakes)\b")
GREAT_ALREADY = 90        # both the Valeur and the quality score above this: nothing is worth suggesting instead


def _plain(s: Optional[str]) -> str:
    return unicodedata.normalize("NFD", (s or "").lower()).encode("ascii", "ignore").decode()


def mieux_gate(off: Any, orig: Dict[str, Any], kept: List[Dict[str, Any]]) -> Optional[List[Dict[str, Any]]]:
    """The Mieux taxonomy gate. Only products placed at a specific type take part: a candidate must be in the scanned product's
    category, and in its exact type whenever enough of those exist. Returns None when the gate does not apply (the scanned
    product is not placed, or the index is missing): the older gates alone decide then.

    A placement made from the product's own name is trusted: a thin category then simply yields few or no alternatives rather than
    wrong ones. A placement made only from tags is a softer gate: it is used when it leaves at least 3 candidates."""
    fn = getattr(off, "taxo_places", None)
    if fn is None or not kept:
        return None
    o = taxo1000.classify(orig.get("name"), None, orig.get("brand"), orig.get("categories"))
    if o.get("level") not in (2, 3) or not o.get("category"):
        return None
    places = fn([c["barcode"] for c in kept])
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
        max_level = 2 if o.get("department") in CUT_DEPTS else (0 if o.get("department") in NO_SIBLING_DEPTS else MAX_SIBLING_LEVEL)
        o_form = set(_FORM_WORDS.findall(_plain(orig.get("name"))))

        def close(c: Dict[str, Any]) -> bool:
            if set(_FORM_WORDS.findall(_plain(c.get("name")))) != o_form:
                return False
            sub = taxonomy.substitution(orig, c)
            return bool(sub) and sub.get("level", 9) <= max_level
        ids = {c["barcode"] for c in exact}
        pool = exact + [{**c, "mieux_match": "sibling"} for c in in_cat if c["barcode"] not in ids and close(c)]
    if o.get("source") == "name" or len(pool) >= 3:
        return pool
    return None


def quality_floor(peers: List[Dict[str, Any]], orig_score: Optional[float] = None) -> List[Dict[str, Any]]:
    """No minimum quality score, and no exclusion for a missing one any more: a category can sit under any fixed number by nature
    (smoked salmon, saucisson are capped at 49 by salt), and raw meat and fish often have no nutrition data at all. The value ranking
    (engine.rank_best_value) lists an unscored product of the exact same type after the scored ones, on price only, with its
    quality left unknown - never treated as 0 and never as better than yours."""
    return list(peers)


def is_great_already(orig: Dict[str, Any], price100: Optional[float]) -> bool:
    """True when the scanned product is above GREAT_ALREADY on BOTH numbers its page shows: the price-quality Valeur (value_index)
    and the quality score. One high number alone still leaves a list worth showing; a missing one never counts as high."""
    q = (orig.get("score") or {}).get("total")
    if not price100 or not isinstance(q, (int, float)):
        return False
    vi = value_index.value_index(taxo1000.classify(orig.get("name"), None, orig.get("brand"), orig.get("categories")).get("type"), q, price100)
    return bool(vi) and min(vi["value_score"], q) > GREAT_ALREADY
