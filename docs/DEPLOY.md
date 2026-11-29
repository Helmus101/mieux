# Deploying Mieux

| Part | Where | How it updates |
|---|---|---|
| Web app | Vercel, https://mieuxmanger.vercel.app (`vercel.json` at the root) | Every push to `main`. `/v1/*` is proxied to the API. |
| API | Fly app `mieux-api`, region Paris (`backend/fly.toml`, `backend/Dockerfile`) | Every push to `main`; or `fly deploy -a mieux-api` from `backend/`. |
| Data | Fly volume at `/data` (5 GB) | By hand, see below. Not in git. |

**A push to `main` restarts the API machine.** Never push while a long job runs on the server (index rebuild, data swap): it is killed.

## Before deploying

Tests must pass (see [README](../README.md#test)): backend pytest, web tsc + vitest + build, and `npm run test:a11y` for UI changes.

## Data on the server

| File | What | Rebuilt by |
|---|---|---|
| `off_local.db` | French Open Food Facts copy (1.1 M products) + taxonomy placements (`off_taxo`, `off_tax`) | `scripts.import_off_dump`, then `scripts.build_taxonomy_index` |
| `off_quick.db` | Compact index for category search | `scripts/build_quick_index.py` |
| `op_local.db` | Open Prices, French shops | `scripts.import_prices_dump` |
| `alt_index.db` | Alternatives index | `python -m scripts.build_alt_index` (run on the server, ~20 min) |
| `mieux.db` | User data (sessions, preferences, scans) | Never rebuilt. Daily volume snapshots, kept 5 days. |
| `webprice_cache.db` | Prices found by web search | Grows on its own |

The US copy (`off_local_us.db`) is not on the server while the US is out of scope; US requests use the live OFF API.

Heavy rebuilds (taxonomy placements) run on a Mac, then the tables are uploaded with `fly ssh sftp` and swapped in one
transaction. Run server jobs with `nohup` (an SSH drop kills a foreground job), and keep a copy of what you replace
(`*.prev-YYYYMMDD` on the server, or `~/code/mieux-server-backups/` on the Mac).

## Phones need HTTPS for the camera

Browsers only open the camera on `https://` or `localhost`. For a phone on a local network, use a tunnel:
`cloudflared tunnel --url http://localhost:8010`.
