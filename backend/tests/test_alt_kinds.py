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
