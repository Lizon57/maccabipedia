# Front end (`frontend/`)

Status: current. A standalone pnpm project beside `backend/` (D67); commands run from `frontend/`. Pages: `pages/`. Rules: `conventions.md`.

## Stack

Next (App Router, Turbopack), React, strict TypeScript, Biome, Vitest, Playwright with axe (D124), pnpm, Node 24. Versions: `package.json` (D67, `stack.md`).

## Commands

| Command | Does |
|---|---|
| `pnpm dev` / `build` / `start` | Next on port 3000; repo root `pnpm dev`: dev loop |
| `pnpm check` | The gate: `lint` (Biome and `check-rtl.mjs`: left / right CSS fails, `rtl-ok` marks an exception), `api:types:check`, `typecheck`, `test` |
| `pnpm test` | Vitest |
| `pnpm api:types` / `api:types:check` | Regenerate / verify `schema.gen.ts` (types and `OPENAPI_SHA256`) from `backend/openapi.json`. After an API schema change: `uv run mp-api openapi`, then this; until both, the gate answers 503 |
| `node scripts/page-check.mjs <page>...` | Look at pages of a running site ("Page check") |

## Structure

| Path | What |
|---|---|
| `src/app/` | Routes. `layout.tsx` owns the skip link, the header and one full-width `<main>`: pages never add their own `<main>` and put content in `PageColumn`. The error pages: "The gate" |
| `src/lib/api/` | `schema.gen.ts` is generated, never edited; `client.ts`: the one server-side `no-store` client (D68) |
| `src/lib/` | Flat shared helpers: `routes.ts` (the URL table, D74: flip `BUILT.<kind>` when a page lands), `labels.ts`, `nav.ts` (the one menu definition) |
| `src/lib/<page>/`, `src/components/<page>/` | A page's view-models and blocks (D91); shared blocks in `ui/`, the header in `shell/` |

- `client.ts`: a 5 s budget per call, body included; a failure is an `ApiError`; a 404 gives `null`.

## Design tokens (D87)

- `palette.css` holds the hex ramps; `colors.css` the **roles**, and only it reads the palette, so a dark theme would redefine it alone.
- **To add a colour:** a new meaning gets a new role in `colors.css` and a pair in `contrast.test.ts` (4.5:1 text; 3:1 disabled text, borders, focus).
- **Why the palette stays hex:** `no-red.test.ts` cannot parse `oklch()`. The one red is the red card (D98).
- **Viewports:** custom properties do not work in `@media`: write the rem value, a test checks it equals a `--viewport-*` token. The two margin widths are for blocks in the page's free margin only (D107).
- **Layers:** `tokens/layers.css` tells the stacking order; `z-index` is `auto` or a `--z-*` (D133).
- **Text is rem:** `@media` follows the browser's font too, so at 200% a 1280px window gets the phone layout; the fixed header's site name and phone chips are capped with `min(..., vw)`.

## Site shell (D71, D73)

A header only (footer: T16); what it shows: `pages/shell.md`. One DOM serves both layouts.

- **Menu:** defined only in `lib/nav.ts`. An entry with `href: null` is a page not built: grey text with a screen-reader "(בקרוב)", never an `<a>`. To mark a page built, set its `href` from `routes.links`.
- **Seasons in the menu:** `/api/menu`, one small kept answer. A failed load leaves only "כל העונות"; the layout reads `headers()` first, so every page is per request and `next build` needs no API.
- **Sticky header (D120):** it keeps its full room, so nothing moves; `--header-stuck` is how much stays, read by `scroll-padding`; 0 without scripts.

## The gate and the error pages (D108, D132)

- **Gate:** `src/proxy.ts` runs before every page, home included: `siteHealth()` asks `/api/health` (2 s; a good check or a refusal is remembered 1 s, a timed-out one 5 s; views at once share one) and passes the state and `data_version` in request headers. A "down" logs its cause, once. Incoming copies of its headers are deleted first (also the ID: below). In order:
  1. An address no page has (malformed, or not in `/api/pages`, loaded per `data_version`, ages out at 10 min) is rewritten to an address with no route: status 404, full Hebrew HTML. No list loaded: only malformed ones.
  2. API good: the page.
  3. API down, hung or on another contract (`contract`: health `ok` with another `openapi_sha256`): the page with 200 when this server can draw it, which the gate finds by asking itself (`127.0.0.1:$PORT`, marker header, 5 s; under 500, and not 404 while no list is loaded). Else a rewrite to `/unavailable`: 503, `Retry-After: 60`, header `x-site-unavailable: down | contract`.
- **Why a proxy:** a page cannot answer 503 (`error.tsx`: 500) or 404 (`notFound()`: Next's blank shell). A rewrite gives real HTML with scripts off too.
- **Kept answers** (D132): `getJson` keeps each good answer in memory (not on disk; gone when the web server restarts), by path with its `data_version` (64 MB, least recently used out). Used while the version is the gate's and under 10 min (that covers a rule fixed in the API's code, same data); when the API fails or is not good, any kept answer. Never kept: errors, 404s, an address with a query.
- **`next dev`** keeps nothing and never asks itself: a stopped API is the 503 with its developer note.
- **Matcher:** all but `/api/`, `/_next/` and files with an extension `public/` or Next's metadata serve; any other dot is a page address.
- **`/unavailable`** is a 404 without the header; `layout.tsx` skips the menu when it is there, so a hung API adds no second timeout. With the API not good, the menu is a kept answer or the page cannot be drawn (503).
- **`error.tsx` / `global-error.tsx`** show the same card (`ui/fail-card`) when one endpoint fails while health is fine: status 500, blank until scripts run.

## Waits and lost connection (T61, D146)

No `loading.tsx`: it answers 200 before the page is drawn, so the gate's 503 and a throwing page's 500 are lost, and without scripts the page stays on the fallback. A first load or reload stays the browser's own.

- **Start:** `instrumentation-client.ts` (`onRouterTransitionStart`) into `lib/navigation-wait.ts`, a store outside React (`useSyncExternalStore`: a `useState` set in a navigation waits for it to land). Shown after 250 ms; the same place (path and query, `#` ignored, compared with the screen, not `location`) starts nothing. `PageWait` covers the old page (hiding it loses Back's place).
- **End:** the page's path or query changes, or Next's history write (guard against a stuck loader), in a microtask because Next writes inside `useInsertionEffect`.
- **A list that filters through the server** wraps its results in `ListWait` with its own words; `filters.ts` says when only `show` changed (no loader).
- **Lost connection:** `experimental.useOffline`; the wait shows the card, a button retries. A reload offline stays the browser's.
- **Tests:** axe on a loader hangs (it waits for animations): use reduced motion.

## Dev loop (D84)

`pnpm dev` from the repo root (its `package.json` has no `packageManager`, or pnpm writes a root lockfile and Turbopack picks the root) runs `mp-api serve` and `next dev`; Ctrl+C stops both.

- Flags: `--api-port`, `--web-port`, `--low-memory` (`next build`, then `next start`), `--sample` (`backend/.sample/`, rebuilt at each start, never `data/`, D111), `--then <script>` (low-memory, run it with `WEB_URL`, stop both).

## Browser tests (T17, D124, D125)

`pnpm dev --sample --then e2e` (repo root) is the one command, locally and in CI. It runs on the sample, not `data/` (D111). Windows runs only `@smoke` (`e2e:smoke`): its point is the dev loop's processes (D86).

- **One spec** against running servers: `pnpm dev --sample --low-memory`, then `pnpm e2e <spec>` from `frontend/` (`WEB_URL`: `127.0.0.1:3000`, `localhost` for `next dev`). `global-setup.mjs` stops the run unless the API behind the web is the sample, on this checkout's contract (D85).
- **No picture comparisons:** fonts differ per OS; tests assert rules. RTL overflow goes left.
- **`large-text.spec.ts`:** the real browser font setting (CDP `Page.setFontSizes`; `html { font-size }` does not move `@media`) at 200%.
- **`outage.spec.ts`** (needs a production build, else skipped): a second `next start` behind a stand-in API (up, stopped, hung, other contract, new data); it waits out the gate's 1 s and 5 s memories.

**Not guarded:** a real phone, a screen reader, non-Chrome, text geometry (a name split mid-word).

## Logs (T62, D148)

One shape for both servers: `architecture.md`. `lib/log.ts` is the only `console` user.

- `LOG_FORMAT=json|text`, `LOG_LEVEL`: JSON by default; text under `next dev` and the dev loop. The web request line is `debug` under `next dev` (Next prints its own).
- Next prints a page's error on stderr as well: one JSON line on stdout, one print on stderr.
- Request lines are not page views: prefetches and in-site moves count (for T63). `instrumentation.ts` listens to Node's `diagnostics_channel` because the proxy never learns the final status; a reader who leaves early gives no line.
- **The ID header is deleted at the start of the request**, not only in the proxy: addresses the proxy's matcher skips (`/nope.png`) would carry a reader's own ID to the line. Only the API rewrite (the API checks it) and the gate's own try keep it.

## Song page blocks (T49)

- **Switch:** chords are sent hidden by CSS; `@media (scripting: none)` shows them.

## Songs portal blocks (T50)

- **Filtering runs in the web server** from the address (`lib/songs/filters.ts` is the only file that knows the parameter names); `GET /api/songs` answers all songs, kept (D132), so a filtered list works with the API down (D135). The typed text is keyed by `lib/search-key.ts`, the twin of `match_key`; `backend/tests/text/match_key_cases.json` is read by a test on each side.
- **`pictureUrl(path)` (`lib/pictures.ts`) is the one source of picture addresses**; T53 changes that file only. Pictures live in `public/songs/` (D136).

## Opponent page blocks (T19)

- **`ui/jump.ts` `jumpTo(id)`:** an in-page link that scrolls to a heading and focuses it with no `#` entry, so one Back leaves the page.
- **`shell/hash-entries.tsx`:** Next ignores `popstate` on an entry with no state, which a plain `#` link makes; one layout listener gives the entry the page's state, so `#` links stay plain (the skip link works with scripts off). Limit: a `#` typed in the address bar.

## Page check (D118, D125)

`node scripts/page-check.mjs --out=C:/tmp/shots home players/12` looks at **any** running site, the owner's committed data included, where the browser tests cannot go.

- Per page and width: status (`--status=N`), errors, scroll, one `h1`, axe; `--max-kb=N` fails a gzipped HTML over N KB.

## Rules

- Server components call FastAPI at `API_INTERNAL_URL` (`127.0.0.1:8000`, not `localhost`, on Windows); `/api/*` is rewritten there. `next build` bakes it into that rewrite, pages read it at run time: set the same value for both.
- Under `pnpm dev`, open `localhost` (hydration fails on `127.0.0.1`). A held port stops the dev loop; it never kills another's server.

## Known limits

- Not handled at a very large font: the timeline's labels, a 320px phone at 200%.
- Accepted (D132): a page's own `notFound()` (no list of pages loaded) is Next's blank shell; the API dying within the 1 s check memory, for a page never seen, a blank 500; `/unavailable` typed directly a blank 404.
- Page limits: `pages/`.
