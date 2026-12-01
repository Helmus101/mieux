from app import typical_price


class _Off:
    def __init__(self, by): self.by = by
    def taxo_codes(self, column, value, limit=6000): return self.by.get((column, value), [])


class _Alt:
    path = "t"
    def __init__(self, prices): self.prices = prices
    def per100_of(self, codes): return [self.prices[c] for c in codes if c in self.prices]


def setup_function():
    typical_price._CACHE.clear()


def test_type_range_is_the_middle_half():
    codes = [f"c{i}" for i in range(10)]
    off, alt = _Off({("type", "P1"): codes}), _Alt({c: 100 + i * 10 for i, c in enumerate(codes)})
    r = typical_price.typical({"type": "P1", "category": "C1", "level": 3}, off, alt, {"amount": 500, "unit": "g"})
    assert r["scope"] == "type" and r["n"] == 10
    assert r["low_per100_cents"] == 122.5 and r["high_per100_cents"] == 167.5      # 25th and 75th percentile, not min and max
    assert r["pack_cents"] == {"low": 612, "high": 838}


def test_too_few_priced_products_gives_nothing():
    off, alt = _Off({("type", "P1"): ["a", "b"]}), _Alt({"a": 100, "b": 200})
    assert typical_price.typical({"type": "P1", "category": "C1", "level": 3}, off, alt) is None


def test_thin_type_widens_to_category_with_a_higher_minimum():
    cat = [f"k{i}" for i in range(30)]
    off, alt = _Off({("type", "P1"): ["k0", "k1"], ("category", "C1"): cat}), _Alt({c: 50 + i for i, c in enumerate(cat)})
    r = typical_price.typical({"type": "P1", "category": "C1", "level": 3}, off, alt)
    assert r["scope"] == "category" and r["n"] == 30


def test_no_placement_no_estimate():
    assert typical_price.typical(None, _Off({}), _Alt({})) is None
    assert typical_price.typical({"type": None, "category": None, "level": 0}, _Off({}), _Alt({})) is None


def test_reverse_geocoded_addresses_are_not_shown():
    from app import retail
    assert retail._own_address("75 Rue Saint-Charles 75015 Paris") is None          # derived from an approximate pin: wrong house number
    assert retail._own_address("12 Rue Test, Paris") == "12 Rue Test, Paris"        # OpenStreetMap's own tags
    assert retail._own_address(None) is None


def test_found_price_never_expires_and_a_miss_does(monkeypatch, tmp_path):
    import json, time
    from app import webprice
    monkeypatch.setattr(webprice, "CACHE_PATH", str(tmp_path / "wp.db"))
    webprice._store("3000000000001", {"per100_cents": 100.0, "pack_cents": 500, "provider": "parallel"})
    webprice._store("3000000000002", None)
    db = webprice._db()
    db.execute("update webprice set at=?", (time.time() - 10 * 365 * 86400,)); db.commit()      # ten years old
    assert webprice._cached("3000000000001")[0] is True and webprice._cached("3000000000001")[1]["pack_cents"] == 500
    assert webprice._cached("3000000000002")[0] is False                                           # a miss older than 30 days is searched again
    db.execute("update webprice set at=?", (time.time() - 10 * 86400,)); db.commit()
    assert webprice._cached("3000000000002")[0] is True                                            # ten days old: still remembered, no new search


def test_pickup_and_drive_points_are_not_shops():
    from app import retail
    for name in ("Auchan Piéton Paris St-Charles", "Carrefour Drive Piéton", "Leclerc Drive", "Intermarché Retrait", "Auchan Click & Collect"):
        assert retail._NOT_A_SHOP.search(name), name
    for name in ("Carrefour City", "Auchan Supermarché Paris Dupleix", "Monoprix", "Lidl", "Franprix"):
        assert not retail._NOT_A_SHOP.search(name), name


def test_overture_branch_list_gives_exact_addresses(monkeypatch, tmp_path):
    import csv, gzip
    from app import retail
    p = tmp_path / "stores.csv.gz"
    with gzip.open(p, "wt", encoding="utf-8", newline="") as f:
        w = csv.writer(f); w.writerow(["chain_id", "name", "address", "lat", "lon", "confidence", "release"])
        w.writerow(["carrefour", "Carrefour City", "154 Rue St Charles, 75015 Paris", 48.84244, 2.281636, 0.8, "r"])
        w.writerow(["carrefour", "Carrefour Express", "151 Rue de la Convention, 75015 Paris", 48.83905, 2.29273, 0.98, "r"])
        w.writerow(["carrefour", "Carrefour Marseille", "1 Rue Test, 13001 Marseille", 43.2965, 5.3698, 0.9, "r"])
    monkeypatch.setattr(retail, "_OV_PATH", str(p)); monkeypatch.setattr(retail, "_OV", None)
    near = retail.nearest(None, "carrefour", 48.84745, 2.2905, 2, k=3, refresh=False, widen=False)
    assert [x["name"] for x in near] == ["Carrefour City", "Carrefour Express"]            # nearest first
    assert near[0]["address"] == "154 Rue St Charles, 75015 Paris"
    assert retail.nearest(None, "carrefour", 48.9, 2.5, 1, k=3, refresh=False, widen=False) == []   # nothing inside the radius
    assert retail.nearest(None, "carrefour", 48.9, 2.5, 1, k=3, refresh=False, widen=True)[0]["name"] == "Carrefour Express"   # widened: the nearest one further away


def test_overture_names_are_tidied_and_duplicates_dropped(monkeypatch, tmp_path):
    import csv, gzip
    from app import retail
    assert retail._tidy_name("carrefour", "City Paris Entrepreneurs 54") == "Carrefour City"
    assert retail._tidy_name("intermarche", "Express Paris") == "Intermarché Express"
    assert retail._tidy_name("monoprix", "MONOP PONDICHERY") == "Monop Pondichery"
    assert retail._tidy_name("lidl", "Lidl") == "Lidl"
    p = tmp_path / "s.csv.gz"
    with gzip.open(p, "wt", encoding="utf-8", newline="") as f:
        w = csv.writer(f); w.writerow(["chain_id", "name", "address", "lat", "lon", "confidence", "release"])
        w.writerow(["intermarche", "Express Paris", "81 83 Rue St Charles, 75015 Paris", 48.847293, 2.286379, 0.8, "r"])
        w.writerow(["intermarche", "Intermarche Express", "83 Rue Saint-Charles, 75015 Paris", 48.84735, 2.28641, 0.9, "r"])
    monkeypatch.setattr(retail, "_OV_PATH", str(p)); monkeypatch.setattr(retail, "_OV", None)
    assert len(retail.nearest(None, "intermarche", 48.8474, 2.2905, 2, k=5, refresh=False, widen=False)) == 1
