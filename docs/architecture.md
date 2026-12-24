# Architecture, what runs today

Status: current, after T29 and T43 (D108, D109, D112, D113). This page is only what exists; the planned parts
(database, CDN, bots, chatbot) are in `stack.md` and `launch-phases.md`. Detail lives in
`data-pipeline.md`, `api.md`, `frontend.md` and `pages.md`.

```
Cargo (live wiki, read only)
   |  mp-data export        raw snapshot, data/raw/cargo/
   v
   |  mp-data build         data/static/ + data/ids.json
   v
mp-api serve  (FastAPI, 127.0.0.1:8000)   reads data/static/ once at start
   ^
   |  /api/*  (the browser, rewritten by Next)      server components (API_INTERNAL_URL)
   |
Next.js site (127.0.0.1:3000)   proxy.ts (gate) -> pages, rendered per request
```

## Pipeline (`backend/`, `mp-data`)

- `export` reads the wiki (Cargo, `api.php`) into committed raw JSON. Nothing writes to the wiki (D51).
- `build` turns raw into table-shaped static JSON and the ID registry; `check` validates it.
- Today the committed data is a slice: 9 sport-seasons, 469 games (D50, D101).

## Data folder and its safe swap (D109)

- Folder: `--data-dir`, else `MP_DATA_DIR`, else the checkout's `data/` (`paths.py`).
- A build writes to `static.new/` and `ids.json.new`, checks `static.new/`, then swaps `static` -> `static.old`, `static.new` -> `static`, replaces `ids.json` last (an undo if that fails) and deletes `static.old/`.
- A build that fails before the swap leaves `static/` and `ids.json` as they were; a crashed one is repaired by the next build (`output.recover`; the crash table is in `output.py`).
- A fall check stops a build whose season pages lost more than half their captains or staff (`--accept-fall`).

## The API (`mp-api`)

- Read only, JSON, `StaticStore` in memory behind a `Store` protocol; the contract is `backend/openapi.json`.
- At start it checks the manifest, the format version, every file's hash and that each file fits its model; the row rules are the build's and CI's (`mp-data check`, D112). It holds no file after, so a new build is picked up by a restart.
- `/api/health` answers `status`, `data_version` and `openapi_sha256` (D85).

## The site (`frontend/`)

- Next.js App Router; server components call the API through one client with a 5 s timeout, `no-store` (D68). The browser reaches `/api/*` through a Next rewrite (D32).
- **The gate** (`src/proxy.ts`, D108): before every page it asks `/api/health` (2 s). No good answer, or another contract than the site was built with, answers a real 503 with the Hebrew "העמוד לא זמין כרגע" page, scripts on or off. The page itself cannot answer 503.
- One endpoint failing while health is fine shows `error.tsx` (status 500; blank without scripts).
- Types are generated from `openapi.json`; `schema.gen.ts` also holds the contract hash the gate compares.

## Dev loop and CI

- `pnpm dev` at the repo root starts the API and the site together (D84).
- CI (`.github/workflows/`, D86, D123): `backend` (quality gate, `mp-data check`), `frontend` (`pnpm check`), `e2e` (`pnpm dev --sample --then e2e`, Ubuntu) and `e2e-windows` (its `@smoke` subset, weekly and when scripts, locks or workflows change; D125), each only when its paths change; a docs-only push starts nothing. Dependabot opens weekly dependency PRs (D92).
