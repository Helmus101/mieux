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
    ("Blanc de dinde", ["en:prepared-meats", "en:poultry-hams", "en:cooked-turkey-breast-slices"], "Jambon de dinde"),
    ("Escalope de dinde", ["en:meats", "en:turkey-escalopes"], "Escalope de dinde"),
    ("Barres de céréales chocolat noir", ["en:cereal-bars"], "Barre de céréales chocolatée"),
    ("Barres de céréales aux fruits rouges", ["en:cereal-bars"], "Barre de céréales"),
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


@pytest.mark.parametrize("name,brand,tags,expected", [
    # frozen + prepared dish -> the frozen ready-meal category, whatever the dish name says (rice, sauce, deli meal)
    ("Butter chicken et riz pilaf", "Picard", ["en:meals", "en:butter-chicken", "en:frozen-meals-with-meat"], "Plat surgelé de viande ou volaille en sauce"),
    ("Poulet Tikka et riz basmati", "Picard", ["en:meals", "en:frozen-foods", "en:frozen-ready-made-meals"], "Plat surgelé de viande ou volaille en sauce"),
    ("Blanquette de veau et riz", "Thiriet", ["en:meals"], "Plat surgelé de viande ou volaille en sauce"),     # a frozen-only brand is the frozen signal
    ("Lasagne bolognaise", "Picard", ["en:frozen-foods", "en:meals", "en:frozen-lasagne"], "Lasagnes, pâtes, gratins et hachis surgelés"),
    ("Hachis parmentier surgelé", "Fleury Michon", ["en:frozen-foods"], "Lasagnes, pâtes, gratins et hachis surgelés"),
    ("Saumon et riz sauce citron", "Picard", ["en:frozen-foods", "en:fish-dishes", "en:meals"], "Plat surgelé de poisson ou fruits de mer"),
    ("Curry de légumes riz", "Picard", ["en:frozen-foods", "en:vegetarian-meals"], "Plat surgelé végétarien"),
    ("Bœuf aux oignons et nouilles chinoises aux légumes", "Cuisine Évasion, Picard", ["en:meals"], "Plat surgelé de viande ou volaille en sauce"),   # vegetables in a beef dish do not make it vegetarian
    # chilled twins stay chilled; frozen non-meals keep their own types
    ("Poulet tikka masala et riz", "Marie", ["en:meals", "en:chicken-dishes"], "Plat cuisiné de volaille"),
    ("Lasagnes bolognaise", "Garbit", ["en:meals", "en:prepared-lasagne"], "Lasagnes à la viande"),
    ("Pizza 4 fromages surgelée", "Buitoni", ["en:frozen-foods", "en:meals", "en:pizzas"], "Pizza surgelée fine ou épaisse"),
    ("Petits pois extra fins surgelés", "Picard", ["en:frozen-foods"], "Petits pois surgelés"),
    ("Bouchées de poulet tikka", "Picard", ["en:frozen-foods", "en:poultries"], "Bouchées, nems et beignets surgelés"),
    ("Nuggets de poulet", "Findus", ["en:frozen-foods", "en:meals"], "Nuggets de poulet surgelés"),
    ("Glace vanille", "Picard", ["en:frozen-foods", "en:ice-creams"], "Glace vanille"),
    ("Sauce à la Thaïlandaise Curry Coco", "Picard", ["en:meals"], None),                       # a frozen-only brand's sauce is a sauce
    ("Aiguillettes de poulet aux épices tandoori", "Picard", ["en:meals", "en:frozen-ready-made-meals"], None),   # pieces of meat, not a dish
    ("Parmentier de boeuf Charolais", "Picard", ["en:meals", "en:frozen-ready-made-meals"], "Lasagnes, pâtes, gratins et hachis surgelés"),   # a dish form beats the meat word
    ("Filet de Poulet", "Picard", ["en:meals", "en:frozen-ready-made-meals"], None),                    # a plain piece of meat is not a dish
    ("Filet de colin sauce citron et riz", "Picard", ["en:meals", "en:frozen-ready-made-meals"], "Plat surgelé de poisson ou fruits de mer"),
    ("6 Samosas au Poulet Tika", "Déli's World", ["en:meals", "en:frozen-ready-made-meals"], None),
    ("2 Galettes Jambon Fromage", "Tipiak", ["en:meals", "en:frozen-ready-made-meals"], None),
    ("Crousti Moelleuse Originale Bolognaise", "Marie", ["en:meals", "en:frozen-ready-made-meals"], None),   # stuffed snacks are not dishes
    ("Minut'pocket bolognaise", "Carrefour", ["en:meals", "en:frozen-ready-made-meals"], None),
    # real Open Food Facts records: the bare "frozen-foods" tag sits on canned and chilled products, so it proves nothing
    ("Cassoulet de Toulouse", "Raynal & Roquelaure", ["en:canned-foods", "en:frozen-foods", "en:meals", "en:meals-with-meat", "en:canned-meals", "en:cassoulets"], "Cassoulet en conserve"),
    ("Coleslaw", "DÉLI' SALADES", ["en:snacks", "en:appetizers", "en:frozen-foods", "en:meals", "en:coleslaw"], None),
])
def test_frozen_ready_meals_are_their_own_category(name, brand, tags, expected):
    r = taxo1000.classify(name, None, brand, tags)
    got = (r.get("primary") or {}).get("name")
    if expected is None:
        assert r.get("category") != "C_22_SURGELES_PLATS_CUISINES"
    else:
        assert got == expected


def test_frozen_meal_types_are_siblings_of_each_other_only():
    from app import alt_gates
    nodes = taxorules.load()["nodes"]
    ids = {n["name_fr"]: k for k, n in nodes.items() if n["level"] == 3 and n["parent_id"] == "C_22_SURGELES_PLATS_CUISINES"}
    assert len(ids) == 5
    sib = alt_gates.siblings_of([ids["Plat surgelé de viande ou volaille en sauce"]])
    assert set(ids.values()) - {ids["Plat surgelé de viande ou volaille en sauce"]} <= set(sib)
    assert all(nodes[x]["parent_id"] == "C_22_SURGELES_PLATS_CUISINES" for x in sib)   # never a chilled meal, rice or a sauce


def test_frozen_meal_searches_only_its_own_group():
    r = taxo1000.classify("Poulet Tikka et riz basmati", None, "Picard", ["en:meals", "en:frozen-ready-made-meals"])
    assert r["groups"] == ["SG_22_SURGELES_PLATS_CUISINES"]      # no rice, no chilled deli meal as a retrieval hint
    assert len(r["types"]) == 1


def test_dishes_named_after_a_cold_meat_are_not_that_meat():
    """Pilot check 2026-12-16: "Lardons fumés Chèvre" (a pizza) and "Paniers jambon émmental" (a pastry) were shown as
    alternatives to Herta lardons and ham. A dish, tart or sandwich named after its cold meat never lands in a charcuterie type."""
    from app import taxo1000
    charc = "C_02_VIANDES_VOLAILLES_CHARCUTERIE"
    for name, tags in [("Paniers jambon émmental", ["en:meals"]), ("Jambon emmental", ["en:sandwiches"]),
                       ("Tarte oignons lardons fumés", ["en:meals"]), ("Lardons fumés Chèvre", ["en:meals", "en:pizzas"]),
                       ("Fougasse aux lardons", ["en:appetizers"]), ("Endives au jambon", ["en:meals"]),
                       ("Galette jambon emmental", []), ("Feuilletés jambon & emmental", [])]:
        r = taxo1000.classify(name, None, None, tags) or {}
        assert r.get("category") != charc, (name, r.get("type"))
    for name, tags, typ in [("HERTA Lardons Fumés sel réduit 2x75g", ["en:prepared-meats"], "Lardons fumés"),
                            ("HERTA LE BON PARIS Jambon x4", ["en:hams"], "Jambon blanc"),
                            ("Pâté en croûte", ["en:pies"], "Pâté en croûte"),
                            ("Allumettes de jambon", ["en:hams"], "Dés et allumettes de jambon")]:
        r = taxo1000.classify(name, None, None, tags) or {}
        assert (r.get("primary") or {}).get("name") == typ, (name, r.get("primary"))
