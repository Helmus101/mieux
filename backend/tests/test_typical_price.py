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


def test_store_without_address_is_indexed_once(monkeypatch):
    from app import db, retail
    calls = []
    monkeypatch.setattr(retail, "_reverse_address", lambda lat, lon: calls.append((lat, lon)) or "12 Rue de Test 75015 Paris")
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    eng = create_engine("sqlite://")
    db.Base.metadata.create_all(eng)
    s = sessionmaker(bind=eng, expire_on_commit=False)()
    try:
        st = db.Store(chain_id="carrefour", store_name="Carrefour Express", latitude=48.8477, longitude=2.2866, source_id="t-addr-1")
        s.add(st); s.commit()
        rows = [{"store_id": st.id, "lat": st.latitude, "lon": st.longitude, "address": None}]
        retail._fill_addresses(s, rows)
        assert rows[0]["address"] == "12 Rue de Test 75015 Paris" and s.get(db.Store, st.id).address == "12 Rue de Test 75015 Paris"
        retail._fill_addresses(s, rows)           # already indexed: no second lookup
        assert len(calls) == 1
    finally:
        s.rollback(); s.close()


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
