"""Builds app/data/stores_fr.csv.gz: every open supermarket / grocery branch of the chains we know in France, with its street address,
from Overture Maps Places (open data, CDLA Permissive 2.0, free, no key). Permanently closed places and order-pickup points are left out.

    python3 -m venv /tmp/ov && /tmp/ov/bin/pip install duckdb      # build-time only: duckdb is NOT a dependency of the API
    /tmp/ov/bin/python scripts/build_stores_overture.py [release]   # ~10 min; the release comes from https://stac.overturemaps.org/catalog.json

Why not OpenStreetMap or Google Places: OSM pins are approximate and often carry no address (a guessed house number sent people to a shop
that was not there), and Google Places needs a billing account. Overture gives a real address and an open/closed status per place."""
import csv
import gzip
import json
import os
import re
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from app import chains as ch, retail   # noqa: E402

OUT = os.path.join(os.path.dirname(HERE), "app", "data", "stores_fr.csv.gz")
FRANCE = (-5.6, 41.2, 9.8, 51.2)        # xmin, ymin, xmax, ymax (mainland and Corsica)
STORE_TYPES = ("supermarket", "grocery_store", "convenience_store", "hypermarket", "warehouse_store", "department_store")


def latest_release() -> str:
    d = json.load(urllib.request.urlopen("https://stac.overturemaps.org/catalog.json", timeout=30))
    return d["latest"]


def fetch_tile(args):
    for attempt in range(4):
        try:
            return _fetch_tile(args)
        except Exception as e:      # a dropped connection: the tile is simply read again
            print('tile retry', attempt + 1, str(e)[:80], flush=True)
    raise RuntimeError('tile failed four times')


def _fetch_tile(args):
    """One rectangle of France (half-open on the place's bbox corner, so no place is read twice). Runs in its own process: the read is network-latency bound."""
    release, x0, y0, x1, y1 = args
    import duckdb
    con = duckdb.connect()
    con.execute("install httpfs; load httpfs; install spatial; load spatial; set s3_region='us-west-2'; set threads=6; set http_keep_alive=true; set http_retries=10; set http_retry_wait_ms=1500; set http_timeout=120;")
    return con.execute(f"""
        select names.primary, brand.names.primary, addresses[1].freeform, addresses[1].postcode, addresses[1].locality, operating_status, confidence,
               ST_Y(geometry), ST_X(geometry)
        from read_parquet('s3://overturemaps-us-west-2/release/{release}/theme=places/type=place/*', hive_partitioning=1)
        where bbox.xmin >= {x0} and bbox.xmin < {x1} and bbox.ymin >= {y0} and bbox.ymin < {y1}
          and (taxonomy.primary in {STORE_TYPES} or basic_category in ('convenience_store', 'food_and_beverage_store'))
          and coalesce(operating_status, 'open') = 'open'
          and coalesce(confidence, 0) >= 0.5
    """).fetchall()


def main(release: str) -> None:
    from concurrent.futures import ProcessPoolExecutor
    x0, y0, x1, y1 = FRANCE
    nx, ny = 4, 3
    tiles = [(release, x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny, x0 + (x1 - x0) * (i + 1) / nx + (1e-6 if i == nx - 1 else 0), y0 + (y1 - y0) * (j + 1) / ny + (1e-6 if j == ny - 1 else 0))
             for i in range(nx) for j in range(ny)]
    rows = []
    with ProcessPoolExecutor(max_workers=6) as ex:
        for part in ex.map(fetch_tile, tiles):
            rows += part
            print("tile done:", len(part), "places so far", len(rows), flush=True)
    print(len(rows), "candidate places")
    keep, seen = [], {}
    for name, brand, street, postcode, city, status, conf, lat, lon in rows:
        if not street or not postcode or not (str(postcode).isdigit() and len(str(postcode)) == 5):
            continue                                            # a shop without a street address is not worth sending anyone to
        label = " ".join(x for x in (name, brand) if x)
        cname = ch.canon_match(brand) or ch.canon_match(name)
        chain_id = retail.ID_OF.get(cname or "")
        if not chain_id or retail._NOT_A_SHOP.search(label):
            continue
        city = (city or "").title()
        address = f"{street.strip()}, {postcode} {city}".strip()
        key = (chain_id, round(lat, 3), round(lon, 3), re.sub(r"\W+", "", street.lower())[:12])
        if key in seen and seen[key][5] >= (conf or 0):
            continue
        seen[key] = (chain_id, name or cname, address, round(lat, 6), round(lon, 6), conf or 0)
    keep = sorted(seen.values())
    with gzip.open(OUT, "wt", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["chain_id", "name", "address", "lat", "lon", "confidence", "release"])
        for r in keep:
            w.writerow([*r[:5], round(r[5], 2), release])
    by = {}
    for r in keep:
        by[r[0]] = by.get(r[0], 0) + 1
    print(len(keep), "branches written to", OUT, "|", dict(sorted(by.items(), key=lambda x: -x[1])))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else latest_release())
