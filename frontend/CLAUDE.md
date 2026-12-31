@AGENTS.md

# Front end

The Next.js app (pnpm). How it is built: `docs/frontend.md`; what each page shows: `docs/pages/<page>.md`; checks: `docs/frontend-checks.md`. After an API schema change: `uv run mp-api openapi` in `backend/`, then `pnpm api:types`.

From the **repo root**:

| Command | Does |
|---|---|
| `pnpm dev [--own] [--sample] [--low-memory] [--then <script>]` | API and web together, Ctrl+C stops both. Plain is the owner's (3000); `--own` the real data (3100), `--sample` the test sample (3200), `--then` a run that stops, `--low-memory` a built site that stays up (3300): all may be up at once. `--api-port`, `--web-port`: others |
| `pnpm dev --sample --then e2e` | Every browser test (Playwright, installed Chrome); `e2e:smoke` only the `@smoke` ones, `e2e:1of2` / `e2e:2of2` a half |
| `pnpm dev --sample --then weight` | What each kind of page weighs in scripts and styles, how much it grew and its room (`frontend/scripts/page-weight.mjs`, D216); writes `page-record.json`, committed with the task; 40 seconds |
| `pnpm dev --then counts` | KB and requests of the speed check's pages, no times, then `season-size`; a minute |
| `pnpm dev --then speed` | Production build, about 22 pages on a simulated slow phone; fails over the limits of `frontend/scripts/page-limits.mjs`; about 2 minutes, run alone |
| `pnpm dev --then season-size` | Every season page of the committed data under 40 KB gzipped, 6 to 9 s; after `mp-data build` |
| `pnpm pictures upload\|get\|deploy` | The pictures' outside storage (`docs/pictures.md`) |

From `frontend/`:

| Command | Does |
|---|---|
| `pnpm check` | Quality gate, the root `scripts/` too: Biome + RTL lint, `api:types:check`, typecheck, Vitest |
| `pnpm lint` / `format` / `typecheck` / `test` | Its parts; Biome fails on warnings too, so a warning is fixed, never left |
| `pnpm e2e [<spec>]` | Browser tests on the standing sample server |
| `pnpm api:types` / `api:types:check` | Regenerate / verify the TS types from `backend/openapi.json` |
| `node scripts/page-check.mjs [--widths=390,1280] [--out=<folder>] [--max-kb=N] <page>...` | Pages of a running site in Chrome (`WEB_URL`, default our own server, `http://localhost:3100`): status, sound (`scripts/sound-page.mjs`), axe, pictures, size; the way to look at the committed data |
| `node scripts/song-stills.mjs` | By hand after an export, never in CI or a build: new first-video stills into `pictures/` (`docs/pictures.md`) |
| `pnpm build` / `pnpm start` | Next on port 3000 (the build needs no API) |
