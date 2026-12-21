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
4. **Tech plan.** The tech lead adds the technical plan: how it is built, files, and the
   flow of the two juniors (who does what, in what order, what runs in parallel; never
   two juniors on the same file).
5. **The user approves the plan.** Nothing is implemented before that.
6. **Implementation.** The juniors read the task file, ask the owner or the tech lead
   (through the main session) until nothing is unclear, then build and test their parts.
7. **Code review** when both are done: bugs and conventions. A rejection goes to the
   junior who owns that code, who fixes it and sends it back for a recheck, until the
   reviewer approves.
8. **Tech lead approval**: was it done the best way? A rejection starts again from 6–7
   with the tech lead's findings.
9. **Owner approval** (the product manager, for product tasks): was the job done well?
   A rejection goes back the same way.
10. **Docs.** Only after the owner approves, the docs maintainer updates `docs/`.
11. **The main session tells the user** the task is ready, with a suggested commit message.
12. **`/task-finish`** (the user runs it once they approve the task): checks the task is
    closed everywhere, removes leftovers, and has the tech lead and product manager refill
    the roadmap to 10 and agree its priority order. The project is then at point zero,
    ready for the next task (`.claude/skills/task-finish/SKILL.md`).

**Health review, every 3 finished tasks.** When 3 tasks have been finished since the last review (`docs/roadmap.md` notes the last one), `/task-finish` has the tech lead step back from the task and review the whole code base: does the file structure still fit, does the design system (tokens, shared components, CSS conventions) need work, and is the code ready for the next tasks at scale (the whole wiki, Postgres)? Each finding becomes a tech task on the roadmap, a decision, or is dropped with a reason; nothing is fixed outside a task.

Any reviewer who rejects the same task 3 times stops the loop and the question goes to
the user. Every approval and rejection is logged at the end of the task file, and the
task's status line is kept current: `described → planned → plan approved → in progress
→ code review → tech lead review → owner review → documented`.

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
| `docs/` | Roadmap, task files, decisions, stack, data pipeline, games, features, target schema (partly tracked: see `.gitignore`) |
| `frontend/` | The Next.js app (pnpm): site shell, game page, shared UI blocks, generated API types, RTL and no-red checks (`docs/frontend.md`) |
| `backend/` | The Python project (uv): `mp-data` pipeline and the read API `mp-api` (`docs/data-pipeline.md`, `docs/api.md`) |
| `.github/workflows/ci.yml` | CI: `backend`, `frontend`, `e2e` jobs (D86) |
| `data/` | Committed raw Cargo snapshot, ID registry (`ids.json`) and static JSON |

Commands, from `backend/`:

| Command | Does |
|---|---|
| `uv run mp-data export [--refresh]` | Fetch the raw Cargo snapshot |
| `uv run mp-data build` | Raw snapshot to `data/static/` and `data/ids.json`, then check |
| `uv run mp-data check` | Validate `data/static/` |
| `uv run mp-api serve [--data-dir PATH] [--host H] [--port N]` | Serve the read API from `data/static/` (default `127.0.0.1:8000`) |
| `uv run mp-api openapi [--check]` | Write `backend/openapi.json`; with `--check`, fail if it is out of date |
| `uv run ruff check . && uv run ruff format --check . && uv run mypy && uv run pytest` | Quality gate |

From `frontend/` (pnpm; `docs/frontend.md`):

| Command | Does |
|---|---|
| `pnpm dev` / `pnpm build` / `pnpm start` | Next on port 3000 (the build needs no API) |
| `pnpm dev [--api-port N] [--web-port N] [--low-memory] [--then <script>]` (from the **repo root**) | Dev loop: API and web together, held ports named, Ctrl+C stops both (`docs/frontend.md`) |
| `pnpm check` | Quality gate: Biome + RTL lint, `api:types:check`, typecheck, Vitest |
| `pnpm lint` / `pnpm format` / `pnpm typecheck` / `pnpm test` | The parts of the gate |
| `pnpm api:types` / `pnpm api:types:check` | Regenerate / verify TS types from `backend/openapi.json` |
| `pnpm smoke` | Check the running web (`WEB_URL`, default :3000): the API behind it is this checkout's, the shell, the `/api` rewrite |

Grows with each task; keep this table current.

## Rules carried from the plan

- **Stack** (`docs/stack.md`): Python + FastAPI back end, Next.js + TypeScript front end,
  PostgreSQL later. Python always through `uv run …`; Node through `pnpm`.
- **Dependencies:** add a library only when building it ourselves would be large and
  risky; record each new one in `docs/decisions.md`. Versions pinned exactly.
- **Text:** the site's UI text is Hebrew; code, comments, commits and docs are English.
  Files with Hebrew are UTF-8 (no BOM in the repo; `utf-8-sig` only for files meant for Excel).
- **RTL:** CSS uses logical properties only (`margin-inline-start`, never `margin-left`).
- **Names:** never compare raw names; normalise them in one place (quotes ׳ ״ ’ ” `''`,
  HTML entities, `_` as space, NFC — D45).
- **Scripts:** never inline Python (`python -c`) or heredocs; write the script to a file
  (temporary ones in the session scratchpad), then run it.
- **Decisions:** a choice that changes the plan gets a row in `docs/decisions.md`, and the
  docs it touches are updated in the same commit.

## Commits

Conventional Commits with a scope: `type(scope): description`.
Scopes: `data`, `api`, `web`, `docs`, `dev`, `ci` (add more in this list as parts appear).
**Never commit or push: only the owner does.** Suggest a commit message when a task is
documented. `docs/` is partly git-ignored; `.gitignore` lists the tracked docs (the owner decides what to track).
