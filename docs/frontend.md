# Front end (`frontend/`)

Status: current. A standalone pnpm project beside `backend/` (D67); commands run from `frontend/`. Pages: `pages/`. Rules: `conventions.md`.

## Stack

Next (App Router, Turbopack), React, strict TypeScript, Biome, Vitest, Playwright with axe (D124), pnpm, Node 24. Versions and the 3-day `minimumReleaseAge`: `package.json`, `pnpm-workspace.yaml` (D67, `stack.md`).

## Commands

| Command | Does |
|---|---|
| `pnpm dev` / `build` / `start` | Next on port 3000; at the repo root `pnpm dev` is the dev loop (below) |
| `pnpm check` | The gate: `lint` (Biome and `check-rtl.mjs`: left / right CSS fails, `rtl-ok` marks an exception), `api:types:check`, `typecheck`, `test` |
| `pnpm test` | Vitest; `vitest.setup.ts` mocks `next/navigation` (`useRouter` throws outside Next) |
| `pnpm api:types` / `api:types:check` | Regenerate / verify `schema.gen.ts` (types and `OPENAPI_SHA256`) from `backend/openapi.json`. After an API schema change: `uv run mp-api openapi`, then `pnpm api:types`; until both, the gate answers 503 |
| `node scripts/page-check.mjs <page>...` | Look at pages of a running site ("Page check") |
| `node scripts/song-stills.mjs` | By hand after an export, never CI or a build: fetches each song's first-video still (320x180) into `public/songs/stills/`, deletes unused, rewrites `stills.json`; add the repeats it lists to `same-stills.json` |

## Structure

| Path | What |
|---|---|
| `src/app/` | Routes. `layout.tsx` owns the skip link, the header and one full-width `<main>`: pages never add their own `<main>` and put content in `PageColumn`. The error pages: "The gate" |
| `src/lib/api/` | `schema.gen.ts` is generated, never edited; `client.ts` is the one server-side `no-store` client (D68) |
| `src/lib/` | Flat shared helpers: `routes.ts` (the URL table, D74: flip `BUILT.<kind>` when a page lands), `labels.ts`, `nav.ts` (the one menu definition) |
| `src/lib/<page>/` | A page's view-models, as data, with their tests (D91) |
| `src/components/shell/`, `ui/`, `<page>/` | The header and nav; shared blocks (server components, CSS modules); page-only blocks |

- `client.ts`: a 5 s budget per call, body included; any failure is an `ApiError`; a 404 gives `null`.

## Design tokens (D87)

- `palette.css` holds the hex ramps; `colors.css` the **roles**, and only it reads the palette, so a dark theme would redefine it alone.
- **To add a colour:** a new meaning gets a new role in `colors.css` and a pair in `contrast.test.ts` (4.5:1 text; 3:1 disabled text, borders, focus).
- **Why the palette stays hex:** `no-red.test.ts` cannot parse `oklch()`. The one red is the red card (D98): the test fails on a second literal, role or reader.
- **Viewports:** custom properties do not work in `@media`: write the rem value, a test checks it equals a `--viewport-*` token. The two margin widths are for blocks in the page's free margin only (D107).
- **Layers:** `tokens/layers.css` tells the stacking order; `z-index` is `auto` or a `--z-*` (D133).
- **Text is rem:** `@media` follows the browser's font too, so at 200% a 1280px window gets the phone layout; the fixed header's site name and phone chips are capped with `min(..., vw)`.

## Site shell (D71, D73)

A header only (footer: T16); what it shows: `pages/shell.md`. One DOM serves both layouts.

- **Menu:** defined only in `lib/nav.ts`. An entry with `href: null` is a page not built: grey text with a screen-reader "(בקרוב)", never an `<a>`. To mark a page built, set its `href` from `routes.links`.
- **Seasons in the menu:** `/api/menu`, one small kept answer. A failed load leaves only "כל העונות"; the layout reads `headers()` first, outside any try, so every page is per request and `next build` bakes nothing (needs no API).
- **Sticky header (D120):** it keeps its full room in the page, so nothing moves; `--header-stuck` (on the root) is how much stays, and `scroll-padding` reads it so jumps and focus clear the header. Without scripts it is 0.
- **Menus** are native `<details name="site-nav">`, no JavaScript needed; on a phone `@media (scripting: none)` shows the nav inline.
- **Breakpoint 75rem** (phone layout below, tablets included) is in two CSS files and `DESKTOP_QUERY`, kept equal by a test.

## The gate and the error pages (D108, D132)

- **Gate:** `src/proxy.ts` runs before every page, home included: `siteHealth()` asks `/api/health` (2 s; a good check or a refusal is remembered 1 s, a timed-out one 5 s; views at once share one) and passes the state and `data_version` in request headers. Incoming copies are deleted first. In order:
  1. An address no page has (malformed, or not in `/api/pages`, loaded per `data_version`, ages out at 10 min) is rewritten to an address with no route: status 404, full Hebrew HTML. No list loaded: only malformed ones.
  2. API good: the page.
  3. API down, hung or on another contract (`contract`: health `ok` with another `openapi_sha256`): the page with 200 when this server can draw it, which the gate finds by asking itself (`127.0.0.1:$PORT`, marker header, 5 s; under 500, and not 404 while no list is loaded). Else a rewrite to `/unavailable`: 503, `Retry-After: 60`, header `x-site-unavailable: down | contract`.
- **Why a proxy:** a page cannot answer 503 (`error.tsx`: 500, blank until scripts run) or 404 (`notFound()` gives Next's blank shell; 16.5.3, `connection()` changes nothing). A rewrite gives real HTML with scripts off too.
- **Kept answers** (`lib/api/kept.ts`, D132): `getJson` keeps each good answer in memory (not on disk; gone when the web server restarts), by path with its `data_version`; at most 64 MB, least recently used out first. Used while the version is the gate's and under 10 min (that covers a rule fixed in the API's code, same data); when the API fails or is not good, any kept answer. Never kept: errors, 404s, an address with a query.
- **`next dev`** keeps nothing and never asks itself: an edited rule shows, a stopped API is the 503 with its developer note.
- **Matcher:** all but `/api/`, `/_next/` and files with an extension `public/` or Next's metadata serve; any other dot is a page address.
- **`/unavailable`** is a 404 without the header; `layout.tsx` skips the menu when it is there, so a hung API adds no second timeout. With the API not good, the menu is a kept answer or the page cannot be drawn (503).
- **`error.tsx` / `global-error.tsx`** show the same block when one endpoint fails while health is fine: status 500, blank until scripts run (accepted: rare).

## Dev loop (D84)

`pnpm dev` from the repo root (a root `package.json` with only the script and no `packageManager`, or pnpm writes a root lockfile and Turbopack picks the root) runs `uv run mp-api serve` and `next dev`, one `ready` line with both URLs and the hashes; Ctrl+C stops both process trees.

- Flags: `--api-port`, `--web-port`, `--low-memory` (`next build` with no API, then `next start`), `--sample` (serve `backend/.sample/`, rebuilt at each start, never `data/`, D111), `--then <script>` (low-memory, run it with `WEB_URL`, stop both, exit with its code).
- A held port stops the start and names its holder; the loop never kills a server it did not start.
- Its own fresh API reporting another identity only warns (`openapi.json` out of date). A hard kill can leave servers; the next run names them.

## Browser tests (T17, D124, D125)

`pnpm dev --sample --then e2e` (repo root) is the one command, locally and in CI. It runs on the sample, not `data/`, so T32 moves no test (D111). Playwright drives the installed Chrome. Windows runs only `@smoke` (`e2e:smoke`): its point is the dev loop's processes (D86).

- **One spec** against running servers: `pnpm dev --sample --low-memory`, then `pnpm e2e <spec>` from `frontend/` (`WEB_URL` is `127.0.0.1:3000`; for `next dev` use `localhost`). `global-setup.mjs` stops the run unless the API behind the web is the sample, on this checkout's contract (D85).
- **Each page task adds its spec file** (`conventions.md`). `@smoke` only for what the dev loop must prove.
- **No picture comparisons:** fonts differ per OS (158 on Ubuntu, 159 on Windows); tests assert rules. RTL overflow goes left: compare `left` / `right`.
- **`large-text.spec.ts`:** the real browser font setting (CDP `Page.setFontSizes`; `html { font-size }` does not move `@media`) at 200%, 390 and 1280: no sideways scroll, nothing cut off in header, menu and hero.
- **A new `[param]` route** needs a rule in `lib/page-exists.ts`; `page-exists.test.ts` fails without one.
- **`outage.spec.ts`** (needs a production build, else skipped): a second `next start` behind a stand-in API (up, stopped, hung, other contract, new data); it waits out the gate's 1 s and 5 s memories.

**Not guarded** (by hand, or no page yet):

- A real phone, a screen reader, non-Chrome.
- Text geometry (a name split mid-word, text past a card, the corner badge, the progress line).

## Song page blocks (T49)

- **Video:** our own picture in an `<a>`, so nothing is asked of YouTube; with scripts a press swaps in a `youtube-nocookie.com` iframe and moves focus.
- **Switch:** `role="switch"`; the server sends chords hidden by CSS, and `@media (scripting: none)` shows them and hides the switch.

## Songs portal blocks (T50)

- **Filtering runs in the web server** from the address (`lib/songs/filters.ts` is the only file that knows the parameter names); `GET /api/songs` answers all songs, kept (D132), so a filtered list works with the API down (D135). The typed text is keyed by `lib/search-key.ts`, the twin of `match_key`; `backend/tests/text/match_key_cases.json` is read by a test on each side.
- **Client code: `banner`, `filter-box`, `ui/tile-row`.** The box takes props and only changes the address, so it can be replaced alone. `TileRow` fits any row of `<li>`.
- **`pictureUrl(path)` (`lib/pictures.ts`) is the one source of picture addresses** (stills, banner, CD cover); T53 changes that file only. Pictures live in `public/songs/` (D136).

## Page check (D118, D125)

`node scripts/page-check.mjs --out=C:/tmp/shots home players/12` looks at **any** running site, the owner's committed data included, where the browser tests cannot go.

- Per page and width: status (`--status=N`), errors, sideways scroll, one `h1`, repeated ids, axe. `--max-kb=N` fails a page whose gzipped HTML is over N KB; `--widths=390,1280` is the default; `WEB_URL` names the site (`localhost` for `next dev`); `home` is `/`.
- A one-off script imports `chromium` from `@playwright/test`; no other harness.

## Rules

- Server components call FastAPI at `API_INTERNAL_URL` (`127.0.0.1:8000`, not `localhost`, on Windows); `/api/*` is rewritten there. The build bakes it into that rewrite while pages read it at run time: set the same value for both.
- Under `pnpm dev`, open `localhost`, not `127.0.0.1`: hydration fails there.

## Known limits

- Not handled at a very large font: the timeline's labels, a 320px phone at 200%.
- Accepted (D132): a page's own `notFound()` (no list of pages loaded) is Next's blank shell; the API dying within the 1 s check memory, for a page never seen, a blank 500; `/unavailable` typed directly a blank 404.
- Page limits (folding state on `bfcacheId`, Back to a `#` link, slow first render in dev): `pages/`.
