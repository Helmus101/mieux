from app.value import OpenPricesClient

LOC = {"id": 1, "osm_brand": "Carrefour", "osm_address_country_code": "FR", "osm_lat": "48.85", "osm_lon": "2.35"}


def _client(items):
    c = OpenPricesClient(local_path="/nonexistent.db")
    c._items = lambda code: items
    return c


def test_promo_price_is_not_the_product_price():
    items = [{"price": "1.00", "price_per": None, "date": "2026-12-01", "price_is_discounted": True, "location": LOC},
             {"price": "2.00", "price_per": None, "date": "2026-11-20", "price_is_discounted": False, "location": LOC}]
    rows = _client(items).chain_summary("1", (200.0, "g"))
    assert rows[0]["per100_cents"] == 100.0 and rows[0]["pack_cents"] == 200  # 2,00 EUR for 200 g, the promo ignored
    assert rows[0]["observations"] == 2                                       # the promo still counts as a sighting


def test_promo_uses_its_regular_price_when_given():
    items = [{"price": "1.00", "price_without_discount": "2.20", "price_per": None, "date": "2026-12-01", "price_is_discounted": True, "location": LOC}]
    rows = _client(items).chain_summary("1", (200.0, "g"))
    assert rows[0]["pack_cents"] == 220


def test_promo_only_product_has_no_price_but_is_listed():
    items = [{"price": "1.00", "price_per": None, "date": "2026-12-01", "price_is_discounted": True, "location": LOC}]
    rows = _client(items).chain_summary("1", (200.0, "g"))
    assert rows and rows[0]["chain"] and rows[0]["per100_cents"] is None and rows[0]["pack_cents"] is None
