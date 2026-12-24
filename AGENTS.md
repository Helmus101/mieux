# AGENTS.md

Rules and working knowledge for anyone, human or AI, changing Mieux. Map of the code: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
How to run, test and deploy: [README.md](README.md), [docs/DEPLOY.md](docs/DEPLOY.md).

## Rules for every change

These override any skill's own instructions where they conflict.

1. Never modify working functionality without understanding its dependencies (callers, tests, stored data, the web client that uses `shared/`).
2. Never introduce a dependency without justifying it (what it replaces, its size and licence, why the platform or an existing package is not enough).
3. Never fabricate product, price or nutritional information. Missing stays null or "unknown"; examples shown to users must be real, dated data.
4. Never deploy without passing the relevant tests (backend pytest, web tsc + vitest + build, `npm run test:a11y` for UI changes).
5. Never mark a task complete without verifying its actual behaviour: run it, look at the result, and say what was not checked.
6. Never expose API keys or sensitive user data: no secrets in git, logs, URLs or third-party requests; session ids and purchases stay private.
7. Never make destructive database changes without a migration and a recovery strategy (backup or the timestamped index copies, and a tested way back).
8. Never sacrifice accessibility or mobile usability for visual appearance: 44 px targets, contrast, labels, reduced motion, no horizontal scroll at 390 px.
9. Always consider performance, security and maintainability when implementing features.
10. Always document important architectural decisions (in this file, `DESIGN.md` or `docs/`), with the reason, not only the result.

## Product principles (enforced in code and tests)

No hidden composite score · missing nutrients stay null, never zero · allergens are hard exclusions · unknown means
unverified, not safe · alternatives are the same kind of product by default · per-100 g comparisons only · no price claim
without a source · purchases are not consumption. A product with no price anywhere may show a labelled range of real
prices of its Mieux type (`typical_price.py`, middle half of at least 8 priced products); it is never a price for the product and
never ranks alternatives. It gets no Value score: the median is the typical price by construction, so a score
from it would only echo the quality score.

A promotion is not a product's price: an Open Prices observation marked `price_is_discounted` counts only through its
`price_without_discount` (kept by `import_prices_dump` from 2026-12-14), otherwise it is a sighting with no price; zero prices are
ignored (`OpenPricesClient._regular`). Before this, promos pulled 1,631 product averages down by a median 6 %. The web price search (`webprice.py`) asks for the regular price too: a promo-only result counts as not found (prices it cached before 2026-12-16 were not re-checked). Live `op_local.db` re-imported with regular prices on 2026-12-16 (backup `/data/op_local.db.bak_20261216`).

## Users and markets

No logins. The web app generates a session id and sends it as `X-Session-Id`; that id is the user. It also sends
`X-Country: FR|US` (profile setting, default FR), and each market has its own data: chains (`retail.py`, `chains.py`,
`retail.in_market()`), currency (`market.currency()`, `market.localize_money`) and Open Prices copy. `soldInFrance` on a
product means "sold in the request's market" (name kept for cached rows). UI language: `LANGS` in `shared/i18n/index.ts` is the one list; a first visit follows the browser's language, and the landing and Profile switches are built from it. To add a language, copy `en.ts`, translate it, register it there; `i18n-parity.test.ts` fails on any untranslated phrase. Code that fans out to a `ThreadPoolExecutor`
must use `_ctx_map` so worker threads keep the request's market. Category price estimates exist for France only.

Cora, Match and Grand Frais were removed from the app on 2026-12-21 (chain lists, receipt parser, price estimates, store links). Why: Cora and Match are being converted to Carrefour, and Grand Frais sells mostly unbranded fresh produce, so a scanned product rarely has an alternative there. A chain id the app no longer knows is ignored everywhere (`retail.in_market()` is false for it, saved selections drop it on load, stored listings skip it); the rows already in `brand_chain` / `retail_listings` were left in place, so bringing a chain back is a code change only.

G20 was added as a French chain on 2026-12-22 (no catalogue, no logo file: it shows a black "G20" badge until `web/public/logos/g20.png` exists). Its alternatives only appear once `build_alt_index` is rerun with G20 shop names in Open Prices. La Fourche, Greenweez, Onatera and Kazidomi are `retail.ONLINE_ONLY`: known for prices, but never a place to find a product, so `in_market()` is false for them. A store brand (`chains.own_brand_chain`, including the exact brands "U" and "Super U") is sold only at its own chain: `altindex.candidates` ignores other chains' evidence for it, and an Open Prices sighting counts for a brand's other chains only with at least 2 products and 15 % of the best chain's count (a Super U product showed up as sold at Carrefour from one or two stray sightings).

The US is out of scope for now: its Open Food Facts copy is not on the server (US requests use the live OFF API). To
relaunch it, build `off_local_us.db` / `off_quick_us.db` / `op_local_us.db` with the commands below plus
`OFF_COUNTRY=united-states` / `OP_COUNTRY=US` and the matching `OFF_LOCAL`, `OFF_QUICK`, `OP_LOCAL` paths.

## Data

All in `backend/`, none in git. Without them the API still works, slowly, on the live OFF API.

```bash
cd backend
.venv/bin/python -m scripts.import_off_dump ~/Downloads/en.openfoodfacts.org.products.csv   # off_local.db (monthly)
.venv/bin/python scripts/build_quick_index.py          # off_quick.db, ~20 s
.venv/bin/python scripts/build_type_index.py           # off_type: products by Mieux type (--min-scans 1 for a quick pass)
.venv/bin/python -m scripts.build_taxonomy_index       # off_taxo + off_tax placements, ~20 min
.venv/bin/python -m scripts.import_prices_dump         # op_local.db (Open Prices)
.venv/bin/python -m scripts.build_alt_index            # alt_index.db, ~6 min
```

Rebuild `build_taxonomy_index` and then `build_alt_index` after any change to the taxonomy rules. Shipping them to the
server: [docs/DEPLOY.md](docs/DEPLOY.md#data-on-the-server).

Backend environment: `DATABASE_URL`, `ALLOWED_ORIGINS` (CORS), `OFF_USER_AGENT`, `USAGE_SALT`. Migrations:
`alembic revision -m "..."` then `alembic upgrade head`.

## Taxonomy and classifier (departments > categories > types)

`backend/app/mieux_taxonomy.json` is generated from `app/data/taxonomy_base.json` + `app/data/taxonomy_ext.txt` by
`python -m scripts.build_taxonomy` (also writes `docs/TAXONOMY.md`). Add departments (`D|`), categories (`C|`) or types
(`T|`) in the ext file, never in the JSON.

`taxo1000.classify(name, generic_name, brand, categories)` places a product with `app/taxorules.py` + `app/data/taxo_rules.txt`
(`TARGET<TAB>NAME_REGEX<TAB>TAG_REGEX[<TAB>NAME_VETO]`, text lowercase and accent-free; `pâté` becomes `patee` so it never
mixes with `pâte`). Rules run specific to general; `python -m scripts.order_taxo_rules` keeps catch-alls ("non précisé",
broad `C:`/`D:`) last. The result is the deepest justified level: 3 type, 2 category, 1 department, 0 unclassified (never forced).

How name and tags decide (each from a real misplacement):
- The earliest rule named in the product name wins; a leading count or "mini" ("2 Boudins") still counts as the start.
- Tags decide when the name only mentions an ingredient; catch-all tags never beat a specific name.
- When the product's own tags confirm the name's type, an earlier, broader tag rule cannot override it (Sabra Houmous
  tagged `hummus` is not guacamole via `dips`). Not for catch-all, fresh or dry types: there the tags tell the processed
  form apart (smoked, breaded, canned).
- For pulses, a name that matches a dried type follows tags that say canned or cooked ("Haricots rouges" tagged canned).
- A rule's veto word that is part of the type's own name does not veto it.
- Ingredient, dish, chocolate, alcohol and sauce guards stop a flavour word from claiming the product.

Tools: `scripts.eval_taxonomy` (coverage, name-vs-tag agreement), `scripts.review_taxonomy D_16` (examples per type),
`scripts.audit_types` (suspicious placements), `scripts.make_taxonomy_sheet` / `scripts.score_taxonomy_sheet`
(hand-labelled accuracy). Tests: `tests/test_taxonomy_rules.py` and `tests/data/taxonomy_golden.json`. Add a golden case
for every misplacement you fix.

### Ham is split by form (2026-12-14)

Sliced cooked ham (`Jambon blanc` P0178) used to hold diced ham, ham matchsticks, dry-cured ham and chicken slices, so Herta's sliced ham got
"allumettes" and "dés" as cheaper alternatives. Diced ham and matchsticks now have their own type (`Dés et allumettes de jambon`, P1823), the
dry-ham rule also reads the `dried-hams` / `cured-hams` tags, and `poultry-hams` go to `Jambon de poulet`. New types are appended at the END of
`taxonomy_ext.txt`: ids are given in file order, so a type inserted in the middle renumbers every later type and breaks every stored placement.
Shipped as 1,159 placement rows with `apply_taxo_rows.py` (alt_index untouched: candidates' types are read from `off_taxo`).

### Dishes named after a cold meat are not that meat (2026-12-16)

Charcuterie is exempt from the general dish guard (saucisson brioché and pâté en croûte are charcuterie), so "Lardons fumés Chèvre" (a pizza),
"Paniers jambon emmental" (a pastry) and "Jambon emmental" (a sandwich) were offered as alternatives to Herta lardons and ham. `taxorules.charc_dish()`
now refuses a charcuterie type to a name with a dish word (tarte, galette, fougasse, préfou, croque, endives, purée…) or a sandwich/pizza/quiche/salad
tag; "pour" keeps the ingredient. Names starting with paniers, fougasse or préfou count as dishes. Shipped as 537 placement rows (backup
`off_taxo_bak_20261216102519`): a dish whose new type would have been cheese, biscuits or a vegetable is left unclassified instead (source
`dish_guard`), and charcuterie platters, Apéri'croq pâté en croûte and "Tartinés" rillettes were kept as they were.

## Alternatives

Criteria C1–C6, decisions and audit numbers: [docs/ALTERNATIVES_PLAN.md](docs/ALTERNATIVES_PLAN.md). The scanned
product is gated on its stored placement (`off_taxo`), the same input as every candidate's. A thin type is never widened
to its whole category: only declared close siblings (`app/data/sibling_types.txt`) fill in.

### Brand x chain sheet (2026-12-19)

`backend/app/data/brand_matrix.xlsx` (1,589 grocery brands x 17 chains; Yes / Promo / No / Unknown; plus the NielsenIQ 2025 top 50 sellers x chains) is loaded whole by
`python -m scripts.merge_brand_matrix app/data/brand_matrix.xlsx` into `alt_index.db`: `brand_availability` (every cell), `brand_info` (category, owner, type, confidence),
`chain_info` (chain profiles) and `top_sales`. Only its **Yes** cells also fill `brand_chain` (source `matrix`), which is what the alternatives read. **Promo** (not in the permanent
range, only arrivals and weekly promotions: Lidl and Aldi for nearly every national brand) is kept as data but never counts as "sold there": a promotion is not a range. The script
never overwrites an Open Prices or web-checked row, No / Unknown remove nothing, and each run rebuilds the `matrix` rows so a cell that changed leaves no old row. Why `matrix` is separate:
the sheet's own method note says it is inferred from each chain's assortment structure, not scraped from catalogues, so it is the weakest source. A new sheet replaces the tables; rerun
the script, then ship the tables as for `brand_chain` (backup `alt_index.db.prev-<date>`). Shipped 2026-12-19: 9,212 `matrix` rows (backups `alt_index.db.prev-20261219c` on the server).

### Same type is not always the same thing (2026-12-24)

An audit of 48 much-scanned products found types holding two kinds of thing: flour offered for Chocapic, Oasis for almond milk, baby food for madeleines, muesli for chocolate. `alt_gates.different_kind()` now refuses a candidate when both products' own OFF tags say what they are and share no kind; a product without a telling tag is never refused. `alt_gates.misread_prices()` drops a price more than 8x away from the median of the comparable products (at least 8 prices): 3 kg of biscuits at 0.53 EUR/kg. Both run at request time, on purpose: no placement rebuild and no data shipped. Add a tag to `_KINDS` and a case to `tests/test_alt_kinds.py` for the next one.

A second audit (160 products, same day) widened this. Some kinds are *strict* (`_STRICT`: flour, dough, syrup, burger buns, olive oil, rice pudding): they outweigh a shared tag, because a brioche mix is tagged both `flours` and `brioches`. Cooked and dry pulses are kept apart (their weights, so their prices per kilo, do not compare). Products with no tags are left out once 5 tagged ones remain. A product the taxonomy could not place at a type (level 2) must share one of its two most specific tags with a candidate (`same_specific_tag`): "ready meal" alone offered fish fingers for falafels. Fewer, right alternatives are preferred to a full list. Known gaps: a product stored at a wrong type still gets a poor or empty list (an almond drink placed in white sugar); that needs a taxonomy rule and shipped rows.

The idempotency cache must keep the `Content-Encoding` of the answer it replays: without it a second alternatives request within 10 s reached the phone as unreadable gzip.

## In-store opening (2026-12-24)

`web/public/sw.js` gives the network 250 ms on opening, then serves the saved app; a new version is saved only once all its scripts are on the device, so it shows at the next opening. The alternatives answer is slimmed (`slim()` in `web/src/alternatives.ts`) before it is cached: the full one is over the cache limit. A field the list or the scan card starts reading must be kept there.

### Shopping list and remembered swaps (2026-12-24)

What people struggle with in the aisle is remembering, with one hand on the cart. `historyStore` keeps, on the device only, `saved` (the list; `insteadOf`, `done`) and `swaps` (scanned product -> chosen product, `fiq_h_swaps`, 300 at most). A swap outlives the list and shows on the scan card at once, without a network ("Votre choix"). It is shown only while the diet and allergies are those it was chosen under (`needsOf`): allergens are hard exclusions.

## Capacity (2026-12-24)

One shared-CPU Fly machine serves everyone; the alternatives answer is the expensive request. Prepared candidates are kept in memory for everyone (`_CAND_CACHE`, `CANDIDATE_CACHE` = 20,000 products, emptied hourly so shipped rows appear), the answer is sent without FastAPI's second conversion, and gzip runs at level 5. `alt_gates.reachable_codes()` drops candidates of another type from the stored placements before any product is loaded (5x less work, same answers), and at most `ALT_SLOTS` (3) answers are computed at once: a rush used to starve the health check, and Fly then took the only machine offline (seen in a load test on 2026-12-24). The host throttles a shared CPU hard once its burst allowance is spent, so a load test on production must stop at the first slow answer. Limits count per network address, and a shop's Wi-Fi or a mobile operator puts many people behind one: 180/minute for alternatives and web price, 900/minute overall (`DEFAULT_RATE_LIMIT`). Paid price searches keep their own daily cap (`WEBPRICE_DAILY_CAP`).

Microsoft Clarity loads only after the person agrees (`ClarityAsk`: after 3 scans, never over the scanner).

## Receipts

`backend/app/receipts.py` parses receipts deterministically (no LLM for arithmetic; the user confirms every product
match) for Carrefour, Monoprix, Leclerc, Auchan, Lidl, Aldi, Intermarché, Franprix and Casino. The feature is not shown
in the web app today.


## Backend layout (routes split out of main.py)

`app/deps.py` holds what every route needs: `limiter`, `client_ip`, `get_db`, `user`, `lang_of`, `is_account`, `admin_ok`.
Route modules live in `app/routes/` as `APIRouter`s and import from `deps`, never from `main` (that would be an import cycle);
`main.py` includes them before the catch-all `/{path}` route. `app/routes/people.py` (profile, newsletter, admin people list)
is the first; move more groups the same way when their helpers can come along. Why: `main.py` had grown to ~2,700 lines.
Scaling knobs (env): `THREADPOOL_SIZE` (80), `DB_POOL_SIZE` (10), `DB_MAX_OVERFLOW` (20).

### Private aggregate counters (2026-12-10)

`GET /v1/admin/aggregate-totals` requires the existing `ADMIN_KEY` via `X-Admin-Key`; keep it and `SUPABASE_SECRET_KEY` only in server environment variables, alongside `SUPABASE_URL`. The server reads the singleton `onboarding_total` and `scan_total` rows using the secret (never the publishable key), without changing the database or its RLS. It returns onboarding button presses and scans as aggregate event counts, **not unique users**; counters are best-effort and may miss events. A missing secret, upstream failure, missing/ambiguous row or invalid count returns 503, not a misleading zero or partial result. The older `scan_total.scans` and newer `scan_total.total` schemas are supported separately; a row with both is rejected as ambiguous. Responses must not be cached. This separates private reads from the anonymous write-only counter functions; never ship the secret to the browser. Tests use a mock Supabase and do not verify the live database schema or policies.

### Frozen ready meals are their own category (D_22 > "Plats cuisinés surgelés")

`taxorules.frozen_meal()` runs before the ordinary rules: a product that is **frozen** (OFF tag containing `frozen`, "surgelé/congelé/frozen" in the name, or a
frozen-only brand: Picard, Thiriet, Toupargel) **and a prepared dish** (a meal tag, or a dish word such as lasagne, curry, blanquette) is placed in one of five
types: meat or poultry in sauce, pasta/lasagne/gratin/hachis, fish or seafood, vegetarian, other. Why: before, a Picard butter chicken landed in "basmati rice",
"Indian sauces" or the chilled deli category, so its alternatives were rice or sauces. Frozen alone is not enough (peas, pizza, nuggets, ice cream keep their own
types) and neither is "meal" alone (the chilled twin stays chilled). The five types are declared siblings of each other only (`sibling_types.txt`), so a thin type
fills from other frozen dishes, never from chilled meals. The alternatives gate and candidate retrieval read the **stored** placements (`off_taxo` / `off_tax` in `off_local.db`), not a live classification, so a
rule change only reaches alternatives after those tables are rebuilt (`build_taxonomy_index`, ~25 min, on a copy, then ship only the changed rows with a backup)
and `build_alt_index` is rerun. A frozen meal also takes no "alias" retrieval hints (rice, chilled deli meals). The bare OFF tag `frozen-foods` is not evidence:
it sits on canned cassoulet, canned tuna and coleslaw; only specific frozen tags, "surgelé" in the name, or a frozen-only brand count.

**Shipping a placement change to production without the full rebuild.** Rebuild on a COPY of `off_local.db` (never in place: `build_taxonomy_index` deletes and refills
the tables, and it takes ~96 min for 1.1 M products on a laptop), diff old against new, keep only the rows that matter, and put them in a small SQLite file with the
same `off_taxo` / `off_tax` tables. Upload it with `fly ssh sftp` and run `scripts/apply_taxo_rows.py` on the server (dry run first; `--apply` backs up the replaced rows
in `off_taxo_bak_<stamp>` and applies in one transaction). Then update only those codes' rows in `alt_index.db` (`alt_tax`) after copying the file to
`alt_index.db.prev-<date>`: a full `build_alt_index` next to the running API risks the 1 GB machine. Never delete the `-wal` file of a database copy that was written to
(it corrupts the copy). Done on 2026-12-06 for frozen meals: 3,267 placements, 536 of them in the alternatives index; backups `off_taxo_bak_20261206064313`,
`alt_index.db.prev-20261206`.
