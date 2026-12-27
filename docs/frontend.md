# Front end (`frontend/`)

Status: current. A standalone pnpm project beside `backend/` (D67); commands run from `frontend/`. Pages: `pages/`. Rules: `conventions.md`.

## Commands

| Command | Does |
|---|---|
| `pnpm check` | The gate: lint (Biome, `check-rtl.mjs`), `api:types:check`, `typecheck`, `test` |
| `pnpm api:types` / `api:types:check` | Regenerate / verify `schema.gen.ts` (types and `OPENAPI_SHA256`) from `backend/openapi.json`. After an API schema change: `uv run mp-api openapi`, then this; until both, the gate answers 503 |
| `node scripts/page-check.mjs <page>...` | Look at pages of a running site |

## Structure

| Path | What |
|---|---|
| `src/app/` | Routes. `layout.tsx` owns the skip link, header and one full-width `<main>`: pages add no `<main>`, content goes in `PageColumn`. Error pages: "The gate" |
| `src/lib/api/` | `schema.gen.ts` is generated, never edited; `client.ts`: the one server-side `no-store` client (D68) |
| `src/lib/` | Flat shared helpers; `routes.ts` is the URL table (D74) |
| `src/lib/<page>/`, `src/components/<page>/` | A page's view-models and blocks (D91); shared blocks in `ui/` (the by-kind tabs `KindTabs`: leaders, games, numbers), the header in `shell/` |

## Design tokens (D87)

- `palette.css` holds the hex ramps; `colors.css` the **roles**, and only it reads the palette, so a dark theme would redefine it alone.
- **The palette stays hex:** `no-red.test.ts` cannot parse `oklch()` (D98).
- **Viewports:** custom properties do not work in `@media`: write the rem value, a test checks it equals a `--viewport-*` token (D107).
- **Text is rem:** `@media` follows the browser's font, so at 200% a 1280px window gets the phone layout.

## Site shell (D71, D73)

A header only (footer: T16): `pages/shell.md`. One DOM serves both layouts.

- **Menu:** defined only in `lib/nav.ts`. A name or ball with `href: null` is a page not built: grey, never an `<a>`; a grey name tells screen readers "(בקרוב)", a grey ball is hidden from them. Built pages set `href` from `routes.links`.
- **Seasons in the menu:** the "עונות" balls open each sport's newest season from `/api/menu` (a kept answer; T09 replaces it). A failed load greys them; the layout reads `headers()`, so pages are per request and the build needs no API.
- **Sticky header (D120):** keeps its full room; `--header-stuck` feeds `scroll-padding`; 0 without scripts.

## The gate and the error pages (D108, D132)

- **Gate:** `src/proxy.ts` runs before every page, home included: `siteHealth()` asks `/api/health` (2 s; a good check or a refusal is remembered 1 s, a timed-out one 5 s; views at once share one) and passes the state and `data_version` in request headers. A "down" logs its cause, once. Incoming copies of its headers are deleted first (also the ID: below). In order:
  1. An address no page has (malformed, or not in `/api/pages`, loaded per `data_version`, ages out at 10 min) is rewritten to an address with no route: status 404, full Hebrew HTML. No list loaded: only malformed ones.
  2. API good: the page.
  3. API down, hung or on another contract (`contract`: health `ok` with another `openapi_sha256`): the page with 200 when this server can draw it, which the gate finds by asking itself (`127.0.0.1:$PORT`, marker header, 5 s; under 500, and not 404 while no list is loaded). Else a rewrite to `/unavailable`: 503, `Retry-After: 60`, header `x-site-unavailable: down | contract`.
- **Kept answers** (D132): `getJson` keeps each good answer in memory (not on disk; gone when the web server restarts), by path with its `data_version` (64 MB, least recently used out). Used while the version is the gate's and under 10 min (that covers a rule fixed in the API's code, same data); when the API fails or is not good, any kept answer. Never kept: errors, 404s, an address with a query.
- **`/unavailable`** is a 404 without the header; `layout.tsx` skips the menu there, so a hung API adds no second timeout.
- **`error.tsx` / `global-error.tsx`** show the same card when one endpoint fails while health is fine: 500, blank until scripts run.

## Waits and lost connection (T61, D146)

No `loading.tsx`: it answers 200 before the page is drawn, so the gate's 503 and a throwing page's 500 are lost, and without scripts the page stays on the fallback. A first load or reload stays the browser's own.

- **Start:** `onRouterTransitionStart` into `lib/navigation-wait.ts`, a store outside React (a `useState` set in a navigation waits for it to land). Shown after 250 ms; the same place (path and query, `#` ignored, compared with the screen, not `location`) starts nothing. `PageWait` covers the old page (hiding it loses Back's place).
- **End:** the page's path or query changes, or Next's history write (guard against a stuck loader), in a microtask (Next writes inside `useInsertionEffect`).
- **A list that filters through the server** wraps its results in `ListWait` with its own words; `filters.ts` says when only `show` changed (no loader).
- **Lost connection:** `experimental.useOffline`; the wait shows the card, a button retries.
- axe on a loader hangs: use reduced motion.

## Dev loop (D84)

`pnpm dev` from the repo root (its `package.json` has no `packageManager`, or Turbopack picks the root) runs `mp-api serve --docs` and `next dev`; Ctrl+C stops both. Flags: `CLAUDE.md`.

## Browser tests (T17, D124, D125)

`pnpm dev --sample --then e2e` (repo root) is the one command, locally and in CI. It runs on the sample, not `data/` (D111). Windows runs only `@smoke` (`e2e:smoke`): its point is the dev loop's processes (D86).

- **One spec** against running servers: `pnpm dev --sample --low-memory`, then `pnpm e2e <spec>` from `frontend/` (`WEB_URL`: `127.0.0.1:3000`, `localhost` for `next dev`). `global-setup.mjs` stops the run unless the API behind the web is the sample, on this checkout's contract (D85).
- **`outage.spec.ts`** (production build, else skipped): a second `next start` behind a stand-in API; waits out the gate's 1 s and 5 s memories.
- **`large-text.spec.ts`:** font set by CDP `Page.setFontSizes`; `html { font-size }` does not move `@media`.

**Not guarded:** a real phone, screen reader, non-Chrome, text geometry.

## Logs (T62, D148)

One shape for both servers: `architecture.md`. `lib/log.ts` is the only `console` user.

- `LOG_FORMAT=json|text`, `LOG_LEVEL`: JSON by default; text under `next dev` and the dev loop (request line `debug` there: Next prints its own).
- Request lines are not page views: prefetches and in-site moves count (T63); a reader who leaves early gives no line.
- **The ID header is deleted at the start of the request**, not only in the proxy: addresses the proxy's matcher skips (`/nope.png`) would carry a reader's own ID to the line. Only the API rewrite (the API checks it) and the gate's own try keep it.

## Security headers (T52, D149)

Set in `next.config.ts` for pages, 404, 503 and files; `poweredByHeader` is off.

- **The referrer policy must keep a referrer** (`strict-origin-when-cross-origin`): YouTube embeds fail without one.
- **`Permissions-Policy` never names** what the video frame is given (autoplay, encrypted-media, picture-in-picture, fullscreen), nor `browsing-topics` (a console error in some browsers).
- No CSP until launch; no HSTS until TLS ends (T67). Read at build.

## Songs portal blocks (T50)

- **Filtering runs in the web server** from the address (`lib/songs/filters.ts` alone knows the parameter names); `GET /api/songs` answers all songs, kept (D132), so a filtered list works with the API down (D135). The typed text is keyed by `lib/search-key.ts`, the twin of `match_key`.
- **`pictureUrl(path)` (`lib/pictures.ts`) is the one source of picture addresses**; T53 changes that file only. Pictures live in subfolders of `public/songs/` (D136), WebP (D160).
- **Player photos (T86, D166):** `public/players/photos/<person id>.webp`, listed by hand in `lib/player/photos.json` (`position` only when a face is cut; default `50% 0%`); read on the server only (`lib/player/photos.ts`), so the list never reaches the browser. To add one: WebP, at most 40 KB (a test checks), add the line; a changed photo gets a new name.

## Opponent page blocks (T19)

- **`shell/hash-entries.tsx`:** Next ignores `popstate` on an entry with no state, which a plain `#` link makes; one layout listener gives it the page's state, so `#` links stay plain (the skip link works without scripts).

## Page check (D118, D125)

`node scripts/page-check.mjs --out=C:/tmp/shots home players/12` looks at **any** running site, the committed data included.

- Per page and width: status, errors, scroll, one `h1`, axe; `--max-kb=N` fails a gzipped HTML over N KB.

## Speed check and weight (T76, D158, D159)

- **`pnpm dev --then speed`** (repo root): production build, about 14 pages of the committed data on a simulated slow phone (CPU 4x, 1.6 Mbps, 150 ms), first and repeat visit; 2 minutes, **run alone**. Limits (`page-limits.mjs`): KB and requests only.
- **`e2e/weight.spec.ts`** (CI): script and style KB, picture header.
- **Picture cache:** 30 days plus `stale-while-revalidate`, only root files and `songs|players/<folder>/<file>`. **Trap:** a rule by ending alone also kept a missing `/songs/x.webp` (404) 30 days.

## Page size (T84, D167, D169)

- **`pnpm dev --then season-size`** (repo root, 6 to 9 s): every season page of the committed data, over 40 KB gzipped fails. Opponent and player pages have the same limit (`HTML_KB`, `page-limits.mjs`; the speed check fails over it), checked on the pages it lists. Run after `mp-data build`, at the end of the full speed check, and by `season-size.yml` on data pushes.
- **Games are sent once, as small data** to a client block: Next sends each server block twice (HTML and flight data); every tab stays in the HTML. Kept only while the first visit gets no heavier: the numbers the same way were **reverted** (HTML 1.3 KB less, first visit 0.6 KB more). A client file imports types only from the model.

## Tall tables (T77, D164)

- **`DataTable deferred`** (with `tall`, many rows): a long table is laid out only when near the screen, the opponent page's cost. `content-visibility: auto` sits on a **wrapper round the scroll region, never on the scroller**: a skipped scroller forgets its place. The wrapper stays when the row count crosses the limit (`deferred={false}`), so React keeps the region and its place.
- **`fitsFrom16rem`** hides the hint from the first paint in a box of 16rem or more; only for a table that never needs more (the season's tables, measured). Else the table moves when scripts run.
- Trap: a full-page capture shows a deferred table empty.

## Rules

- Server components call FastAPI at `API_INTERNAL_URL` (`127.0.0.1:8000`; not `localhost` on Windows); `/api/*` is rewritten there. `next build` bakes it into that rewrite, pages read it at run time: set the same value for both.
- Under `pnpm dev`, open `localhost` (hydration fails on `127.0.0.1`).

## Known limits

- Not handled: the timeline's labels at a very large font (320px phone at 200%).
- Accepted (D132): `notFound()` with no page list is Next's blank shell; the API dying within the 1 s memory gives an unseen page a blank 500; `/unavailable` typed directly a blank 404.
