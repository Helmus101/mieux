"""The alternatives database (alt_index.db, built by scripts/build_alt_index.py).

One row per product that may be recommended today: it has a brand, at least one supermarket chain and a real observed price.
Everything else in Open Food Facts / Open Prices stays in the scan-lookup databases (off_local.db, op_local.db). Because the
three requirements are guaranteed here, a request only has to pick the product's category, apply the shopper's filters and rank."""
import json
import os
import sqlite3
import threading
from typing import Any, Dict, List, Optional

_COLS = "code, brand, name, per100, pack_cents, amount, unit, price_date, price_stale, chains, scans"


def norm_brand(b) -> str:
    """The first brand, lower case, no accents or punctuation: the key of brand_chain."""
    import re
    import unicodedata
    b = unicodedata.normalize("NFD", (b or "").split(",")[0].lower())
    return re.sub(r"[^a-z0-9]+", " ", "".join(ch for ch in b if unicodedata.category(ch) != "Mn")).strip()


class AltIndex:
    def __init__(self, path: str):
        self.path = path
        self._conn: Optional[sqlite3.Connection] = None
        self._sig = None
        self._lock = threading.Lock()

    def _c(self) -> Optional[sqlite3.Connection]:
        try:
            st = os.stat(self.path)
        except OSError:
            return None
        sig = (st.st_mtime, st.st_size)
        with self._lock:
            if self._conn is None or sig != self._sig:
                try:
                    self._conn = sqlite3.connect(f"file:{self.path}?mode=ro", uri=True, check_same_thread=False)
                    self._sig = sig
                except sqlite3.Error:
                    self._conn = None
            return self._conn

    def available(self) -> bool:
        c = self._c()
        if c is None:
            return False
        with self._lock:
            try:
                return c.execute("select 1 from alt limit 1").fetchone() is not None
            except sqlite3.Error:
                return False

    def codes_by_scans(self, limit: int = 30000) -> List[str]:
        """The most-scanned product codes: the candidates real requests are most likely to meet, for cache warmup."""
        c = self._c()
        if c is None:
            return []
        with self._lock:
            try:
                return [r[0] for r in c.execute("select code from alt order by scans desc limit ?", (limit,)).fetchall()]
            except sqlite3.Error:
                return []

    def per100_of(self, codes: List[str]) -> List[float]:
        """Fresh price per 100 g/ml (cents) of these codes, for the products the index holds a current price for."""
        c = self._c()
        if c is None or not codes:
            return []
        out: List[float] = []
        with self._lock:
            try:
                for i in range(0, len(codes), 500):
                    chunk = codes[i:i + 500]
                    out += [r[0] for r in c.execute("select per100 from alt where price_stale=0 and per100>0 and code in (%s)" % ",".join("?" * len(chunk)), chunk).fetchall()]
            except sqlite3.Error:
                return []
        return out

    def _brand_chains(self, c) -> Dict[str, List[str]]:
        """brand (normalised) -> chains where several of its products were seen (table brand_chain, scripts/build_brand_chain_table.py). {} without the table."""
        sig = self._sig
        if getattr(self, "_bc_sig", None) != sig:
            try:
                with self._lock:
                    rows = c.execute("select brand, chain_id, products, source from brand_chain order by products desc").fetchall()
            except sqlite3.Error:
                rows = []
            top: Dict[str, int] = {}
            for b, cid, n, src in rows:
                top[b] = max(top.get(b, 0), n or 0)
            m: Dict[str, List[str]] = {}
            for b, cid, n, src in rows:
                # Open Prices sightings count when the chain has at least 2 of the brand's products and 15 % of the best chain's count (the same rule as brand_chains.json): one stray sighting adds nothing
                if src == "open_prices" and (n or 0) < max(2, 0.15 * top[b]):
                    continue
                m.setdefault(b, []).append(cid)
            self._bc, self._bc_sig = m, sig
        return self._bc

    def candidates(self, tags: List[str], type_id: Optional[str] = None, groups: Optional[List[str]] = None) -> List[Dict[str, Any]]:
        """Every eligible product in the scanned product's categories: its OFF category tags, its Mieux type and its 1000+ taxonomy groups.
        Retrieval is deliberately broad; taxonomy.substitution decides what is comparable afterwards."""
        c = self._c()
        if c is None:
            return []
        parts, args = [], []
        if tags:
            parts.append("select code from alt_cat where tag in (%s)" % ",".join("?" * len(tags)))
            args += tags
        if type_id:
            parts.append("select code from alt where type = ?")
            args.append(type_id)
        if groups:
            parts.append("select code from alt_tax where grp in (%s)" % ",".join("?" * len(groups)))
            args += groups
        if not parts:
            return []
        sql = f"select {_COLS} from alt where code in ({' union '.join(parts)})"
        with self._lock:
            try:
                rows = c.execute(sql, tuple(args)).fetchall()
            except sqlite3.Error:
                return []
        bc = self._brand_chains(c)
        out = []
        from . import chains as _ch, retail as _retail
        for code, brand, name, per100, pack, amount, unit, date, stale, chains, scans in rows:
            confirmed = json.loads(chains or "[]")
            likely = [x for x in bc.get(norm_brand(brand), []) if x not in confirmed]
            own = _ch.own_brand_chain(brand)
            if own and own in _retail.ID_OF:      # a store brand is sold only by its own chain (Super U's "U" is never at Carrefour, whatever a stray price sighting says)
                confirmed, likely = [_retail.ID_OF[own]], []
                chains = json.dumps(confirmed)
            out.append({"chains_likely": likely, "code": code, "brand": brand, "name": name, "per100_cents": per100, "pack_cents": pack,
                        "quantity": {"amount": amount, "unit": unit}, "price_date": date, "price_stale": bool(stale),
                        "chains": json.loads(chains or "[]"), "scans": scans or 0})
        return out
