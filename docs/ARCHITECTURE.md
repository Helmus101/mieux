# Mieux architecture (as built)

```
web/ (React PWA)  ──X-Session-Id, X-Country──►  backend/app (FastAPI)  ──►  mieux.db         user data
                                                      │                    off_local.db     Open Food Facts copy + taxonomy placements
                                                      │                    op_local.db      Open Prices
                                                      │                    alt_index.db     alternatives index
                                                      └──► live OFF API and paid web price search (fallbacks only)
```

No logins: the web app generates a session id and sends it on every request; that id is the user.

## Backend modules (`backend/app/`)

| Module | Responsibility |
|---|---|
| `main.py` | All HTTP routes (`/v1/...`), request flow for products and alternatives |
| `off.py` | The only code that reads Open Food Facts (local copy first, live API as fallback) |
| `products.py` | Normalises OFF records; missing nutrients stay `None` |
| `taxo1000.py`, `taxorules.py`, `data/taxo_rules.txt` | Places each product in the Mieux taxonomy (department > category > type). See [TAXONOMY.md](TAXONOMY.md) |
| `alt_gates.py`, `altindex.py`, `engine.py` | Alternatives: same-type gate, ranking on value and quality, variety in the top 10 |
| `typical_price.py` | Labelled price range of the product's type when it has no price anywhere (display only, no score) |
| `value.py`, `value_index.py`, `webprice.py` | Prices: own purchases, Open Prices, web search (marked approximate) |
| `chains.py`, `retail.py`, `market.py` | Supermarket chains per market, currency, sentences. "Where to buy" reads `data/stores_fr.csv.gz` (open branches with street addresses, from Overture Maps); OpenStreetMap only when that file is missing |
| `receipts.py` | Deterministic receipt parsing (kept, not shown in the app today) |

## How an alternatives request works

1. Load the scanned product and its stored taxonomy placement.
2. Candidates from `alt_index.db`: same type, sold at a supermarket chain, with a price.
3. Gate: only the same Mieux type (or a declared close sibling, `data/sibling_types.txt`), allergens and diet excluded.
4. Rank by value (price per 100 g against quality) and quality; keep a varied top 10.
5. If the product is already above 90 on both, show only same-type products at least 10% cheaper.

Decisions and audit results: [ALTERNATIVES_PLAN.md](ALTERNATIVES_PLAN.md).

## Rules enforced in code and tests

No hidden composite score; allergens are hard exclusions; unknown means unverified; alternatives of the same kind by
default; per-100 g comparisons only; no price claim without a source.
