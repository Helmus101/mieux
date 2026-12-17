"""Which chains sell each of the top brands in France, from real Open Prices sightings (nothing inferred from names or guessed).

A brand counts as sold at a chain when at least MIN_PRODUCTS different products of that brand were seen in that chain's shops.
Writes the table `brand_chain` into alt_index.db (replacing it): brand (normalised), chain_id, products, shops, newest.
Run:  python -m scripts.build_brand_chain_table [--top 1000] [--min-products 1]
Why: the store filter used to need the exact product seen in the chain; a brand seen at Monoprix with many other products is almost
certainly sold there too. These matches are shown as 'probable', after the confirmed ones."""
import argparse
import json
import os
import re
import sqlite3
import unicodedata
from collections import defaultdict

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def norm_brand(b) -> str:
    b = unicodedata.normalize("NFD", (b or "").split(",")[0].lower())
    return re.sub(r"[^a-z0-9]+", " ", "".join(ch for ch in b if unicodedata.category(ch) != "Mn")).strip()


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--top", type=int, default=1000)
    ap.add_argument("--min-products", type=int, default=1)
    a = ap.parse_args()
    from app import chains as ch, retail
    off = sqlite3.connect(f"file:{os.path.join(HERE, 'off_local.db')}?mode=ro", uri=True)
    op = sqlite3.connect(f"file:{os.path.join(HERE, 'op_local.db')}?mode=ro", uri=True)
    # top brands by total scans across their products (a brand's own-label chain brands are left out: they are covered by own_brand_chain)
    tot = defaultdict(int)
    for brands, scans in off.execute("select json_extract(data,'$.brands'), scans from off_products where scans>0"):
        b = norm_brand(brands)
        if b and not ch.own_brand_chain(b):
            tot[b] += scans or 0
    top = {b for b, _ in sorted(tot.items(), key=lambda kv: -kv[1])[:a.top]}
    brand_of = {}
    seen = defaultdict(lambda: defaultdict(lambda: {"codes": set(), "shops": set(), "newest": ""}))
    for code, data in op.execute("select code, data from op_items"):
        if code not in brand_of:
            r = off.execute("select json_extract(data,'$.brands') from off_products where code=?", (code,)).fetchone()
            brand_of[code] = norm_brand(r[0]) if r else ""
        b = brand_of[code]
        if b not in top:
            continue
        try:
            o = json.loads(data)
        except ValueError:
            continue
        loc = o.get("location") or {}
        if (loc.get("osm_address_country_code") or "FR") != "FR":
            continue
        chain = ch.canon_match((loc.get("osm_brand") or "") + " " + (loc.get("osm_name") or ""))
        cid = retail.ID_OF.get(chain) if chain else None
        if not cid:
            continue
        e = seen[b][cid]
        e["codes"].add(code)
        e["shops"].add(loc.get("osm_id") or loc.get("id"))
        e["newest"] = max(e["newest"], o.get("date") or "")
    out = os.path.join(HERE, "alt_index.db")
    db = sqlite3.connect(out)
    db.execute("drop table if exists brand_chain")
    db.execute("create table brand_chain (brand text, chain_id text, products integer, shops integer, newest text, primary key (brand, chain_id))")
    n = 0
    for b, per in seen.items():
        for cid, e in per.items():
            if len(e["codes"]) >= a.min_products:
                db.execute("insert into brand_chain values (?,?,?,?,?)", (b, cid, len(e["codes"]), len(e["shops"]), e["newest"]))
                n += 1
    db.commit()
    print(f"{len(top)} top brands, {len({b for b, p in seen.items() if any(len(e['codes']) >= a.min_products for e in p.values())})} with a chain, {n} brand-chain rows")


if __name__ == "__main__":
    main()
