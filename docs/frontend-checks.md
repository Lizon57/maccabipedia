# Front-end checks

## Dev loop (D84)

`pnpm dev` from the repo root (no `packageManager` in its `package.json`, or Turbopack picks the root) runs `mp-api serve --docs` and `next dev`; Ctrl+C stops both. Flags: `frontend/CLAUDE.md`. Any web port but 3000 builds in `.next-agents` (T107).

**The API restarts itself** (plain `pnpm dev` only) 2 s after `backend/src/**/*.py` changes; new data it loads itself (`api.md`); one that is down is restarted by a build. A changed contract first rewrites `openapi.json` and the types. **By hand:** `pyproject.toml`, `uv.lock`, the sample's code.

## Gate (T102)

`pnpm gate` (repo root): back end beside `pnpm check`, then the speed check, then browser tests; each only if all before passed. Logs: `.gate/`.

- **Skips each step whose files already passed** (`SKIPS` in `gate.mjs`; docs and rules never count). `--force` runs all. Files changed during a run fail it.
- **The verdict is the last `gate:` line:** `PASSED` or `FAILED (<step>)`; pnpm adds a line under a failure.
- **Refuses** while another gate runs or its ports 8100 or 3100 are held: stop your own server first.

## Browser tests (T17, D124, D125)

`pnpm dev --sample --then e2e` (repo root), on the sample, not `data/` (D111). CI runs them all in two halves (`e2e:1of2`, `e2e:2of2`, D192); Windows only `@smoke`, for the dev loop's processes (D86).

- **One spec** against running servers: `pnpm dev --sample` on 8100 and 3100, then `pnpm e2e <spec>` from `frontend/` (never on `127.0.0.1`: `next dev` blocks it). `global-setup.mjs` stops the run unless the API behind the web is the sample, on this checkout's contract (D85).
- **`outage.spec.ts`** (skipped unless the site is a production build): a second `next start` behind a stand-in API; waits out the gate's 1 s and 5 s memories.
- **`large-text.spec.ts`:** font set by CDP `Page.setFontSizes`; `html { font-size }` does not move `@media`.
- **`e2e/targets.ts`** is the one list of pages: a new page type adds its line.

**Not guarded:** a real phone, screen reader, non-Chrome, text geometry.

## Page check (D118, D125)

`node scripts/page-check.mjs --out=C:/tmp/shots home players/12`, on **any** running site: status, axe and the rules of `scripts/sound-page.mjs`, which the browser tests share; a new rule goes there.

## Speed check and weight (T76, D158, D159)

- **`pnpm dev --then speed`** (repo root): production build, pages of the committed data on a simulated slow phone (CPU 4x, 1.6 Mbps, 150 ms; pixel ratio 3), first and repeat visit; 2 minutes, **run alone**. Limits: `page-limits.mjs`. Layout shift is seen without scrolling only; times are printed, not limited (they jump 2 to 3 times), but an LCP that is late twice.
- **Photo cost:** the gate has no picture address. A task that adds or moves pictures runs `pnpm dev --then speed` (it reads `.env.local`) before the owner sees them.
- **`e2e/weight.spec.ts`** (gate, CI): script and style KB, picture header.
- **Picture cache:** 30 days plus `stale-while-revalidate`, only the root files of `public/` (the others: `pictures.md`). **Trap:** a rule by ending alone also kept a missing `/songs/x.webp` (404) 30 days.

## Page size (T84, D167, D169)

- **`pnpm dev --then season-size`** (repo root, 6 to 9 s): every season page of the committed data over 40 KB gzipped fails. Opponent and player pages: the same limit, held by the speed check (`HTML_KB`, `page-limits.mjs`). Run after `mp-data build`, with the speed check, and by `season-size.yml` on data pushes.
- **A season's games, squad and leaders (T84, T150), and the career's numbers (T130), are sent once, as small data** to a client block: Next sends each server block twice (HTML and flight data); every tab stays in the HTML. Only while no heavy page's first visit gets heavier (D204): the season's numbers were **reverted** (0.6 KB more). A client file imports types only from the model.

