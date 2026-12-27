# Front end (`frontend/`)

Status: current. A standalone pnpm project beside `backend/` (D67); commands run from `frontend/`. Pages: `pages/`. Rules: `conventions.md`. Dev loop, browser tests, page, speed and size checks: `frontend-checks.md`.

## Where things are

- `layout.tsx` owns the skip link, header and one full-width `<main>`: pages add no `<main>`, content goes in `PageColumn`.
- `lib/api/`: `schema.gen.ts` is generated, never edited; `client.ts` is the one server-side `no-store` client (D68); `browser.ts` the browser's own calls (below). `lib/routes.ts` is the URL table (D74).
- **After an API schema change:** `uv run mp-api openapi`, then `pnpm api:types`; until both, the gate answers 503.

## Design tokens (D87)

- `palette.css` holds the hex ramps; `colors.css` the **roles**, and only it reads the palette, so a dark theme would redefine it alone.
- **The palette stays hex:** `no-red.test.ts` cannot parse `oklch()` (D98).
- **Viewports:** custom properties do not work in `@media`: write the rem value, a test checks it equals a `--viewport-*` token (D107).
- **Text is rem:** `@media` follows the browser's font, so at 200% a 1280px window gets the phone layout. Sizes are roles (`conventions.md`); `SectionCard` always draws the 40px bar, `card` adds the white card under it; `PageSections` owns the gap between sections.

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

## Logs (T62, D148)

One shape for both servers: `architecture.md`. `lib/log.ts` is the only `console` user.

- `LOG_FORMAT=json|text`, `LOG_LEVEL`: JSON by default; text under `next dev` and the dev loop (request line `debug` there: Next prints its own).
- Request lines are not page views: prefetches and in-site moves count (T63); a reader who leaves early gives no line.
- **The ID header is deleted at the start of the request**, not only in the proxy: addresses the proxy's matcher skips (`/nope.png`) would carry a reader's own ID to the line. Only the API rewrite (the API checks it) and the gate's own try keep it.
- **One leak:** with the API down, Next's `/api/*` rewrite prints the full URL to stderr, query included (a club's name from the leaders' call).

## Security headers (T52, D149)

Set in `next.config.ts` for pages, 404, 503 and files; `poweredByHeader` is off.

- **The referrer policy must keep a referrer** (`strict-origin-when-cross-origin`): YouTube embeds fail without one.
- **`Permissions-Policy` never names** what the video frame is given (autoplay, encrypted-media, picture-in-picture, fullscreen), nor `browsing-topics` (a console error in some browsers).
- No CSP until launch; no HSTS until TLS ends (T67). Read at build.

## Portal blocks (T50, T44)

- **Filtering runs in the web server** from the address (`lib/songs/filters.ts` and `lib/players/address.ts` alone know the parameter names); the API answers whole lists, kept (D132), so a filtered list works with the API down (D135). The typed text is keyed by `lib/search-key.ts`, the twin of `match_key`.
- **Shared by the two lists:** `ui/use-address-filters` (typing replaces the address, Enter and a choice push, Back refills the box), `ui/more-link` (keeps the place, focuses the first new item), `ListWait` with grey cards or `rows`.
- **`LeaderCard`** takes an optional `kinds` row under its head; the node stays put when the list under it changes, so those buttons keep the focus.
- **`pictureUrl(path)` (`lib/pictures.ts`) is the one source of picture addresses**; T53 changes that file only. Pictures live in subfolders of `public/songs/` (D136), WebP (D160).
- **Player photos (T86, D166):** `public/players/photos/<person id>.webp`, listed by hand in `lib/player/photos.json` (`position` only when a face is cut; default `50% 0%`); read on the server only (`lib/player/photos.ts`), so the list never reaches the browser. To add one: WebP, at most 40 KB (a test checks), add the line; a changed photo gets a new name.

## Shared banner and pill (T88, T95, T44)

- **Banner shade from 48rem:** the portals keep it dense to the end of the words' column (`--band-*-wide`, `banner.module.css`); the stops are lengths that equal the percentages again at 1280. The cabinets keep the band's own. A portal with a narrower column sets `--banner-say-wide`, `--banner-soft-wide`, `--banner-clear-wide`.
- **Photo focus:** `focus`, and `focusWide` from 48rem (`photo-band`). **Swipe** (`lib/swipe.ts`): `touch-action: pan-y pinch-zoom` on the banner leaves scrolling and zoom to the browser.
- **`ui/pill`:** why a class, D177. `ui/fail-card`'s blue button is another look, on purpose.

## Opponent page blocks (T19)

- **`shell/hash-entries.tsx`:** Next ignores `popstate` on an entry with no state, which a plain `#` link makes; one layout listener gives it the page's state, so `#` links stay plain (the skip link works without scripts).

## Show all and browser calls (T96, T97)

- **`ui/show-all`** is the one "הצג הכל" / "הצג פחות" button, the same element in both states so focus stays; hidden without scripts.
- **Only what a press asks for** is fetched by the browser: `lib/api/browser.ts`, through the `/api/*` rewrite (D32), no new Next route. The gate does not run there, so an API that is down is just a failed load; the browser logs nothing.
- **Pass a client block data, not drawn rows**, or each row travels twice.
- **Long lists set `prefetch={false}`** past the first rows: Next asks for the page of every link that comes into view.

## Tall tables and hydration

- **`DataTable deferred`** (with `tall`, many rows): a long table is laid out only when near the screen, the opponent page's cost. `content-visibility: auto` sits on a **wrapper round the scroll region, never on the scroller**: a skipped scroller forgets its place. The wrapper stays when the row count crosses the limit (`deferred={false}`), so React keeps the region and its place.
- **`fitsFrom16rem`** hides the hint from the first paint in a box of 16rem or more; only for a table that never needs more (the season's tables, measured). Else the table moves when scripts run.
- Trap: a full-page capture shows a deferred table empty. A deferred table is measured only when it nears the screen, so print hides its scroll hint (`.wrap > .hint`).
- **Never read `scrollWidth` / `clientWidth` in an effect while a page hydrates** (T94, D175): that forces a layout (about 160 ms on opponent pages). `use-fits.ts` waits for the `ResizeObserver`'s first callback, which the browser makes after its own layout.
- **What the script is made of:** React and Next are about 130 of the 150 KB on every page, our code 12 KB plus 0.3 to 9 KB of the page's own, so lazy imports gain a few KB at most. `content-visibility` on page sections was tried and did not help (season page 177 to 307 ms).

## Rules

- Server components call FastAPI at `API_INTERNAL_URL` (`127.0.0.1:8000`; not `localhost` on Windows); `/api/*` is rewritten there. `next build` bakes it into that rewrite, pages read it at run time: set the same value for both.
- Under `pnpm dev`, open `localhost` (hydration fails on `127.0.0.1`).

## Known limits

- Not handled: the timeline's labels at a very large font (320px phone at 200%).
- Accepted (D132): `notFound()` with no page list is Next's blank shell; the API dying within the 1 s memory gives an unseen page a blank 500; `/unavailable` typed directly a blank 404.
