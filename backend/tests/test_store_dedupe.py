from app import retail


def test_same_address_keeps_the_better_placed_copy():
    rows = [(48.835608, 2.348789, "Picard", "angle, 25 boulevard Arago, Rue des Cordelières, 75013 Paris", 1.0),
            (48.85661, 2.35219, "Picard Arago", "25 boulevard Arago, 75013 Paris", 0.77)]   # the weaker copy sat on the centre of Paris
    assert retail._dedupe(rows) == [rows[0][:4]]


def test_different_streets_with_the_same_first_word_are_kept():
    rows = [(48.0, 2.0, "A", "5 avenue Jean Jaurès, 51120 Sézanne", 1.0), (48.1, 2.1, "B", "5 rue Jean Moulin, 51120 Sézanne", 0.8)]
    assert len(retail._dedupe(rows)) == 2


def test_an_address_without_number_is_never_dropped():
    rows = [(48.0, 2.0, "A", "Centre commercial, 75013 Paris", 1.0), (48.1, 2.1, "B", "Centre commercial, 75013 Paris", 0.5)]
    assert len(retail._dedupe(rows)) == 2


def test_a_store_brand_shows_its_chain_even_when_filtered_out():
    from app import chains
    assert retail.ID_OF.get(chains.own_brand_chain("Picard")) == "picard"
