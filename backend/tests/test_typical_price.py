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
