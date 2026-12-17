"""National brands are sold everywhere: a brand seen in 2+ mainstream chains gets the other mainstream chains too (source='national', shown as 'probable').
A brand seen in only one chain is left alone: that is usually the chain's own label (Bio Village, Chabrior...). Discounters (Lidl, Aldi) and
specialists are never added: they carry few national brands.   python -m scripts.spread_national_brands [--min-chains 2]"""
import argparse
import os
import sqlite3

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAINSTREAM = ("carrefour", "leclerc", "auchan", "intermarche", "monoprix", "superu", "franprix", "casino")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--min-chains", type=int, default=2)
    a = ap.parse_args()
    db = sqlite3.connect(os.path.join(HERE, "alt_index.db"))
    db.execute("delete from brand_chain where source='national'")
    have = {}
    for b, c in db.execute("select brand, chain_id from brand_chain"):
        have.setdefault(b, set()).add(c)
    n = brands = 0
    for b, cs in have.items():
        if len(cs & set(MAINSTREAM)) >= a.min_chains:
            add = [c for c in MAINSTREAM if c not in cs]
            for c in add:
                db.execute("insert into brand_chain (brand, chain_id, products, shops, newest, source, url) values (?,?,0,0,'','national',null)", (b, c))
            n += len(add)
            brands += bool(add)
    db.commit()
    print(f"{brands} brands spread to the other mainstream chains, {n} rows added")


if __name__ == "__main__":
    main()
