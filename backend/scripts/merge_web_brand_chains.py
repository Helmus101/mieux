"""Merge web-checked brand->chain results into alt_index.db (table brand_chain, source='web').
Input: JSON files {"brands":[{"brand","store_brand","chains":[{"chain","url"}]}]}. A chain is kept only with an evidence URL on that chain's own domain;
store brands and unsearched brands add nothing.   python -m scripts.merge_web_brand_chains out_*.json"""
import json
import os
import sqlite3
import sys
from urllib.parse import urlparse

from scripts.build_brand_chain_table import norm_brand

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOMAINS = {"carrefour": ("carrefour.fr",), "leclerc": ("leclercdrive.fr", "e.leclerc", "e-leclerc.com", "leclerc.com"), "auchan": ("auchan.fr",), "intermarche": ("intermarche.com",),
           "monoprix": ("monoprix.fr",), "superu": ("coursesu.com",), "franprix": ("franprix.fr",), "casino": ("casino.fr", "casinodrive.fr"), "lidl": ("lidl.fr",), "aldi": ("aldi.fr",)}


def main(paths) -> None:
    db = sqlite3.connect(os.path.join(HERE, "alt_index.db"))
    cols = [r[1] for r in db.execute("pragma table_info(brand_chain)")]
    for c in ("source", "url"):
        if c not in cols:
            db.execute(f"alter table brand_chain add column {c} text")
    db.execute("update brand_chain set source='open_prices' where source is null")
    n = skipped = 0
    for p in paths:
        for b in json.load(open(p)).get("brands", []):
            if b.get("store_brand"):
                continue
            for c in b.get("chains") or []:
                host = (urlparse(c.get("url") or "").hostname or "").lower()
                if c.get("chain") in DOMAINS and any(host == d or host.endswith("." + d) or host.endswith(d) for d in DOMAINS[c["chain"]]):
                    db.execute("insert into brand_chain (brand, chain_id, products, shops, newest, source, url) values (?,?,0,0,'',?,?) "
                               "on conflict(brand, chain_id) do update set source='open_prices+web', url=excluded.url", (norm_brand(b["brand"]), c["chain"], "web", c["url"]))
                    n += 1
                else:
                    skipped += 1
    db.commit()
    print(f"{n} web rows merged, {skipped} dropped (no evidence URL on the chain's domain)")


if __name__ == "__main__":
    main(sys.argv[1:])
