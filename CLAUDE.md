# New MaccabiPedia — Claude Code guide

The from-scratch rebuild of www.maccabipedia.co.il (replacing MediaWiki), built one task
at a time. Read `docs/README.md` first, then `docs/roadmap.md` (the tasks to pick from).
Every decision and its reason is in `docs/decisions.md`.

## Workflow (D54)

The team is the agents in `.claude/agents/`: `product-manager`, `tech-lead`,
`junior-developer-1`, `junior-developer-2`, `code-reviewer`, `docs-maintainer`.
"The user" below is the project owner, who picks tasks and makes every commit.

**Agents never talk to each other.** The main session runs every step: it starts each
agent, passes the task file and messages between them, and resumes the same agent
(`SendMessage`) for its follow-ups so it keeps its context. An agent with a question
stops and reports it; the main session takes it to whoever can answer.

1. **Roadmap.** `docs/roadmap.md` always holds 10 open tasks, proposed by the product
   manager (product tasks) and the tech lead (technical tasks the product manager need
   not know about). Each: up to 2 sentences, need (must / should / nice), effort (S/M/L),
   and a priority (1 = next) agreed between them. `/task-finish` refills and re-ranks it.
2. **The user picks** a task. Its owner (product manager or tech lead) runs it from here.
3. **Task file.** The owner writes `docs/tasks/T<nn>-<slug>.md` from
   `docs/tasks/TEMPLATE.md`: motivation, way to implement, pitfalls, scaling, definition
   of done, and anything else needed. **Keep it short:** about 100 lines including the
   plan, bullets over prose, no tables that tests already enforce (T23 is the model).
4. **Tech plan.** The tech lead adds the technical plan: how it is built, files, the team
   (below), who does what in what order, and the checks (below).
5. **The user approves the plan.** Nothing is implemented before that.
6. **Implementation.** The developers read the task file, ask the owner or the tech lead
   (through the main session) until nothing is unclear, then build and test their parts.
7. **One joint review** when the building is done: every reviewer of the task starts at the
   same time, on the same code and the same pictures, and the main session merges their
   findings into **one list**. Never one reviewer after another.
8. **One fix round.** Each finding goes to the developer who owns that code. A finding that
   is no bug, breaks no rule and changes nothing the reader sees is noted, not fixed. Then whoever
   raised a finding rechecks **only the lines changed for it**, and approves.
9. **Gate.** The main session runs both full quality gates once, on the final code.
10. **Docs.** Only after the review approves, the docs maintainer updates `docs/`.
11. **The main session tells the user** the task is ready, with a suggested commit message.
12. **`/task-finish`** (the user runs it once they approve the task): checks the task is
    closed everywhere, removes leftovers, and has the tech lead and product manager refill
    the roadmap to 10 and agree its priority order. The project is then at point zero,
    ready for the next task (`.claude/skills/task-finish/SKILL.md`).

**The team follows the size (D117).**

| Effort | Builds | Reviews |
|---|---|---|
| S, M | One developer | `code-reviewer`, who also checks the definition of done and the pictures |
| L | Two developers, never on the same file | `code-reviewer`, `tech-lead` and, on a product task, `product-manager` |

The plan may ask for the full team on an S or M task, with the reason (it rewrites stored
data, or changes the API contract for several pages).

**Checks are as big as the change (D117).**
- While building and fixing, run only the tests of the files you changed. The full gates are
  step 9's; nobody else runs them.
- A fix is proved where it changed: that test, or that page at the widths it touches. A
  finding does not reopen a proof of the whole site or the whole wiki.
- A check of over 5 minutes must be written in the plan the user approved. If one turns out
  to be needed later, stop and ask through the main session.
- Pages are checked by the browser tests of their spec file (`frontend/e2e/`, `pnpm dev --sample --then e2e`) and, on the committed data, with `frontend/scripts/page-check.mjs`; a one-off browser script imports `chromium` from `@playwright/test`. Do not write another harness.
- Run a long command in the background and wait for its notice (`Yield`), not with `sleep`.

**Health review, every 3 finished tasks.** When 3 tasks have been finished since the last review (`docs/roadmap.md` notes the last one), `/task-finish` has the tech lead step back from the task and review the whole code base: does the file structure still fit, does the design system (tokens, shared components, CSS conventions) need work, and is the code ready for the next tasks at scale (the whole wiki, Postgres)? Each finding becomes a tech task on the roadmap, a decision, or is dropped with a reason; nothing is fixed outside a task.

Any reviewer who rejects the same task 3 times stops the loop and the question goes to
the user. Every approval and rejection is logged at the end of the task file, and the
task's status line is kept current: `described → planned → plan approved → in progress
→ review → documented`.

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
| `.github/workflows/` | CI, one file per job by path: `backend.yml`, `frontend.yml`, `e2e.yml`, `e2e-windows.yml` (also weekly), `season-size.yml` (data pushes); a docs-only push starts nothing (D86, D123) |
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
| `pnpm dev` / `pnpm build` / `pnpm start` | Next on port 3000 (the build needs no API) |
| `pnpm dev [--api-port N] [--web-port N] [--low-memory] [--sample] [--then <script>]` (from the **repo root**) | Dev loop: API and web together, held ports named, Ctrl+C stops both; `--sample` serves the test sample (`docs/frontend-checks.md`) |
| `pnpm dev --sample --then e2e` (from the **repo root**) | Browser tests (Playwright, installed Chrome) on the sample: the one command, locally and in CI; `e2e:smoke` runs only the `@smoke` subset (Windows CI) |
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

**Never commit or push: only the owner does.** Suggest a commit message when a task is
documented. `docs/` is partly git-ignored; `.gitignore` lists the tracked docs (the owner decides what to track).
