"""The Mieux taxonomy rule layer: every rule must resolve to a real node, and known products must land where a shopper expects."""
import pytest

from app import taxo1000, taxorules


def test_every_rule_resolves_and_nothing_matches_everything():
    L = taxorules.load()
    assert L["unresolved"] == []
    for tid, nre, tre, veto, i in L["rules"]:
        for r in (nre, tre):
            if r is not None:
                assert not r.search("zzzz qqqq"), f"rule {i + 1} ({L['nodes'][tid]['name_fr']}) matches anything"


@pytest.mark.parametrize("name,tags,expected", [
    ("Biscuits fourrés au chocolat", [], "Biscuits fourrés au chocolat"),
    ("Cassoulet au confit de canard", [], "Cassoulet en conserve"),
    ("Chocolat noir 70 %", [], "Chocolat noir 70 % cacao"),
    ("Coca-Cola Zero 1,5 L", [], "Cola sans sucre"),
    ("Jambon blanc découenné", [], "Jambon blanc découenné dégraissé"),
    ("Emmental râpé", [], "Emmental râpé"),
    ("Huile d'olive vierge extra", [], "Huile d’olive vierge extra"),
    ("Sirop de noisette", [], "Sirop non précisé"),        # a syrup is not a nut
    ("Alpro Cashew Drink", [], "Boisson végétale non précisée"),
    ("Terrine de sanglier au cognac", [], "Pâté et terrine de volaille ou gibier"),   # not a spirit
    ("Bière blonde 33 cl", [], "Bière blonde"),
    ("Saumon fumé", [], "Saumon fumé"),
])
def test_known_placements(name, tags, expected):
    m = taxorules.match(name, None, tags)
    got = taxorules.load()["nodes"][m["type"]]["name_fr"] if m and m["type"] else None
    if expected is None:
        assert got is None
    else:
        assert got == expected


def test_broad_placement_when_only_a_tag_is_known():
    r = taxo1000.classify("Zzz inconnu", None, None, ["en:meats"])
    assert r["level"] == 2 and r["type"] is None and r["category"].endswith("SAUCISSES_PREPAREES")


def test_unknown_product_is_unclassified_not_forced():
    r = taxo1000.classify("Qwerty Zxcv", None, None, [])
    assert r["level"] == 0 and r["type"] is None


def _golden():
    import json, os
    return json.load(open(os.path.join(os.path.dirname(__file__), "data", "taxonomy_golden.json"), encoding="utf-8"))


def test_golden_products_land_in_their_type():
    """Realistic product names (brands, plurals, sizes) across every department must land in the expected type."""
    L = taxorules.load()
    misses = []
    for name, expected in _golden():
        m = taxorules.match(name)
        got = L["nodes"][m["type"]]["name_fr"] if m and m["type"] else (L["nodes"][m["category"]]["name_fr"] + " (cat)" if m and m["category"] else None)
        if got != expected:
            misses.append(f"{name!r}: expected {expected!r}, got {got!r}")
    assert not misses, "\n".join(misses)


class _FakeOff:
    """Stands in for the OFF layer: placements by barcode, as off_taxo would return them."""
    def __init__(self, places): self._p = places
    def taxo_places(self, codes): return {c: self._p[c] for c in codes if c in self._p}


def _cand(bc): return {"barcode": bc, "id": bc}


def test_mieux_gate_prefers_the_exact_type_and_never_widens_to_the_whole_category(monkeypatch):
    from app import main
    cat = "C_20_BOISSONS_SODAS"
    cola = [f"c{i}" for i in range(12)]
    places = {b: {"type": "P1053", "category": cat, "department": "D_20_BOISSONS", "level": 3, "source": "name"} for b in cola}
    places["lim"] = {"type": "P0813", "category": cat, "department": "D_20_BOISSONS", "level": 3, "source": "name"}        # limonade: same category, other type
    places["choc"] = {"type": "P0663", "category": "C_15_CHOCOLATS_CONFISERIES_CHOCOLAT", "department": "D_15", "level": 3, "source": "name"}
    places["unk"] = {"type": None, "category": None, "department": None, "level": 0, "source": None}
    monkeypatch.setattr(main.app.state, "off", _FakeOff(places), raising=False)
    orig = {"name": "Coca-Cola Zero 1,5 L", "brand": "Coca-Cola", "categories": []}
    kept = [_cand(b) for b in cola + ["lim", "choc", "unk"]]
    got = main._mieux_gate(orig, kept)
    assert got is not None and {c["barcode"] for c in got} == set(cola)           # 12 cola: neighbours are not offered; chocolate and unclassified never
    got = main._mieux_gate(orig, [_cand(b) for b in cola[:5] + ["lim", "choc", "unk"]])
    assert {c["barcode"] for c in got} == set(cola[:5])                            # 5 of the exact type are a full list: no neighbour
    got = main._mieux_gate(orig, [_cand(b) for b in cola[:3] + ["lim", "choc", "unk"]])
    assert {c["barcode"] for c in got} == set(cola[:3])                            # thin type: never widened to the whole category


def test_mieux_gate_does_not_apply_to_an_unplaced_product(monkeypatch):
    from app import main
    monkeypatch.setattr(main.app.state, "off", _FakeOff({"a": {"type": "P1", "category": "C_x", "department": "D_x", "level": 3, "source": "name"}}), raising=False)
    assert main._mieux_gate({"name": "Qwerty Zxcv", "brand": "", "categories": []}, [_cand("a")]) is None


def test_throat_lozenge_brands_decide_when_the_name_is_vague_and_vitamin_brands_do_not():
    from app import taxo1000
    name = lambda n, b=None: ((taxo1000.classify(n, None, b, None).get("primary") or {}).get("name"))
    assert name("Bonbons aux plantes", "Ricola") == "Pastilles pour la gorge"              # the brand decides
    assert name("mountain herb Cough suppressant throat drops") == "Pastilles pour la gorge"   # English wording
    assert name("Pastilles gorge miel", "Ricola") == "Pastilles pour la gorge au miel"      # a name that already says more keeps it
    assert name("Bonbons aux plantes") == "Bonbons durs"                                    # no brand: an ordinary candy
    assert name("Juvamine Phyto - Radis Noir", "Juvamine") != "Pastilles pour la gorge"     # a supplement brand is not a lozenge


def test_salmon_dishes_are_not_smoked_or_fresh_salmon():
    # A rule veto also holds for the plain-word alias fallback (taxorules.vetoed), so these never sit next to a pack of smoked salmon.
    from app import taxo1000
    for name in ("2 Millefeuilles De Saumon Fumé", "Délice de saumon fumé - 120g", "Verrines nordique saumon fumé tzatziki",
                 "Bouchées de saumon fumé", "Terrine de saumon fumé"):
        t = taxo1000.classify(name, None, None, None).get("type")
        assert t not in ('P0208', 'P0233', 'P0983', 'P0984', 'P1084', 'P1812'), (name, t)   # the smoked and fresh salmon types


def test_offal_tags_never_take_a_named_boudin():
    """OFF files boudins under en:offals / en:tripe-dishes; the name decides, even after a count ("2 Boudins", "Mini-Boudins")."""
    from app import taxo1000
    tags = ["en:meats", "en:offals", "en:tripe-dishes", "fr:boudins", "en:black-pudding"]
    for name, want in [("2 Boudins blancs", "P0201"), ("Mini-Boudins Blancs aux Morilles", "P0201"),
                       ("2 Boudins noirs aux oignons", "P0200"), ("Tripes à la mode de Caen", "P1255")]:
        assert taxo1000.classify(name, None, None, tags)["type"] == want, name


def test_scanned_product_is_gated_on_its_stored_placement():
    from app import alt_gates
    class Off:
        def taxo_places(self, codes):
            P = {"o": ("P1065", "C_X"), "a": ("P1065", "C_X"), "b": ("P1309", "C_Y")}
            return {c: {"type": P[c][0], "category": P[c][1], "level": 3, "source": "tag"} for c in codes if c in P}
    orig = {"barcode": "o", "name": "le blanc nature 900g", "categories": ["Desserts lactés"]}
    pool = alt_gates.mieux_gate(Off(), orig, [{"barcode": "a", "name": "Fromage blanc"}, {"barcode": "b", "name": "Yab vanille"}])
    assert [c["barcode"] for c in pool] == ["a"]


def test_tags_that_confirm_the_name_keep_the_named_type():
    """An earlier, broader tag rule never overrides a name the tags themselves confirm (sweep of name-vs-tag disagreements)."""
    from app import taxo1000
    cases = [("Clear Honey", ["en:sweet-spreads", "en:sweeteners", "en:honeys"], "Miel non précisé"),
             ("Sabra Houmous Extra", ["en:dips", "en:hummus"], "Houmous"),
             ("President emmental coeur de meule 250g", ["en:cheeses", "en:hard-cheeses", "en:emmentaler"], "Emmental"),
             ("Grated Parmesan Cheese", ["en:cheeses", "en:italian-cheeses", "en:parmigiano-reggiano"], "Parmesan"),
             ("La Faisselle 6 pots", ["en:cheeses", "en:desserts", "en:dairy-desserts", "en:faiselles"], "Faisselle"),
             ("Flash Wondermint Gum", ["en:confectioneries", "en:chewing-gum"], "Chewing-gum sans sucre"),
             ("Crème de coco légère", ["en:dairy-substitutes", "en:coconut-milks-and-creams"], "Crème de coco")]
    for name, tags, want in cases:
        assert taxo1000.classify(name, None, None, tags)["primary"]["name"] == want, name


def test_canned_pulses_named_like_dried_ones_follow_their_tags():
    """"Haricots rouges" (Belle France, tagged canned red kidney beans) is the canned type, not the dried one."""
    from app import taxo1000
    tags = ["en:canned-legumes", "en:red-beans", "en:canned-common-beans", "en:canned-red-kidney-beans"]
    assert taxo1000.classify("Haricots rouges", None, "Belle France", tags)["primary"]["name"] == "Haricots rouges cuits en conserve"
    assert taxo1000.classify("Lentilles blondes", None, None, ["en:lentils", "en:dried-lentils"])["primary"]["name"] == "Lentilles blondes sèches"
