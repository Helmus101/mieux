"""Load a brand x chain availability sheet (xlsx; sheet "Matrice": one row per brand, one column per chain, Yes/No/Unknown) into alt_index.db.

The whole sheet is kept as data, replaced on every run (source file: app/data/brand_matrix.xlsx):
  brand_availability (brand, chain_id, status)   every cell: Yes / Promo (not permanent range: arrivals and weekly promotions, mostly Lidl and Aldi) / No / Unknown
  brand_info (brand, name, category, brand_type, owner, yes_n, confidence, comment)
  chain_info (chain_id, name, ...)               the "Enseignes" profiles
  top_sales (rank, product, brand, chain_id, status)   the 50 best-selling products of 2025 (NielsenIQ) against the chains
and only the Yes cells also go to brand_chain (source='matrix', never overwriting an Open Prices or web-checked row), which is what the alternatives read.
"Promo", "No" and "Unknown" never add a chain (a promotion is not a range) and never remove a chain that real evidence put in brand_chain. The sheet is an inference from each chain's assortment
structure, not a scrape of its catalogue.
    python -m scripts.merge_brand_matrix app/data/brand_matrix.xlsx [--dry-run] [--db alt_index.db]"""
import os
import re
import sqlite3
import sys
import zipfile
import xml.etree.ElementTree as ET

from scripts.build_brand_chain_table import norm_brand

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHAINS = {"Carrefour": "carrefour", "E.Leclerc": "leclerc", "Intermarché": "intermarche", "Auchan": "auchan", "Lidl": "lidl", "Monoprix": "monoprix", "Super U": "superu",
          "Aldi": "aldi", "Franprix": "franprix", "Casino": "casino", "Picard": "picard", "Biocoop": "biocoop", "Naturalia": "naturalia", "La Vie Claire": "lavieclaire",
          "Grand Frais": "grandfrais", "Cora": "cora", "Match": "match"}
NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"


def read_sheet(path: str, sheet: str):
    """Rows of one sheet as {column letter: text}; standard library only (an xlsx is a zip of XML)."""
    z = zipfile.ZipFile(path)
    strings = []
    if "xl/sharedStrings.xml" in z.namelist():
        strings = ["".join(t.text or "" for t in si.iter(NS + "t")) for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall(NS + "si")]
    rels = {r.get("Id"): r.get("Target") for r in ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))}
    for sh in ET.fromstring(z.read("xl/workbook.xml")).find(NS + "sheets"):
        if sh.get("name") != sheet:
            continue
        target = rels[sh.get("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id")].lstrip("/")
        for row in ET.fromstring(z.read(target if target.startswith("xl/") else "xl/" + target)).iter(NS + "row"):
            d = {}
            for c in row.findall(NS + "c"):
                v = c.find(NS + "v")
                if c.get("t") == "s" and v is not None:
                    val = strings[int(v.text)]
                elif c.get("t") == "inlineStr":
                    val = "".join(x.text or "" for x in c.iter(NS + "t"))
                else:
                    val = v.text if v is not None else None
                d[re.match(r"[A-Z]+", c.get("r")).group(0)] = val
            yield d
        return
    raise SystemExit(f"no sheet named {sheet!r}")


def main(argv) -> None:
    dry = "--dry-run" in argv
    db_path = argv[argv.index("--db") + 1] if "--db" in argv else os.path.join(HERE, "alt_index.db")
    path = next(a for a in argv if a.endswith(".xlsx"))
    rows = list(read_sheet(path, "Matrice"))
    head = {col: name for col, name in rows[0].items()}
    brand_col = next(c for c, n in head.items() if n == "Marque")
    chain_cols = {c: CHAINS[n] for c, n in head.items() if n in CHAINS}
    missing = set(CHAINS) - {head[c] for c in chain_cols}
    if missing:
        raise SystemExit(f"columns not found: {sorted(missing)}")
    db = sqlite3.connect(db_path)
    ncol = {n: c for c, n in head.items()}
    if not dry:
        db.execute("delete from brand_chain where source='matrix'")   # rebuilt below from this sheet, so a cell that changed does not leave its old row
        db.execute("drop table if exists brand_availability")
        db.execute("create table brand_availability (brand text not null, chain_id text not null, status text not null, primary key (brand, chain_id)) without rowid")
        db.execute("drop table if exists brand_info")
        db.execute("create table brand_info (brand text primary key, name text, category text, brand_type text, owner text, yes_n integer, confidence text, comment text) without rowid")
        db.execute("drop table if exists chain_info")
        db.execute("create table chain_info (chain_id text primary key, name text, grp text, format text, network text, positioning text, status text, segment text, yes_n integer, promo_n integer, no_n integer, unknown_n integer) without rowid")
        db.execute("drop table if exists top_sales")
        db.execute("create table top_sales (rank integer not null, product text, brand text, chain_id text not null, status text not null, primary key (rank, chain_id)) without rowid")
    added = kept = cells = 0
    per = {}
    for r in rows[1:]:
        brand = norm_brand(r.get(brand_col) or "")
        if not brand:
            continue
        if not dry:
            g = lambda h: r.get(ncol[h])
            db.execute("insert or replace into brand_info values (?,?,?,?,?,?,?,?)", (brand, r.get(brand_col), g("Catégorie"), g("Type de marque"), g("Groupe propriétaire"),
                                                                                       int(g("Nb enseignes (Yes)") or 0), g("Confiance"), g("Commentaire")))
        for col, chain in chain_cols.items():
            status = (r.get(col) or "").strip().capitalize()
            if status not in ("Yes", "Promo", "No", "Unknown"):
                continue
            cells += 1
            if not dry:
                db.execute("insert or replace into brand_availability values (?,?,?)", (brand, chain, status))
            if status != "Yes":
                continue
            if db.execute("select 1 from brand_chain where brand=? and chain_id=?", (brand, chain)).fetchone():
                kept += 1   # already known from a real sighting, a web check or the national spread: left as it is
                continue
            added += 1
            per[chain] = per.get(chain, 0) + 1
            if not dry:
                db.execute("insert into brand_chain (brand, chain_id, products, shops, newest, source, url) values (?,?,0,0,'','matrix',null)", (brand, chain))
    # chain profiles, read by header name (the sheet gained a Promo column)
    ens = list(read_sheet(path, "Enseignes"))
    eh = {n: c for c, n in ens[0].items()}
    for r in ens[1:]:
        name = r.get(eh["Enseigne"])
        if name in CHAINS and not dry:
            g = lambda h: r.get(eh[h]) if h in eh else None
            db.execute("insert or replace into chain_info values (?,?,?,?,?,?,?,?,?,?,?,?)", (CHAINS[name], name, g("Groupe"), g("Format dominant"), g("Réseau"), g("Positionnement"), g("Statut 2026"),
                       g("Segment d'assortiment"), int(g("Yes") or 0), int(g("Promo") or 0), int(g("No") or 0), int(g("Unknown") or 0)))
    # best sellers x chains (absent from the older sheet)
    try:
        top = list(read_sheet(path, "Top 50 ventes"))
    except SystemExit:
        top = []
    if top:
        th = {n: c for c, n in top[0].items()}
        for r in top[1:]:
            for name, chain in CHAINS.items():
                st = (r.get(th.get(name)) or "").strip().capitalize()
                if st in ("Yes", "Promo", "No", "Unknown") and not dry:
                    db.execute("insert or replace into top_sales values (?,?,?,?,?)", (int(r.get(th["Rang"])), r.get(th["Produit (NielsenIQ 2025)"]), r.get(th["Marque"]), chain, st))
    if not dry:
        db.commit()
    print(f"{cells} cells; {'would add' if dry else 'added'} {added} brand_chain rows, {kept} Yes cells already present; per chain: {dict(sorted(per.items()))}")

if __name__ == "__main__":
    main(sys.argv[1:])
