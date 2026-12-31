# Front end (`frontend/`)

Status: current. A standalone pnpm project (D67). Pages: `pages/`. Rules: `.claude/rules/`. Running and checking: `frontend-checks.md`.

## Where things are

- `layout.tsx` owns the skip link, header and the one `<main>`: pages add none.
- `lib/api/`: `schema.gen.ts` is generated, never edited; `client.ts` is the one server-side `no-store` client (D68).

## Design tokens (D87)

- `palette.css` holds the hex ramps; `colors.css` the **roles**, and only it reads the palette, so a dark theme would redefine it alone.
- **The palette stays hex:** `no-red.test.ts` cannot parse `oklch()` (D98).
- **`@media` follows the browser's font,** so at 200% a 1280px window gets the phone layout.

## Site shell (D71, D73)

`pages/shell.md`. One DOM serves both layouts.

- **Menu:** only in `lib/nav.ts`; `href: null` is a page not built, grey and never an `<a>` (screen readers hear "(בקרוב)" on a name; a grey ball is hidden from them).
- **The menu asks the API for nothing** (T09). The 404 page does (`/api/menu`, a kept answer), and Next draws it beside every page, so each page still makes that call. The layout reads `headers()`, so pages are per request and the build needs no API.
- **Sticky header (D120):** keeps its full room; `--header-stuck` feeds `scroll-padding`; 0 without scripts.

## The gate and the error pages (D108, D132)

- **Gate:** `src/proxy.ts` runs before every page, home included: `siteHealth()` asks `/api/health` (2 s; a good check or a refusal is remembered 1 s, a timed-out one 5 s; views at once share one) and passes the state and `data_version` in request headers. A "down" logs its cause, once. Incoming copies of its headers are deleted first (also the ID: below). In order:
  1. An address no page has (malformed, or not in `/api/pages`, loaded per `data_version`, ages out at 10 min) is rewritten to an address with no route: status 404, full Hebrew HTML. No list loaded: only malformed ones.
  2. API good: the page.
  3. API down, hung or on another contract (`contract`: health `ok` with another `openapi_sha256`): the page with 200 when this server can draw it, which the gate finds by asking itself (`127.0.0.1:$PORT`, marker header, 5 s; under 500, and not 404 while no list is loaded). Else a rewrite to `/unavailable`: 503, `Retry-After: 60`, header `x-site-unavailable: down | contract`.
- **Kept answers** (D132): `getJson` keeps each good answer in memory, by path with its `data_version` (64 MB, least recently used out). Used while the version is the gate's and under 10 min (that covers a rule fixed in the API's code, same data); when the API fails or is not good, any kept answer. Never kept: errors, 404s, an address with a query.
- Drawing `/unavailable` asks the API for nothing (no second timeout).
- **`error.tsx` / `global-error.tsx`** show the same card when one endpoint fails while health is fine: 500, blank until scripts run.

## Waits and lost connection (T61, D146)

No `loading.tsx`: it answers 200 before the page is drawn, so the gate's 503 and a throwing page's 500 are lost, and without scripts the page stays on the fallback. A first load or reload stays the browser's own.

- **Start:** `onRouterTransitionStart` into `lib/navigation-wait.ts`, a store outside React (a `useState` set in a navigation waits for it to land). Shown after 250 ms; the same place (path and query, `#` ignored, compared with the screen, not `location`) starts nothing. `PageWait` covers the old page.
- **End:** the page's path or query changes, or Next's history write (guard against a stuck loader), in a microtask (Next writes inside `useInsertionEffect`).
- **A list that filters through the server** wraps its results in `ListWait` with its own words; `filters.ts` says when only `show` changed (no loader).
- **Lost connection:** `experimental.useOffline`; the wait shows the card, a button retries.
- axe on a loader hangs: use reduced motion.

## Logs (T62, D148)

One shape for both servers: `architecture.md`. `lib/log.ts` is the only `console` user.

- `LOG_FORMAT=json|text`, `LOG_LEVEL`: JSON by default; text under `next dev` and the dev loop (request line `debug` there: Next prints its own).
- Request lines are not page views: in-site moves count (T63); a reader who leaves early gives no line.
- **The ID header is deleted at the start of the request**, not only in the proxy: addresses the proxy's matcher skips (`/nope.png`) would carry a reader's own ID to the line. Only the API rewrite (the API checks it) and the gate's own try keep it.
- **One leak:** with the API down, Next's `/api/*` rewrite prints the full URL to stderr, query included (a club's name from the leaders' call).

## Security headers (T52, D149)

Set in `next.config.ts`, not for `/api/*`.

- **The referrer policy must keep a referrer** (`strict-origin-when-cross-origin`): YouTube embeds fail without one.
- **`Permissions-Policy` never names** what the video frame is given (autoplay, encrypted-media, picture-in-picture, fullscreen), nor `browsing-topics` (a console error in some browsers).
- No CSP until launch; no HSTS until TLS ends (T67). Read at build.

## Portal blocks (T50, T44)

- **Filtering runs in the web server** from the address (one file a portal knows the parameter names: `lib/<portal>/address.ts`, the songs' `filters.ts`); the API answers whole lists, kept (D132), so a filtered list works with the API down (D135); the game search's is in the API (`pages/game-search.md`). The typed text is keyed by `lib/search-key.ts`, the twin of `match_key`. Query values are read by `lib/query.ts` only, a banner slide by `lib/banner-slide.ts`.
- **The lists' filters** (`use-address-filters.ts`): typing replaces the address, Enter and a choice push, Back refills the box; "more" keeps the place and focuses the first new item. The panel for later portals: `pages/opponents.md`.
- **Trap:** Chrome takes Back to an address ending in `#` to that place, not to the reader's place, so the hook drops the hash from the entry he leaves by a link.
- **Trap:** our own scroll up brings the whole desktop header back over the list's start: `scrollToList` tells the header first (`JUMP_EVENT`).
- **Pictures** (addresses, song stills, player photos): `pictures.md`. WebP (D160).

## Shared banner and pill (T88, T95, T44)

- **Low on a phone** (T164, owner, 2026-12-31: "centred poster" of three mockups, with a brighter photo): half its old height, the words centred on the whole photo. No lighter than `--color-banner-veil`: small white words must keep 4.5:1 on a white photo.
- **Banner shade from 48rem:** the portals keep it dense to the end of the words' column (`--band-*-wide`, `banner.module.css`); the stops are lengths that equal the percentages again at 1280. The cabinets keep the band's own. A portal with a narrower column sets `--banner-say-wide`, `--banner-soft-wide`, `--banner-clear-wide`.
- **A slide may carry a drawing** (`drawings`): decoration over a dimmed photo; the slide's data stays data. On a phone it must be one low strip, or the banner grows with it.
- **Photos (T125):** three widths by `bannerPicture`; a phone is told 80vw, so pixel ratio 3 takes the 1080 (half the 1280's weight, no difference seen). A banner fetches the photo on screen and, once the page has loaded, the next.
- **A long list's photos under a banner use `ui/late-photo`** (T114), never `loading="lazy"` alone: it starts at once, looks far ahead and held up the banner (measured: `pictures.md`).
- **Hero art (D88):** one drawing per sport for every hero, shown whole (`meet`, never cropped); landscape or portrait by the art box's own shape.

## Opponent page blocks (T19)

- **`shell/hash-entries.tsx`:** Next ignores `popstate` on a plain `#` link's entry (no state); one layout listener gives it the page's, so `#` links stay plain (the skip link works without scripts).

## Show all and browser calls (T96, T97)

- **A "show all" list** uses `ui/lists` and, when the page sent it short, `ui/lists/full-list` (asked once, retry, kept for Back); a list of games, `ui/games-list` (`pages/opponent.md`): never a copy.
- **The browser fetches only what a press asks for** (`lib/api/browser.ts`), through the `/api/*` rewrite (D32). No gate runs there: a down API is a failed load, not logged.
- **No link fetches ahead** (T125): every link is `ui/links/site-link`. Next's prefetch costs a page build and brings only a title and a shape; a press is one request anyway.

## Tall tables and hydration

- **`DataTable deferred`** (with `tall`, many rows): a long table is laid out only when near the screen, the opponent page's cost. `content-visibility: auto` sits on a **wrapper round the scroll region, never on the scroller**: a skipped scroller forgets its place. The wrapper stays when the row count crosses the limit (`deferred={false}`), so React keeps the region and its place.
- **`fitsFrom16rem`** hides the hint from the first paint in a box of 16rem or more; only for a table that never needs more (the season's, measured). Else the table moves when scripts run.
- Trap: a full-page capture shows a deferred table empty.
- **Reading `scrollWidth` in an effect while a page hydrates** forces a layout, about 160 ms on opponent pages (T94, D175): `use-fits.ts` waits for the `ResizeObserver`'s first callback instead.
- **The script:** React and Next are about 130 of the 150 KB on every page, our code 12 KB plus 0.3 to 9 of the page's own. `content-visibility` on page sections did not help.

## Paper (T151)

The rule: `css.md`.

- **Trap:** Chrome draws a `<tfoot>` again on every sheet: on paper it is a plain row group.

## Toast and footnotes (T103)

- **The toast's words hang outside its button** and are revealed by `clip-path`: a button that grows is a layout shift on every frame.
- **A page gets notes:** `numberNotes` in reading order, `PageNotes` round the page, `NotesFrame` (or `PageToc`'s `below`, with `NotesMargin`), `NotesSection` last. `placeholder.ts` is sample text; song notes are real (`lib/song/notes.ts`).
- **A new place that shows a note's number** carries `data-note`, so a press blinks it too (T115).
- **Trap:** give a note only to what is on the page as it opens (or the other team's tab), not behind a fold or "show all".

## Rules

- Server components call FastAPI at `API_INTERNAL_URL` (`127.0.0.1:8000`; not `localhost` on Windows); `/api/*` is rewritten there. `next build` bakes it into that rewrite, pages read it at run time: set the same value for both.
- `SITE_URL` (`https://…`, set where `PICTURES_URL` is): without it a shared link, which takes the page's title and description, has no picture (start log `site_url_off`).
- Under `pnpm dev`, open `localhost` (hydration fails on `127.0.0.1`).

## Known limits

- Not handled: the timeline's labels at a very large font (320px phone at 200%).
- Accepted (D132): `notFound()` with no page list is Next's blank shell; the API dying within the 1 s memory gives an unseen page a blank 500; `/unavailable` typed directly a blank 404.
