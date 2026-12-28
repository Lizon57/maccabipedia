# Front-end checks

Running and checking the site. How it is built: `frontend.md`.

## Dev loop (D84)

`pnpm dev` from the repo root (no `packageManager` in its `package.json`, or Turbopack picks the root) runs `mp-api serve --docs` and `next dev`; Ctrl+C stops both. Flags: `frontend/CLAUDE.md`.

**The API restarts itself** (plain `pnpm dev`, not `--low-memory` or `--then`) 2 s after `backend/src/**/*.py` or the served `static/manifest.json` changes; a data build is waited for (2 minutes at most). A changed contract first rewrites `openapi.json` and the web's types. **By hand:** `pyproject.toml`, `uv.lock`, the sample's code.

## Gate (T102)

`pnpm gate` (repo root): back end beside `pnpm check`, then browser tests, then the speed check; the last two only if all before passed. Ports 8100 / 3100; logs in `.gate/`.

- **Skips** a tree that already passed (`docs/`, `.claude/`, every `CLAUDE.md` and root `*.md` do not count); `--force` runs it. A tree changed during the run gets no stamp and exits 1.
- **Refuses** while another gate runs, 8100 or 3100 is held, or a production site runs on :3000 (its builds would replace that site's files).

## Browser tests (T17, D124, D125)

`pnpm dev --sample --then e2e` (repo root) is the one command, on the sample, not `data/` (D111). CI runs them all in two halves (`e2e:1of2`, `e2e:2of2`, D192); Windows runs only `@smoke`, for the dev loop's processes (D86).

- **One spec** against running servers: `pnpm dev --sample --low-memory`, then `pnpm e2e <spec>` from `frontend/` (`WEB_URL`: `127.0.0.1:3000`, `localhost` for `next dev`). `global-setup.mjs` stops the run unless the API behind the web is the sample, on this checkout's contract (D85).
- **`outage.spec.ts`** (production build, else skipped): a second `next start` behind a stand-in API; waits out the gate's 1 s and 5 s memories.
- **`large-text.spec.ts`:** font set by CDP `Page.setFontSizes`; `html { font-size }` does not move `@media`. A new page type adds a line to its `TARGETS`.

**Not guarded:** a real phone, screen reader, non-Chrome, text geometry.

## Page check (D118, D125)

`node scripts/page-check.mjs --out=C:/tmp/shots home players/12` looks at **any** running site, the committed data included: per page and width status, errors, scroll, one `h1`, axe.

## Speed check and weight (T76, D158, D159)

- **`pnpm dev --then speed`** (repo root): production build, pages of the committed data (`page-limits.mjs`) on a simulated slow phone (CPU 4x, 1.6 Mbps, 150 ms; pixel ratio 3, as nearly every phone), first and repeat visit; 2 minutes, **run alone**. Limits: `page-limits.mjs`. Layout shift is seen without scrolling only; times are printed, not limited (they jump 2 to 3 times between runs), but an LCP that is late twice.
- **Tried and left out (T125):** `experimental.cssChunking: graph` (4 to 12 KB less CSS, 3 to 6 more files, first paint no better); song stills as WebP (15%).
- **`e2e/weight.spec.ts`** (gate, CI): script and style KB, picture header.
- **Picture cache:** 30 days plus `stale-while-revalidate`, only root files and `songs|players|titles/<folder>/<file>`. **Trap:** a rule by ending alone also kept a missing `/songs/x.webp` (404) 30 days.

## Page size (T84, D167, D169)

- **`pnpm dev --then season-size`** (repo root, 6 to 9 s): every season page of the committed data over 40 KB gzipped fails. Opponent and player pages have the same limit (`HTML_KB`, `page-limits.mjs`; the speed check fails over it). Run after `mp-data build`, with the speed check, and by `season-size.yml` on data pushes.
- **Games are sent once, as small data** to a client block: Next sends each server block twice (HTML and flight data); every tab stays in the HTML. Kept only while the first visit gets no heavier: the numbers the same way were **reverted** (HTML 1.3 KB less, first visit 0.6 KB more). A client file imports types only from the model.

