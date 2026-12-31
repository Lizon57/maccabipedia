# Front-end checks

## Dev loop (D84)

`pnpm dev` from the repo root (no `packageManager` in its `package.json`, or Turbopack picks the root) runs `mp-api serve --docs` and `next dev`. Servers never meet (T167, `scripts/build-folder.mjs`): `--own` 3100, `--sample` 3200, whatever builds (`--then`, `--low-memory`, the gate) 3300, each with its own build folder and `tsconfig`; never two of one kind.

**The API restarts itself** (not a built site) 2 s after `backend/src/**/*.py` changes; new data it loads itself (`api.md`); one that is down is restarted by a build. A changed contract first rewrites `openapi.json` and the types. **By hand:** `pyproject.toml`, `uv.lock`, the sample.

## Gate (T102)

`pnpm gate venue pages` (repo root): back end, `pnpm check` and one built site side by side; on it page weight, then the browser test files named or changed. GitHub runs the rest (D212). `--speed`: the health review's (D218); `--full`: that and every browser test.

- **`pages`, `large-text`, `focus`** open only the kinds of page the other names say; alone, all.
- **Skips what already passed** on the same files (`SKIPS` in `gate.mjs`; docs and rules never count); `--force` does not. A file changed during a run fails it.
- **Refuses** while another gate or `--then` run holds 8300 or 3300. The task's two servers stay up beside it, but for `--speed` (its times).

## Browser tests (T17, D124, D125)

`pnpm dev --sample --then e2e` (repo root), on the sample, not `data/` (D111). CI runs them all in two halves (`e2e:1of2`, `e2e:2of2`, D192), a failed test twice (D218); Windows only `@smoke` (D86).

- **One spec** on the standing sample: `pnpm dev --sample`, then `pnpm e2e <spec>` from `frontend/` (never on `127.0.0.1`: `next dev` blocks it). `global-setup.mjs` stops a run on other data or another contract (D85).
- **`outage.spec.ts`** (skipped unless the site is a production build): a second `next start` behind a stand-in API; waits out the gate's 1 s and 5 s memories.

**Not guarded:** a real phone, other browsers.

## Page check (D118, D125)

`node scripts/page-check.mjs --out=C:/tmp/shots home players/12`, on **any** running site (a dev server: one page at a time, or it crashes): status, axe and the rules of `scripts/sound-page.mjs`, which the browser tests share; a new rule goes there.

## Speed check and weight (T76, D158, D159)

- **`pnpm dev --then speed`** (repo root): production build, the committed data on a simulated slow phone (CPU 4x, 1.6 Mbps, 150 ms; pixel ratio 3), first and repeat visit; 2 minutes, **run alone**. Limits: `page-limits.mjs`. Layout shift: without scrolling only. Times are printed; a late or never quiet page is measured again after the others, and only that result fails it (T177).
- **Photo cost:** the gate has no picture address. A task that adds or moves pictures runs `pnpm dev --then speed` (it reads `.env.local`) before the owner sees them.
- **`pnpm dev --sample --then weight`** (40 s; CI): script and style KB (D216); picture header. **`pnpm dev --then counts`** (CI): the speed check's KB and requests, no times.
- **Picture cache:** 30 days plus `stale-while-revalidate`, only the root files of `public/` (the others: `pictures.md`). **Trap:** a rule by ending alone also kept a missing `/songs/x.webp` (404) 30 days.

## Page size (T84, D167, D169)

- **`pnpm dev --then season-size`** (9 s): every season page of the committed data over 40 KB gzipped fails. Opponent and player pages: the same limit, held by the speed check (`HTML_KB`). Run after `mp-data build`; `counts` and `speed` end with it.
- **A season's games, squad and leaders (T84, T150), and the career's numbers (T130), are sent once, as small data** to a client block: Next sends each server block twice (HTML and flight data); every tab stays in the HTML. Only while no heavy page's first visit gets heavier (D204): the season's numbers were **reverted** (0.6 KB more). A client file imports types only from the model.

