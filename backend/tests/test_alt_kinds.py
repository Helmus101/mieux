"""Alternatives that shared a Mieux type but were plainly another kind of thing (audit of 2026-12-24)."""
from app import alt_gates


def p(*tags):
    return {"categories": ["en:" + t for t in tags]}


def test_different_kinds_are_refused():
    assert alt_gates.different_kind(p("breakfast-cereals", "chocolate-cereals"), p("cereals-and-their-products", "flours", "cereal-flours"))   # Chocapic, flour
    assert alt_gates.different_kind(p("beverages", "plant-based-milk-alternatives"), p("beverages", "fruit-based-beverages"))   # almond drink, Oasis
    assert alt_gates.different_kind(p("cakes", "madeleines"), p("baby-foods", "cereals-for-babies"))
    assert alt_gates.different_kind(p("viennoiseries", "brioches"), p("flours"))
    assert alt_gates.different_kind(p("chocolates"), p("cocoa-and-chocolate-powders"))
    assert alt_gates.different_kind(p("instant-coffees"), p("instant-coffees", "powdered-cappucino"))


def test_same_kind_or_unknown_is_kept():
    assert not alt_gates.different_kind(p("breakfast-cereals"), p("mueslis"))
    assert not alt_gates.different_kind(p("breakfast-cereals"), p("cereals-and-their-products"))   # says too little to refuse
    assert not alt_gates.different_kind(p("breakfast-cereals"), {"categories": []})
    assert not alt_gates.different_kind(p("baby-foods", "compotes"), p("baby-foods", "compotes"))


def test_misread_price_is_found():
    pool = {str(i): 70.0 + i for i in range(10)}
    assert alt_gates.misread_prices({**pool, "bad": 5.3}) == {"bad"}
    assert alt_gates.misread_prices({**pool, "cheap": 25.0, "none": None}) == set()
    assert alt_gates.misread_prices({"a": 70.0, "b": 5.0}) == set()   # too few to judge


class Placed:
    """Stored placements only: what the server reads before it loads any product."""
    def __init__(self, places):
        self.places = places

    def taxo_places(self, codes):
        return {c: self.places[c] for c in codes if c in self.places}


def _at(type_, level=3, category="C1"):
    return {"type": type_, "category": category, "department": "D", "level": level, "source": "tag"}


def test_only_reachable_codes_are_loaded():
    off = Placed({"me": _at("P1"), "same": _at("P1"), "other": _at("P2"), "vague": _at(None, 2)})
    assert alt_gates.reachable_codes(off, {"barcode": "me"}, ["same", "other", "vague", "unplaced"]) == ["same"]


def test_every_code_is_kept_when_the_product_has_no_type():
    off = Placed({"me": _at(None, 2), "other": _at("P2")})
    assert alt_gates.reachable_codes(off, {"barcode": "me"}, ["other"]) == ["other"]
    assert alt_gates.reachable_codes(object(), {"barcode": "me"}, ["other"]) == ["other"]


def test_a_rush_is_told_to_ask_again(monkeypatch):
    import threading

    from fastapi.testclient import TestClient

    from app import main
    full = threading.BoundedSemaphore(1)
    full.acquire()
    monkeypatch.setattr(main, "_ALT_SLOTS", full)
    monkeypatch.setattr(main, "ALT_WAIT_S", 0.01)
    r = TestClient(main.app).post("/v1/products/3017620422003/alternatives", json={"priorities": ["overall"]}, headers={"X-Session-Id": "anon-rush-0001"})
    assert r.status_code == 503 and r.headers["retry-after"] == "3"
