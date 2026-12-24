# Front end (`frontend/`)

Status: current. A standalone pnpm project beside `backend/` (D67); commands run from `frontend/`. Pages: `pages.md`. Rules: `conventions.md`.

## Stack

Next (App Router, Turbopack), React, TypeScript (strict, `noUncheckedIndexedAccess`), Biome, Vitest, Playwright with axe (D124), pnpm, Node 24. Exact versions are in `package.json`; `pnpm-workspace.yaml` holds the 3-day `minimumReleaseAge` and `saveExact` (D67, `stack.md`).

## Commands

| Command | Does |
|---|---|
| `pnpm dev` / `build` / `start` | Next on port 3000; `build` needs no API; at the repo root `pnpm dev` is the dev loop (below) |
| `pnpm check` | The gate: `lint` (Biome, warnings fail, plus `scripts/check-rtl.mjs`: left / right CSS fails, `rtl-ok` marks an exception), `api:types:check`, `typecheck`, `test` |
| `pnpm test` | Vitest `vitest.setup.ts` mocks `next/navigation` (`useRouter` throws outside Next), a trap for every render test; files share workers (`conventions.md`) |
| `pnpm api:types` / `api:types:check` | Regenerate / verify `schema.gen.ts` (types and `OPENAPI_SHA256`) from `backend/openapi.json`. After an API schema change: `uv run mp-api openapi`, then `pnpm api:types`; until both, the gate answers 503 |
| `pnpm e2e` / `e2e:smoke` | Browser tests / the `@smoke` subset, on a running sample ("Browser tests") |
| `node scripts/page-check.mjs <page>...` | Look at pages of any running site ("Page check") |

## Structure

| Path | What |
|---|---|
| `src/app/` | Routes. `layout.tsx` owns the skip link, the header and one full-width `<main>`: pages never add their own `<main>` and put content in `PageColumn`. The error pages: "The gate" |
| `src/lib/api/` | `schema.gen.ts` is generated, committed, never edited; `client.ts` is the one server-side `no-store` client (D68) |
| `src/lib/` | Flat shared helpers: `routes.ts` (the URL table, D74: flip `BUILT.<kind>` when a page lands), `labels.ts` (Hebrew labels, exhaustive over the API enums), `nav.ts` (the one menu definition) |
| `src/lib/<page>/` | A page's view-models, as data, with their tests (D91) |
| `src/styles/` | `tokens/` (design tokens) and the repo-wide rule tests: no red, tokens, contrast, class names |
| `src/components/shell/`, `ui/`, `<page>/` | The header and nav; shared blocks (server components, CSS modules); page-only blocks |
| `e2e/` | Browser tests, one spec per area, and their helpers |
| `scripts/` | Dev loop, page check, RTL lint, API type generator (tests in `*.test.mjs`) |
| `AGENTS.md` | Written by `next dev`; committed as written, never edited |

- `client.ts`: every call has a 5 s budget, body included; any failure, a timeout too, is an `ApiError`; a 404 gives `null`.

## Design tokens (D87)

- `palette.css` holds the hex ramps (base at 500, blue-950 the header navy); `colors.css` the **roles**, and only it reads the palette, so a dark theme would redefine it alone.
- **To add a colour:** give a new meaning a new role in `colors.css` and add its pair to `contrast.test.ts` (4.5:1 text; 3:1 disabled text, borders, focus). Never a hex, a colour word or a palette name in a component.
- **Why the palette stays hex:** `no-red.test.ts` cannot parse `oklch()`. The one red is the red card (D98): the test fails on a second literal, role or reader.
- **Viewports:** custom properties do not work in `@media`: write the rem value, a test checks it equals a `--viewport-*` token. The two margin widths are for blocks in the page's free margin only (D107).

## Site shell (D71, D73)

A header only (footer: T16); what the reader sees: `pages.md`. One header DOM serves both layouts.

- **Menu:** defined only in `lib/nav.ts`; it drives the desktop panels and the phone drawer. An entry with `href: null` is a page not built: grey text with a screen-reader "(בקרוב)", never an `<a>`. To mark a page built, set its `href` from `routes.links`.
- **Seasons in the menu:** `app/layout.tsx` calls `connection()` first, outside any try, or `next build` prerenders the grey-only menu. A failed load leaves only "כל העונות". Pages render per request (T18).
- **Sticky header (D120):** it keeps its full room in the page, so nothing moves; `--header-stuck` (on the root) is how much stays, and `scroll-padding` reads it so jumps and focus clear the header. Without scripts it is 0 and the header scrolls away.
- **Menus** are native `<details name="site-nav">`: they work without JavaScript, and on a phone `@media (scripting: none)` shows the nav inline.
- **Breakpoint 75rem** (desktop at or above, phone layout below, tablets included) is written in two CSS files and `DESKTOP_QUERY`, kept equal by a test. Re-measure it if the font or the menu labels change.
- **Font:** Assistant (D73); `pnpm build` needs the network (Google Fonts).
- **Symbol:** the owner's symbol without the letters, in a plain `<img alt="">` (D21). Its box is larger than the blue part needs: the star's yellow edge melts into the disc.

## The gate and the error pages (D108)

- **Gate:** `src/proxy.ts` asks `apiState()` (`/api/health`, 2 s) before every page, home included. `ok` passes. Otherwise it rewrites to `/unavailable` with status 503, `Retry-After: 60` and the request header `x-site-unavailable: down | contract`; an incoming header is deleted first, so only the proxy can raise the page.
- **Why a proxy answers 503:** a page cannot: `error.tsx` gives 500 and an empty shell until scripts run, and only 401 / 403 / 404 have a fallback (Next 16.5.3). A rewrite gives real 503 HTML with scripts on or off.
- **Matcher:** every address except `/api/`, `/_next/` and files with an extension that `public/` or Next's metadata serve. Any other dot is a page address and gets the 503.
- **Contract:** `contract` when health answers `ok` with an `openapi_sha256` other than `OPENAPI_SHA256`; any difference counts, a hash has no order.
- **`/unavailable`** is a 404 without the header. `layout.tsx` skips the season lists when the header is there, so a hung API adds no second timeout.
- **`error.tsx` / `global-error.tsx`** show the same block when one endpoint fails while health is fine: status 500, blank until scripts run (accepted: rare).
- **Cost:** one health call per page view and prefetch (three for a season page); T18 revisits it. Timeouts: client 5 s, gate 2 s; a hung season page waits 10 s.

## Dev loop (D84)

`pnpm dev` from the repo root (a root `package.json` with only the script: no install, no `packageManager`, which would make pnpm write a root lockfile and Turbopack pick the root) runs `uv run mp-api serve` and `next dev`, one `ready` line with both URLs and the hashes; Ctrl+C stops both process trees.

- `--api-port N` / `--web-port N` (default 8000 / 3000; `API_INTERNAL_URL` follows the API port). `--low-memory`: `next build` with no API, then `next start`. `--sample`: serve `backend/.sample/` (D111, rebuilt at each start, never `data/`). `--then <script>`: low-memory, then `pnpm run <script>` in `frontend/` with `WEB_URL`, stops both, exits with its code.
- A held port stops the start and names its holder (current or stale API, web, a foreign PID). The loop never reuses or kills a server it did not start.
- Its own fresh API reporting another identity only warns (`openapi.json` out of date). A hard kill can leave servers; the next run names the held ports.

## Browser tests (T17, D124, D125)

`pnpm dev --sample --then e2e` (repo root) is the one command, locally and in CI. It runs on the sample, not `data/`, so T32 moves no test (D111). Playwright drives the installed Chrome; nothing is downloaded. Windows runs only `@smoke` (`e2e:smoke`): its point is the dev loop's processes (D86).

- **One spec** against servers left running: `pnpm dev --sample --low-memory`, then `pnpm e2e <spec>` from `frontend/` (`WEB_URL` is `127.0.0.1:3000`; for `next dev` use `localhost`). `e2e/global-setup.mjs` stops the run unless the API behind the web is the sample, on this checkout's contract (D85).
- **Each page task adds its spec file** (`conventions.md`). Games are found by wiki page, players through a lineup link, never by ID. `@smoke` only for what the dev loop must prove.
- **Hydration:** `header-frame.tsx` sets `data-hydrated` on `<html>`; a click or key waits for it. Geometry waits for fonts.
- **No picture comparisons:** Chrome and fonts differ per OS (158 on Ubuntu, 159 on Windows); tests assert rules (boxes, scroll, visibility). RTL overflow goes left: compare `left` / `right`.
- Prove a new test by breaking its behaviour once on purpose; some breaks pass unseen (below).

**Not guarded** (by hand, or no page yet):

- Committed-data pages (Zahavi, Sharp, Sokolov, the 14 badges, 1937/38, the 1930s): `page-check` at T32. The weight budget (`--max-kb`: 25 player, 21 season) is T18's and T32's (`roadmap-notes.md`).
- The 503 page (API stopped, hung, other contract), Ctrl+C on the dev loop, a real phone, a screen reader, non-Chrome.
- Text geometry: a name split mid-word, the trophy alone on a line, the long hero name and its pill, text past a card's edge, the staff-card forms, the corner badge, the open panel's height, the 96rem pill, the progress line, one line at 1536, phone previous / next cards at 44px.
- The hero top row's minimum height under the disc: the sample's texts are too short to reach it.
- Timeline: a card opening to the other side or shifted sideways (no sample card needs it); hover opening on a laptop.
- Contents on a phone with the games section closed (the page cannot scroll); a games link in a new tab; click and hold of the mark.
- A player page's view after Back (open seasons and place are tested); print of closed seasons.
- Axe with every section closed on three seasons only; the table hint at 48rem (the sample has none); basketball's sticky column at 390 on real data (a column is injected).
- The boxscore parts `pages.md` lists as not proved; the player table's inside scroll and a jump to גביע on real phones.

## Page check (D118, D125)

`node scripts/page-check.mjs --out=C:/tmp/shots home players/12` is the quick look at **any** running site, the owner's committed data included, where the browser tests cannot go. Playwright's `chromium`, the installed Chrome.

- Per page and width: status (`--status=N`), page errors, sideways scroll, one `h1`, repeated ids, axe (WCAG 2.1 A and AA). `--max-kb=N` fails a page whose gzipped HTML is over N KB.
- `--widths=390,1280` (default; under 768 a phone), `--out` for pictures. `WEB_URL` names the site (`localhost` for `next dev`). Paths go without the first slash; `home` is `/`.
- A one-off script imports `chromium` from `@playwright/test`; no other harness.

## Rules

- Server components call FastAPI at `API_INTERNAL_URL` (`127.0.0.1:8000`, not `localhost`, on Windows) through the one `no-store` client; `/api/*` on the Next server is rewritten there. The build bakes it into that rewrite while pages read it at run time: set the same value for both.
- Under `pnpm dev`, open `localhost`, not `127.0.0.1`: hydration fails there.

## Known limits

- `notFound()` returns 404 + `noindex` with Next's error shell; the Hebrew UI is client-rendered. Fix comes with caching (D68).
- Page limits (folding state on `bfcacheId`, Back to a `#` link, slow first render in dev): `pages.md`.
