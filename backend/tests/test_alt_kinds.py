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


def test_more_kinds_from_the_160_product_audit():
    d = alt_gates.different_kind
    assert d(p("viennoiseries", "brioches"), p("flours", "viennoiseries", "brioches", "pastry-helpers"))   # Gâche, brioche mix
    assert d(p("pie-dough", "shortcrust-pastry"), p("pizzas-pies-and-quiches", "quiches"))
    assert d(p("pizzas"), p("flours", "wheat-flours"))
    assert d(p("chocolates", "filled-chocolates"), p("meals", "cereal-semolinas", "savory-semolina-dishes"))   # Milka, couscous
    assert d(p("sausages-with-lentils", "canned-meals", "meals-with-meat"), p("sauces"))
    assert d(p("mashed-potatoes"), p("sauces", "tomato-sauces", "tomato-purees"))
    assert d(p("vegetable-oils", "olive-oils"), p("vegetable-oils", "rapeseed-oils"))
    assert d(p("crisps", "corn-chips"), p("breads", "flatbreads"))
    assert d(p("prepared-salads", "pasta-salads"), p("fresh-vegetables", "leaf-salads"))
    assert d(p("sodas", "kombuchas"), p("syrups"))
    assert d(p("pulses", "lentils", "canned-legumes"), p("pulses", "lentils", "green-lentils"))   # cooked, dry
    assert d(p("cakes", "dairy-desserts", "rice-puddings"), p("breads", "crispbreads"))
    assert not d(p("yogurts", "skyrs"), p("fresh-cheeses"))   # skyr is filed under both
    assert not d(p("crackers"), p("crackers-appetizers"))


def test_a_vaguely_placed_product_needs_a_specific_tag_in_common():
    falafel = p("frozen-foods", "meals", "plant-based-meals", "meals-with-falafels")
    assert not alt_gates.same_specific_tag(falafel, p("frozen-foods", "meals", "fish-fingers"))
    assert alt_gates.same_specific_tag(falafel, p("meals", "plant-based-meals"))
    assert alt_gates.same_specific_tag({"categories": []}, p("meals"))


def test_same_kind_or_unknown_is_kept():
    assert not alt_gates.different_kind(p("breakfast-cereals"), p("mueslis"))
    assert not alt_gates.different_kind(p("breakfast-cereals"), p("cereals-and-their-products"))   # says too little to refuse
    assert not alt_gates.different_kind(p("breakfast-cereals"), {"categories": []})
    assert not alt_gates.different_kind(p("baby-foods", "compotes"), p("baby-foods", "compotes"))


def test_untagged_products_are_dropped_only_when_enough_others_remain():
    def pool(n):
        return [{"barcode": f"t{i}", "name": "Fromage ail", "categories": ["en:cheeses"]} for i in range(n)] + [{"barcode": "x", "name": "Mix tartare", "categories": []}]
    off = Placed({**{f"t{i}": _at("P1") for i in range(6)}, "x": _at("P1"), "me": _at("P1")})
    me = {"barcode": "me", "name": "Fromage", "categories": ["en:cheeses"]}
    assert "x" not in {c["barcode"] for c in alt_gates.mieux_gate(off, me, pool(6))}
    assert "x" in {c["barcode"] for c in alt_gates.mieux_gate(off, me, pool(3))}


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
