# New MaccabiPedia — Claude Code guide

The from-scratch rebuild of www.maccabipedia.co.il (replacing MediaWiki), built one task
at a time. To pick a task, read `docs/roadmap.md`. To work on one, read its notes, when it has
any (`docs/roadmap/T<nn>.md`), and the docs it touches (`docs/README.md` is the index); an agent reads what
its own file says. Search the rest, `docs/decisions.md` included (a decision is the row `| D<n> |`), never whole.

## Workflow (D54, D189)

The team is the agents in `.claude/agents/`: `product-manager`, `tech-lead`,
`junior-developer-1`, `junior-developer-2`, `code-reviewer`, `docs-maintainer`.
"The user" below is the project owner, who picks and approves tasks.

**Agents never talk to each other.** The main session runs every step: it starts each
agent, passes the task file and messages between them, and resumes the same agent
(`SendMessage`) for its follow-ups. An agent with a question stops and reports it. The
user gets questions **in one message**, each with a recommended default, while whatever
does not depend on the answer goes on.

**The team follows the size (D117, D189).**

| Effort | Task file | Builds | Reviews |
|---|---|---|---|
| S | `TEMPLATE-S.md`, by the main session; shown to the user, no approval | The main session | `code-reviewer` |
| M | `TEMPLATE.md`, by its owner; plan approved | One developer | `code-reviewer` |
| L | as M | Two developers, never on the same file | `code-reviewer`, `tech-lead`, and `product-manager` on a product task |

The plan may ask for the full team on an M task, with the reason (it rewrites stored data,
or changes the API contract for several pages).

1. **The user picks** a task from `docs/roadmap.md` (7 to 12 open). Small tasks on the same
   pages are then proposed together: one build, one review, one gate.
2. **Look first.** What the reader will see is settled before building: one picture (phone
   and desktop) or one question to the user. Mockups start from the live wiki page.
3. **Task file** in `docs/tasks/`. On M and L the tech lead adds the plan, and **nothing is
   built before the user approves it**.
4. **Build.** When back end and front end both change, the API field is agreed and generated
   first, then both are built at once. A data task runs `mp-data build` and
   `tests/test_real_data.py` right after its back-end part. **A visible change is shown to the
   user before the review starts:** pictures at 390 and 1280; what they ask to change is built first.
5. **One joint review:** all reviewers at once, on the same code and pictures, merged into
   **one list**. The brief is only the task ID, changed files, pictures folder and
   definition of done, never the builder's reasoning. On an L task, or an M task with both
   sides, a finished part may be reviewed while the rest is built; same list.
6. **One fix round.** Each finding goes to whoever owns that code; one that is no bug, breaks
   no rule and changes nothing the reader sees is noted, not fixed. Its reviewer rechecks
   **only the lines changed for it**. A kind of finding seen twice becomes a lint rule or test.
7. **Gate and docs, side by side,** once the review approves: the main session runs
   `pnpm gate` on the final code, the docs maintainer updates `docs/`.
8. **The user is told** the task is ready, with a suggested commit message.
9. **`/task-finish`** (only the user runs it) closes the task, and refills the roadmap and
   reviews the code base's health when due (`.claude/skills/task-finish/SKILL.md`).
10. **Push** only when the user says so (Commits, below).

**Checks are as big as the change (D117).**
- While building and fixing, run only the tests of the files you changed; the gate is step 7's.
- A fix is proved where it changed: that test, or that page at the widths it touches. A fix to a
  width, a wrap or a height is looked at on four widths before the recheck:
  `page-check.mjs --widths=320,390,768,1280`.
- A check of over 5 minutes, the gate apart, must be in the approved plan; if one turns out to
  be needed later, ask first.
- Pages are checked by the browser tests of their spec file and, on the committed data, with
  `page-check.mjs` (commands below). Do not write another harness; a one-off browser script
  imports `chromium` from `@playwright/test`.
- Run a long command in the background and wait for its notice (`Yield`), not with `sleep`.
- **Never stop the owner's site** (:3000, :8000). Your own servers use
  `--api-port 8100 --web-port 3100` with `--low-memory` or `--then`: Next allows one `next dev`
  per folder, and it is the owner's. Never two builds at once.

A reviewer who rejects the same task 3 times stops the loop and the question goes to the
user. Approvals and rejections are logged in the task file, and its status line is kept
current.

## Ground rules

- **The wiki is read, never written.** Scripts here only read the live wiki (Cargo,
  `api.php`). Nothing in this repo edits www.maccabipedia.co.il.
- **No sync yet** (D51). Exports are re-runnable snapshots; every record keeps the wiki's
  `_pageName` and `_pageID` so a later sync can match it.
- **Grow the schema** (D52): `docs/schema/` is the target design; build only what the
  current task needs, and record any change from the design in `decisions.md`.

## Where the wiki knowledge lives

The wiki bot repository is at `C:\dev\maccabipedia github\maccabipedia` (added as a
working directory). Its `.claude/` folder holds what is known about the live wiki; read
the relevant file before touching that area:

| File | About |
|---|---|
| `maccabipedia_structure_knowledge.md` | Namespaces, page titles, Cargo tables and how to query them (§5, §15) |
| `maccabipedia_data_edge_cases.md` | Data traps: quotes, `לא ידוע`, number 0, penalties, duplicates |
| `maccabistats_knowledge.md` | The `maccabistats` package (football stats) |
| `season_pages.md`, `season_page_tables.md` | How season pages are built today |

Never edit that repository from here.

## Cargo, the lessons that matter here

- Endpoint: `https://www.maccabipedia.co.il/index.php?title=Special:CargoExport&format=json`
  (flat JSON, allows `_pageName`, `_pageID`). Field lists:
  `api.php?action=cargofields&table=<table>&format=json`.
- **Check every response**: status 200 and `application/json`; Cargo returns an HTML error
  page on failure. Log the raw body when it fails.
- **Values come back HTML-escaped** (`בית&quot;ר`): decode them once, in one place.
- `Opponent` and `Stadium` in the games tables are **normalised** (quotes and gershayim
  stripped), so they are often redirects, not page titles (structure knowledge §15).
- `Technical`, `ResultOpt` and similar integers have their own encodings: measure the
  values before trusting them.
- Send a generic User-Agent (`maccabipedia-new-site-exporter/<version>`), keep requests
  sequential and paged, and cache raw responses on disk.

## Layout

| Path | What |
|---|---|
| `.claude/agents/` | The team (see Workflow) |
| `docs/` | Roadmap and its notes, task files, decisions, architecture, stack, data pipeline, API, front end, pages (what each page shows), games, features, target schema (partly tracked: see `.gitignore`) |
| `docs/conventions.md` | The standing rules, imported above |
| `frontend/` | The Next.js app (pnpm): site shell, game, season, player, players portal, opponent, song and titles pages, shared UI blocks, generated API types, RTL and no-red checks, browser tests in `e2e/` (`docs/frontend.md`, `docs/frontend-checks.md`; what each page shows: `docs/pages/`, a file per page) |
| `backend/` | The Python project (uv): `mp-data` pipeline and the read API `mp-api` (`docs/data-pipeline.md`, `docs/data-sources.md` for the `api.php` sources and how to add one, `docs/api.md`) |
| `.github/workflows/` | CI, one file per job by path: `backend.yml`, `frontend.yml`, `e2e.yml`, `e2e-windows.yml` (also weekly), `season-size.yml` (data pushes); a docs-only push starts nothing (D86, D123, D192) |
| `.github/dependabot.yml` | Dependabot: weekly dependency PRs for `frontend`, `backend` and the workflows (D92) |
| `data/` | Committed raw Cargo snapshot, ID registry (`ids.json`) and static JSON: the whole wiki, 8,729 games. After a change in `backend/.../dataset/` run `mp-data build` and commit the result (`docs/data-pipeline.md`) |

Environment, both servers: `LOG_FORMAT=json|text` (JSON; text under `pnpm dev`), `LOG_LEVEL` (`info`); logs on stdout (`docs/architecture.md`).

Commands, from `backend/` (the data folder of every `mp-data` and `mp-api` command is `--data-dir`, else `$MP_DATA_DIR`, else the checkout's `data/`):

| Command | Does |
|---|---|
| `uv run mp-data export [--refresh \| --only season-tables \| items \| albums \| squads] [--accept-fall]` | Fetch the raw Cargo snapshot, every season of the wiki (about 30 minutes; a rerun fetches only what is missing); `--only season-tables` fetches just the season tables (about 8 requests), `--only items` just the item files (64 requests, about 83 s), `--only albums` the sticker and photo category counts (41 requests, about a minute), `--only squads` the current squads (1 request); may write into the repo's `data/`; stops on a short answer from the wiki (fewer games or titles, a smaller file) unless `--accept-fall` |
| `uv run mp-data build [--accept-fall]` | Raw snapshot to `data/static/` and `data/ids.json`, checked before it replaces the old data; `--accept-fall` lets a real fall through: games, lineups, season-page captains, staff, tables, items |
| `uv run mp-data --data-dir <dir> build --dry-run` | Build listing every refusal in `<dir>/refusals.txt`, only outside the repo |
| `uv run mp-data check` | Validate `data/static/` |
| `uv run mp-api serve [--data-dir PATH] [--host H] [--port N] [--docs]` | Serve the read API from the data folder's `static/` (default `127.0.0.1:8000`; `--docs` also serves `/docs`, `/redoc`, `/openapi.json`) |
| `uv run mp-api openapi [--check]` | Write `backend/openapi.json`; with `--check`, fail if it is out of date |
| `uv run ruff check . && uv run ruff format --check . && uv run mypy && uv run pytest -n 6 --dist loadgroup` | Quality gate (about 45 s; a single test file is faster without `-n`) |

From `frontend/` (pnpm; `docs/frontend.md`):

| Command | Does |
|---|---|
| `pnpm gate [--force]` (from the **repo root**) | The final checks: both quality gates, browser tests, speed check, on ports 8100 and 3100; about 10 minutes; skips when nothing but docs changed since it last passed (`docs/frontend-checks.md`) |
| `pnpm docs-size` (from the **repo root**) | The docs over 80% of their size limit, and the longest decision row; fails over a limit, warns over 95% |
| `pnpm dev` / `pnpm build` / `pnpm start` | Next on port 3000 (the build needs no API) |
| `pnpm dev [--api-port N] [--web-port N] [--low-memory] [--sample] [--then <script>]` (from the **repo root**) | Dev loop: API and web together, held ports named, Ctrl+C stops both; `--sample` serves the test sample (`docs/frontend-checks.md`) |
| `pnpm dev --sample --then e2e` (from the **repo root**) | Browser tests (Playwright, installed Chrome) on the sample: the one command, locally and in CI; `e2e:smoke` runs only the `@smoke` subset (CI on Windows) |
| `pnpm e2e [<spec>]` | The browser tests against servers already running on the sample (`docs/frontend-checks.md`, Browser tests) |
| `pnpm check` | Quality gate: Biome + RTL lint, `api:types:check`, typecheck, Vitest |
| `pnpm lint` / `pnpm format` / `pnpm typecheck` / `pnpm test` | The parts of the gate |
| `pnpm api:types` / `pnpm api:types:check` | Regenerate / verify TS types from `backend/openapi.json` |
| `node scripts/page-check.mjs [--widths=390,1280] [--out=<folder>] [--max-kb=N] <page>...` | Check pages of any running site in Chrome (`WEB_URL`, default `http://localhost:3000`): status, errors, sideways scroll, axe, pictures, gzipped size; the way to look at the committed data (`docs/frontend-checks.md`) |
| `pnpm dev --then speed` (from the **repo root**) | Speed check: production build, about 19 pages on a simulated slow phone, first and repeat visit; fails over the KB and request limits of `scripts/page-limits.mjs`; about 2 minutes, run alone (`docs/frontend-checks.md`) |
| `pnpm dev --then season-size` (from the **repo root**) | Every season page of the committed data under 40 KB gzipped, 6 to 9 s; run after `mp-data build` (`docs/frontend-checks.md`) |
| `node scripts/song-stills.mjs` | By hand after an export, never CI or a build: fetches each song's first-video still into `frontend/public/songs/stills/` and rewrites the list of those held (`docs/frontend.md`) |

Grows with each task; keep this table current.

## Conventions

The standing rules (text, encoding, scripts, dependencies, names, UI, CSS incl. kebab-case
class names, docs, commits) are in `docs/conventions.md`, imported here so every session
loads them. Stack: `docs/stack.md`.

@docs/conventions.md

## Commits

**The main session commits and pushes only when the owner says push** (also as
`/task-finish push`), for that work only,
straight to `main`; agents never do. Afterwards it reads the GitHub runs (`gh run list`)
and reports any failure. `docs/` is partly git-ignored; `.gitignore` lists the tracked docs (the owner decides what to track).
