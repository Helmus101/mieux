from app import alt_gates


def _c(score):
    return {"barcode": str(score), "score": {"total": score}}


def test_no_quality_floor_and_unknown_scores_are_kept_for_the_ranking():
    pool = [_c(10), _c(49), {"barcode": "x", "score": {}}, {"barcode": "y"}]
    assert [c["barcode"] for c in alt_gates.quality_floor(pool)] == ["10", "49", "x", "y"]   # the ranking decides; unknown stays unknown


def test_great_already_needs_both_numbers_above_90(monkeypatch):
    monkeypatch.setattr(alt_gates.value_index, "value_index", lambda t, q, p: {"value_score": 59})
    assert alt_gates.is_great_already({"name": "Haricots rouges", "score": {"total": 91}}, 26.2) is False   # value 59: still show
    monkeypatch.setattr(alt_gates.value_index, "value_index", lambda t, q, p: {"value_score": 97})
    assert alt_gates.is_great_already({"name": "Haricots rouges", "score": {"total": 91}}, 26.2) is True    # both above 90: hide
    assert alt_gates.is_great_already({"name": "Haricots rouges", "score": {"total": 89}}, 26.2) is False   # quality 89: show
    assert alt_gates.is_great_already({"name": "Haricots rouges", "score": {}}, 26.2) is False              # unknown quality never counts as high
    assert alt_gates.is_great_already({"name": "Haricots rouges", "score": {"total": 95}}, None) is False   # no price: no Valeur, show


def test_mieux_gate_does_not_apply_without_an_index():
    class NoIndex:  # an Open Food Facts client that has no taxonomy index
        pass
    assert alt_gates.mieux_gate(NoIndex(), {"name": "Cola"}, [_c(60)]) is None


def test_unscored_same_type_products_follow_the_scored_ones_on_price():
    """Raw meat often has no nutrition data: the exact same type is still listed, after the scored rows, cheapest first, quality unknown."""
    from app import engine
    sub1, sub2 = {"level": 1, "reasons": []}, {"level": 2, "reasons": []}
    def p(bc, score, sub): return {"barcode": bc, "id": bc, "name": "Gigot d'agneau " + bc, "brand": "B" + bc, "score": {"total": score} if score is not None else {},
                                   "substitution": sub, "quantity": {"amount": 1000, "unit": "g"}, "nutriments": {"energyKcal100g": 180, "protein100g": 20, "fiber100g": 0}, "categories": [], "soldInFrance": True}
    orig = {"barcode": "o", "name": "Gigot d'agneau", "brand": "", "score": {}, "nutriments": {"energyKcal100g": 180, "protein100g": 20, "fiber100g": 0}, "categories": []}
    pool = [p("c1", 70, sub1), p("u2", None, sub1), p("u1", None, sub1), p("u3", None, sub2)]
    res = engine.rank_best_value(orig, pool, {"c1": 1500, "u1": 1200, "u2": 1800, "u3": 1000}, orig_price=1600)
    codes = [r["product"]["barcode"] for r in res["items"]]
    assert codes == ["c1", "u1", "u2"]                       # scored first, then unscored by price; a level-2 neighbour without a score is out
    u = res["items"][1]
    assert u["value_score"] is None and u["quality_score"] is None and u["quality_known"] is False and u["better_than_yours"] is None


def test_only_declared_siblings_fill_a_thin_type():
    """Beaufort with too few of its own: Comté (declared sibling) fills in; fromage frais (same category, not declared) never does."""
    sib = alt_gates.siblings_of(["P0309"])           # Beaufort
    assert "P0308" in sib and "P0310" in sib        # Comté, Gruyère
    assert not alt_gates.siblings_of(["P0754"])     # quiche lorraine: no declared sibling, so exact type only


def test_top_ten_is_a_useful_choice():
    """Twelve near-copies from one chain: the cheapest, the best quality, a store brand and other chains are promoted into the head."""
    from app import engine
    def r(i, brand, chains, price, q):
        return {"product": {"barcode": str(i), "brand": brand, "chains": chains}, "price_per_100_cents": price, "quality_score": q, "value_score": 90 - i}
    rows = [r(i, f"Marque{i}", ["leclerc"], 200 + i, 50) for i in range(10)]
    rows += [r(10, "Carrefour", ["carrefour"], 150, 50), r(11, "Bio X", ["monoprix"], 260, 80), r(12, "Marque12", ["auchan"], 230, 50)]
    head = engine.diversify_top(rows)[:10]
    codes = {x["product"]["barcode"] for x in head}
    assert "10" in codes                                 # cheapest per kg (and a store brand)
    assert "11" in codes                                 # best quality
    assert len({c for x in head for c in x["product"]["chains"]}) >= 3
    assert len(engine.diversify_top(rows)) == len(rows)  # nothing dropped


def test_already_great_still_lists_real_savings_only():
    rows = [{"price_per_100_cents": p} for p in (19.4, 21.8, 22.0, 30.0, None)]
    assert [r["price_per_100_cents"] for r in alt_gates.cheaper_only(rows, 24.3)] == [19.4, 21.8]   # 10 % below 24.3 is 21.87
    assert alt_gates.cheaper_only(rows, None) == []
