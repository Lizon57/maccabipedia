# Front end (`frontend/`)

Status: current. A standalone pnpm project beside `backend/` (D67); commands run from `frontend/`. What each page shows and why: `pages.md`. Rules (no red, tokens, URLs, class names, dates): `conventions.md`.

## Stack

Next (App Router, Turbopack), React, TypeScript (strict, `noUncheckedIndexedAccess`), Biome, Vitest, pnpm, Node 24. Exact versions are in `package.json`; `pnpm-workspace.yaml` holds the 3-day `minimumReleaseAge`, `saveExact` and the one exact-version security exception for Next (D67, `stack.md`).

## Commands

| Command | Does |
|---|---|
| `pnpm dev` / `build` / `start` | Next on port 3000; `build` needs no API |
| `pnpm dev` at the repo root | The dev loop (below): API and web together |
| `pnpm check` | The gate: `lint`, `api:types:check`, `typecheck`, `test` |
| `pnpm lint` | Biome with `--error-on-warnings`, plus `scripts/check-rtl.mjs` (fails on left / right CSS; `rtl-ok` marks an exception) |
| `pnpm test` | Vitest (`src/**/*.test.ts`, `scripts/**/*.test.mjs`); `vitest.setup.ts` mocks `next/navigation` (`useRouter` throws outside Next), a trap for every render test; test files share workers (`conventions.md`, Tests) |
| `pnpm api:types` / `api:types:check` | Regenerate / verify `src/lib/api/schema.gen.ts` (the types and `OPENAPI_SHA256`) from `../backend/openapi.json`. After an API schema change: `uv run mp-api openapi` in `backend/`, then `pnpm api:types`; until both, the gate answers 503 |
| `node scripts/page-check.mjs <page>...` | Look at pages of the running site in a real browser ("Page check") |
| `pnpm smoke` | Check the running web (`WEB_URL`): its first check fails if the API behind it serves other data or contract than this checkout |

## Structure

| Path | What |
|---|---|
| `src/app/` | Routes. `layout.tsx` owns the skip link, the header and one full-width `<main>`: pages never add their own `<main>` and put content in `PageColumn`. The error pages: "The gate" |
| `src/lib/api/` | `schema.gen.ts` (generated, committed, never edited), `types.ts` (aliases), `client.ts` (the one server-side `no-store` client, D68), `health.ts`, `gate.ts`, `base-url.ts` |
| `src/proxy.ts` | The gate (D108) |
| `src/lib/` | Flat shared helpers: `routes.ts` (the URL table, D74: flip `BUILT.<kind>` when a page lands), `params.ts` (path-param parsers), `labels.ts` (Hebrew labels, exhaustive over the API enums), `format.ts`, `today.ts`, `nav.ts` (the one menu definition) |
| `src/lib/<page>/` | A page's view-models, as data, with their tests (D91); `lib/` never imports `components/` |
| `src/styles/` | `tokens/` (design tokens) and the repo-wide rule tests: no red, tokens, contrast, class names |
| `src/components/shell/`, `ui/`, `<page>/` | The header and nav; shared blocks (server components, CSS modules); page-only blocks |
| `public/` | The Maccabi symbol (header disc), the slim phone header's logo |
| `scripts/` | Dev loop, smoke, page check, RTL lint, API type generator (tests in `*.test.mjs`) |
| `AGENTS.md` | Written by `next dev`; committed as written, never edited |

- `client.ts` starts with `import "server-only"` so a client component that reaches it fails the build (D108; Vitest aliases it). Every call has a 5 s budget, body included; any failure, a timeout too, is an `ApiError`; a 404 gives `null`.

## Design tokens (D87)

- One section per file in `src/styles/tokens/`; `tokens.css` only imports them, in a fixed order.
- `palette.css` holds hex ramps (blue, yellow, cool gray, base at 500, blue-950 the header navy) plus white and black. `colors.css` holds the **roles** (`--color-bg/fg/border-*`, light and `inverse`, focus, scrim, result). Only `colors.css` reads the palette; a dark theme would redefine it alone.
- **To add a colour:** give a new meaning a new role in `colors.css` and add its pair to `contrast.test.ts` (4.5:1 text; 3:1 disabled text, borders, focus). Never a hex, a colour word or a palette name in a component.
- **Why the palette stays hex:** `no-red.test.ts` cannot parse `oklch()`. The one red is the red card (D98): `--card-red` in `palette.css`, `--color-card-red` the only role on it, read only by the card icon; the test fails on a second literal, role or reader.
- **Viewports:** `--viewport-*` tokens, because custom properties do not work in `@media`: write the rem value and a test checks it equals a token. The two margin widths are for blocks in the page's free margin only (D107).

## Site shell (D71, D73)

A header only; the footer comes back in T16. What the reader sees: `pages.md`. One header DOM serves both layouts.

- **Menu:** defined only in `lib/nav.ts`; it drives the desktop panels and the phone drawer. An entry with `href: null` is a page not built: grey text with a screen-reader "(בקרוב)", never an `<a>`. To mark a page built, set its `href` from `routes.links`.
- **Seasons in the menu:** each sport lists its latest seasons. `app/layout.tsx` is `async` and calls `connection()` first, outside any try, or `next build` prerenders the grey-only menu. A failed load leaves only "כל העונות". Every page renders per request (caching: T18).
- **Sticky header (D120):** it keeps its full room in the page, so nothing moves; `--header-stuck` (on the root) is how much of it stays, and the root's `scroll-padding` reads it so jumps and focus clear the header. Without scripts it is 0 and the header scrolls away. Rules in `lib/header-scroll.ts`.
- **Menus** are native `<details name="site-nav">`, enhanced by `site-nav.tsx`; they work without JavaScript, and on a phone `@media (scripting: none)` shows the nav inline.
- **Breakpoint 75rem** (desktop at or above, phone layout below, tablets included) is written in two CSS files and `DESKTOP_QUERY`; `breakpoint.test.ts` fails if they differ. Re-measure it if the font or the menu labels change.
- **Font:** Assistant (`src/app/font.ts`, D73). `pnpm build` needs network access to Google Fonts.
- **Symbol:** `public/maccabi-symbol.svg`, the owner's symbol without the letters, in a plain `<img alt="">` (D21). Its box is larger than the blue part needs: the star's yellow edge melts into the yellow disc.

## The gate and the error pages (D108)

- **Gate:** `src/proxy.ts` asks `apiState()` (`/api/health`, 2 s) before every page, home included. `ok` passes. Otherwise it rewrites to `/unavailable` with status 503, `Retry-After: 60` and the request header `x-site-unavailable: down | contract`; an incoming header is deleted first, so only the proxy can raise the page.
- **Why a proxy answers 503:** a page cannot. `error.tsx` gives 500 and an empty shell until scripts run, and only 401 / 403 / 404 have a fallback (proved on Next 16.5.3). A rewrite from the proxy gives real 503 HTML with scripts on or off.
- **Matcher:** every address except `/api/`, `/_next/` and a last segment with an extension that `public/` or Next's metadata files serve. Any other dot is a page address and gets the 503.
- **Contract:** `contract` when health answers `ok` with an `openapi_sha256` other than `OPENAPI_SHA256`; any difference counts, a hash has no order. The log names both hashes and the fix.
- **`/unavailable`** is a 404 without the header. `layout.tsx` skips the season lists when the header is there, so a hung API adds no second timeout. In development only, one more line says why.
- **`error.tsx` / `global-error.tsx`** show the same block when one endpoint fails while health is fine: status 500, blank until scripts run (accepted: rare; rendering it normally would answer 200).
- **Cost:** one local health call per page view and per prefetch (three for a season page). T18 revisits it: serve a cached page while the API is down, `data_version` as the key.
- **Timeouts:** client 5 s, gate 2 s; a hung season page waits up to 10 s.

## Dev loop (D84)

`pnpm dev` from the repo root (a root `package.json` with only the script: no install, no `packageManager`, which would make pnpm write a root lockfile and Turbopack pick the root) runs `scripts/dev-loop.mjs`: `uv run mp-api serve` and `next dev`, output prefixed `[api]` / `[web]`, one `ready` line with both URLs and the data and contract hashes; Ctrl+C stops both process trees.

- `--api-port N` / `--web-port N` (default 8000 / 3000; `API_INTERNAL_URL` follows the API port). `--low-memory`: `next build` with no API, then `next start`. `--then <script>`: low-memory, then `pnpm run <script>` in `frontend/` with `WEB_URL`, stops both, exits with its code.
- A held port stops the start (exit 1) and names what holds it: current API, stale API, MaccabiPedia web, or a foreign program with its PID. The loop never reuses or kills a server it did not start.
- Its own fresh API reporting another identity only warns (`openapi.json` out of date), so a contract edit in progress still runs.
- A hard kill can leave servers; the next run names the held ports.

## Page check (D118)

`node scripts/page-check.mjs --out=C:/tmp/shots home players/12 football/seasons/2021-22` opens each page in the installed Chrome or Edge (`CHROME_PATH` for another) at each width and prints `ok` or `FAIL` with the reasons.

- Checks: HTTP status (`--status=404`), errors in the page, sideways scroll and the widest element, one `h1`, repeated ids, and links, buttons, fields and pictures with no name. Not an accessibility audit: axe comes with T17.
- `--widths=390,1280` (default; under 768 it acts as a phone), `--out` for full-page pictures. `WEB_URL` names the site: use `localhost`, not `127.0.0.1`, where `next dev` blocks its own scripts.
- Page paths go without the first slash; `home` is `/`.
- For clicks, keys or no JavaScript, import `openBrowser` from `scripts/browser.mjs`; do not write another harness.

## Rules

- Server components call FastAPI at `API_INTERNAL_URL` (default `http://127.0.0.1:8000`; `127.0.0.1`, not `localhost`, on Windows) through the one `no-store` client; `/api/*` on the Next server is rewritten there. The build bakes `API_INTERNAL_URL` into that rewrite while pages read it at run time: set the same value for both.
- Under `pnpm dev`, open `localhost:<port>`, not `127.0.0.1`: hydration fails there.

## Known limits

- `notFound()` returns 404 + `noindex` with Next's error shell; the Hebrew UI is client-rendered. Fix comes with caching (D68).
- pnpm prints "1 peer dependency has issues: typescript" (`openapi-typescript` wants TS 5): expected.
- Page limits (folding state on `bfcacheId`, Back to a `#` link, slow first render in dev): `pages.md`.
