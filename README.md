# Mieux

Scan a grocery barcode, see what is in it, and get better-value or better-quality alternatives of the same kind of
product, sold at the supermarkets you use. France first, web app (installable on iPhone and Android).

Live: web https://mieuxmanger.vercel.app · API https://mieux-api.fly.dev

## Layout

| Folder | What it is |
|---|---|
| `backend/` | FastAPI API: products, scoring, alternatives, prices, profile. SQLite locally and on the server. |
| `web/` | React + Vite + TypeScript app (the product). |
| `shared/` | TypeScript shared by the web app: API client, types, stores, translations (FR/EN). |
| `docs/` | How things work and why (start with [docs/README.md](docs/README.md)). |
| `scripts/` | Start the app, refresh the data. |
| `branding/`, `videos/` | Logo, store assets, launch video. |

Rules for anyone (human or agent) changing the code: [AGENTS.md](AGENTS.md). Product intent: [PRODUCT.md](PRODUCT.md). Visual design: [DESIGN.md](DESIGN.md).

## Run locally

```bash
# API (Python 3.11+)
cd backend
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
DATABASE_URL=sqlite:///./foodiq.db .venv/bin/alembic upgrade head
.venv/bin/uvicorn app.main:app --reload --port 8010        # http://localhost:8010/docs

# Web app
cd web && npm install && npm run dev                         # http://localhost:5173
```

The API needs the product data files (`backend/off_local.db`, `off_quick.db`, `op_local.db`, `alt_index.db`) to be fast;
without them it falls back to the live Open Food Facts API. How to build them: [AGENTS.md](AGENTS.md#data).

## Test

```bash
cd backend && DATABASE_URL=sqlite:///./foodiq_test.db .venv/bin/python -m pytest      # backend
cd web && npx tsc --noEmit && npx vitest run && npm run build                         # web
cd web && npx vite preview --host 127.0.0.1 --port 4173 & npm run test:a11y           # accessibility (UI changes)
```

## Deploy

A push to `main` deploys both: the web app to Vercel and the API to Fly (`backend/fly.toml`, Dockerfile). Data files live
on the Fly volume `/data` and are not in git. Details: [docs/DEPLOY.md](docs/DEPLOY.md).

Data: Open Food Facts and Open Prices contributors (ODbL); shop addresses from Overture Maps Places (CDLA Permissive 2.0).
