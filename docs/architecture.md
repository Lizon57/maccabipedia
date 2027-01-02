# Architecture, what runs today

One page for the whole. Detail: `data-pipeline.md`, `api.md`, `frontend.md`. The planned parts (database, CDN, bots, chatbot) are in `planning/`.

```
Cargo (live wiki, read only)
   |  mp-data export        raw snapshot, data/raw/cargo/
   v
   |  mp-data build         data/static/ + data/ids.json, checked, then swapped in
   v
mp-api serve  (FastAPI, 127.0.0.1:8000)   reads data/static/ at start and after each new build
   ^
   |  /api/*  (the browser, rewritten by Next)      server components (API_INTERNAL_URL)
   |
Next.js site (127.0.0.1:3000)   proxy.ts (gate) -> pages, drawn per request, API answers kept in memory
```

- **The data** is committed: the whole wiki, 8,729 games (D101). A running API takes a new build by itself (`api.md`).
- **The API** is read only and in memory; it adds up what every page needs at start, and keeps each finished answer (`api.md`).
- **The gate** (D108, D132) asks `/api/health` before every page: a missing address is a full 404, a broken API is a 503 "העמוד לא נטען", unless the answers are kept (`frontend.md`).
- **Caching:** the API keeps its finished answers (D196); each web server keeps those it asked for, for when the API is down (D132, D224). Finished pages are the CDN's job later.
- **The contract** is `backend/openapi.json`: TypeScript types come from it, and its hash is compared at run time (D85).

Pictures come to the browser from outside storage (`pictures.md`).

## Logs (T62, D148)

One JSON line on stdout in both servers (`LOG_FORMAT=json|text`, `LOG_LEVEL`, default `info`: `frontend.md`). To follow one page view, take its ID (the `x-request-id` response header) and search both servers' output.

- The proxy makes the ID for each page (a reader's own is dropped); server components read it from a request header; `client.ts` sends it to the API, which answers with it and logs under it.
- **No ID:** `/api/health` and `/api/pages` calls (one check is shared by many views). A view served from kept answers has no API line.

## CI (`.github/workflows/`, D86, D123, D192)

Each job starts only when its paths change; a push of `docs/` and `.claude/` alone starts `frontend`, whose tests read the decision numbers.

| Job | Runs |
|---|---|
| `backend` | Quality gate and `mp-data check` |
| `frontend` | `pnpm check` |
| `e2e` | Every browser test, on Ubuntu, in two halves: push, pull request, by hand |
| `e2e-windows` | `@smoke`: weekly, by hand, when the dev loop's own scripts change, and on a pull request for dependencies |
| `season-size` | KB and requests of the real pages (D223), season pages under 40 KB (D167): pushes of data or of the site's code |
