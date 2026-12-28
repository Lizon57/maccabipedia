# Architecture, what runs today

Status: current, after T19 (D108, D109, D112, D113, D132). This page is only what exists; the planned parts
(database, CDN, bots, chatbot) are in `stack.md` and `launch-phases.md`. Detail lives in
`data-pipeline.md`, `api.md`, `frontend.md` and `pages/`.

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
Next.js site (127.0.0.1:3000)   proxy.ts (gate) -> pages, rendered per request, API answers kept in memory
```

## Pipeline (`backend/`, `mp-data`)

- `export` reads the wiki (Cargo, `api.php`) into committed raw JSON. Nothing writes to the wiki (D51).
- `build` turns raw into table-shaped static JSON and the ID registry; `check` validates it.
- The committed data is the whole wiki: 8,729 games (D101, T32).

## Data folder and its safe swap (D109)

- Folder: `--data-dir`, else `MP_DATA_DIR`, else the checkout's `data/` (`paths.py`).
- A build writes to `static.new/` and `ids.json.new`, checks `static.new/`, then swaps `static` -> `static.old`, `static.new` -> `static`, replaces `ids.json` last (an undo if that fails) and deletes `static.old/`.
- A build that fails before the swap leaves `static/` and `ids.json` as they were; a crashed one is repaired by the next build (`output.recover`; the crash table is in `output.py`).
- A fall check stops a build whose season pages lost more than half their captains or staff (`--accept-fall`).

## The API (`mp-api`)

- Read only, JSON, `StaticStore` in memory behind a `Store` protocol; the contract is `backend/openapi.json`.
- At start it checks the manifest, the format version, every file's hash and that each file fits its model; the row rules are the build's and CI's (`mp-data check`, D112). It holds no file after, so a new build is picked up by a restart.
- It also works out every official game's appearances at start, so no request does (D183; `api.md`, Structure), and adds up each player's totals for the players portal (T44). Whole wiki, 2026-12-27: start about 10 s, memory about 563 MB; both grow with the games.
- `/api/health` answers `status`, `data_version` and `openapi_sha256` (D85); `/api/menu` and `/api/pages` are the site's small answers for the menu and the list of existing pages.

## The site (`frontend/`)

- Next.js App Router; server components call the API through one client with a 5 s timeout, `no-store` (D68). The browser reaches `/api/*` through a Next rewrite (D32).
- **The gate** (`src/proxy.ts`, D108, D132): before every page it learns the API's state from `/api/health` (remembered 1 s). An address with no page is a full-HTML 404; a good API gives the page; with no good API, or another contract, a page whose answers are all kept is still 200, else a real 503 with the Hebrew "העמוד לא זמין כרגע" page. A page itself can answer neither 404 nor 503 as full HTML.
- **Caching (D132):** the web server keeps the API's good answers in memory (64 MB, not on disk, lost at restart), valid while the `data_version` the gate saw is the same and for 10 minutes; they are used when the API fails. Pages are drawn per request, so nothing freezes; Next's page cache is off, and finished pages are Cloudflare's job later (D20). Each web server keeps its own.
- One endpoint failing while health is fine shows `error.tsx` (status 500; blank without scripts).
- Types are generated from `openapi.json`; `schema.gen.ts` also holds the contract hash the gate compares.

## Logs (T62, D148)

One JSON line on stdout in both servers (`LOG_FORMAT`, `LOG_LEVEL`: `frontend.md`). To follow one page view, take its ID (the `x-request-id` response header, in the browser's dev tools) and search both servers' output.

- The proxy makes the ID for each page (a reader's own is dropped); server components read it from a request header; `client.ts` sends it to the API, which answers with it and logs under it.
- **No ID:** `/api/health` and `/api/pages` calls (one check is shared by many views). A view served from kept answers has no API line.

## Dev loop and CI

- `pnpm dev` at the repo root starts the API and the site together (D84).
- CI (`.github/workflows/`, D86, D123): `backend` (quality gate, `mp-data check`), `frontend` (`pnpm check`), `e2e` (browser tests, Ubuntu: `@smoke` on a push; all of them nightly, on pull requests and by hand), `e2e-windows` (`@smoke`: weekly, by hand, on a push for the dev loop's own scripts, on a pull request for dependencies too), `season-size` (season pages under 40 KB, on data pushes; D167). A push or pull request starts each only when its paths change, a docs-only push nothing; the nightly run compares commits, so a docs commit starts it. Dependabot opens weekly dependency PRs (D92).
- **Actions minutes are limited** (D192): the owner's plan is Free, 2,000 a month for all their private repositories, a Windows minute counted double. Measured 2026-12-28: about 960 used in December, nearly all since the 21st; 206 on each of the 26th and 27th, about 85% browser tests; about 11 a push for `e2e` then.
