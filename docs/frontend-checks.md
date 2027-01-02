# Front-end checks

## Dev loop (D84)

`pnpm dev` from the repo root (no `packageManager` in its `package.json`, or Turbopack picks the root) runs `mp-api serve --docs` and `next dev`. Servers never meet (T167, `scripts/build-folder.mjs`): `--own` 3100, `--sample` 3200, builds (`--then`, `--low-memory`, the gate) 3300, each with its own build folder and `tsconfig`; never two of a kind.

**The API restarts itself** (not a built site) 2 s after back-end code changes, and loads new data itself (`api.md`); a build restarts one that is down. **By hand:** `pyproject.toml`, `uv.lock`, the sample.

## Gate (T102)

`pnpm gate venue pages` (repo root): back end, `pnpm check` and a built site side by side; on it page weight, then the browser files named or changed. GitHub runs the rest (D212). `--speed`: the health review's (D218); `--full`: that and every browser test.

- **`pages`, `large-text`, `focus`** open only the kinds of page the other names say; alone, all.
- **Skips what already passed** on the same files (`SKIPS` in `gate.mjs`: all a step reads; docs count for none, so the decision-number test always runs); `--force` does not. A file changed during a run fails it.
- **Refuses** while another gate or `--then` run holds 8300 or 3300. The task's two servers may stay up, but for `--speed` (its times).

## Browser tests (T17, D124, D125)

`pnpm dev --sample --then e2e` (repo root), on the sample, not `data/` (D111). CI: all, in two halves (D192), a failed test twice (D218); Windows only `@smoke` (D86).

- **One spec** on the standing sample: `pnpm dev --sample`, then `pnpm e2e <spec>` from `frontend/` (never on `127.0.0.1`: `next dev` blocks it). A run on other data or contract is stopped (D85).
- **`outage.spec.ts`** (production build only): its own web server and stand-in API; waits out the 1 s and 5 s memories.

**Not guarded:** a real phone, other browsers.

## Page check (D118, D125)

`node scripts/page-check.mjs --out=C:/tmp/shots home players/12`, **any** running site (a dev server: one page at a time, or it crashes): status, axe and `scripts/sound-page.mjs`, shared with the browser tests: a new rule goes there.

## Speed check and weight (T76, D158, D159)

- **`pnpm dev --then speed`** (repo root): built site, committed data, simulated slow phone (CPU 4x, 1.6 Mbps, 150 ms, ratio 3), first and repeat visit; 2 minutes, **run alone**. Limits: `page-limits.mjs`. Layout shift: without scrolling only. A time late again at the end fails.
- **Photo cost:** the gate has no picture address: a task that adds or moves pictures runs `--then speed` (reads `.env.local`) before the owner sees them.
- **`pnpm dev --sample --then weight`** (40 s; CI): each page's script and style KB against its cap (D223); picture header. **`pnpm dev --then counts`** (CI): the speed check's KB and requests, no times.
- **Picture cache:** 30 days plus `stale-while-revalidate`, only the root files of `public/` (the others: `pictures.md`). **Trap:** a rule by ending alone also kept a missing `/songs/x.webp` (404) 30 days.

## Page size (T84, D167, D169)

- **`pnpm dev --then season-size`** (9 s): every season page of the committed data over 40 KB gzipped fails. Opponent and player pages: the same limit, held by the speed check (`HTML_KB`). Run after `mp-data build`; `counts` and `speed` end with it.
- **A season's games, squad and leaders (T84, T150) and a career's numbers (T130) are sent once, as small data** to a client block (Next sends a server block twice: HTML and flight data); every tab stays in the HTML. Only if no heavy page's first visit gets heavier (D204): the season's numbers were **reverted** (0.6 KB more). A client file imports only types from the model.

