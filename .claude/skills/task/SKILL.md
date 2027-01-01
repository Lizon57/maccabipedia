---
name: task
description: The steps of a task on the new MaccabiPedia, from the pick to "ready". Use when the user picks, starts or approves a task from docs/roadmap.md, or asks for a change big enough to be one. For the main session only; agents have their own files.
---

# Running a task (D54, D189)

The team is the agents in `.claude/agents/`. **Agents never talk to each other:** the main session starts each one, passes the task file and messages between them, and resumes the same agent (`SendMessage`) for its follow-ups. An agent with a question stops and reports it. The user gets questions **in one message**, each with a recommended default, while whatever does not depend on the answer goes on. Who builds and who reviews: the table in `CLAUDE.md`.

1. **The user picks** a task from `docs/roadmap.md` (7 to 12 open). Read its notes, `docs/roadmap/T<nn>.md`, when it has any. An S pick is answered with one or two more S tasks for the same gate and close. **"Push" said at the pick** holds for that pick: once ready, and its pictures were sent, the main session opens `.claude/skills/task-finish/SKILL.md` with Read and follows it, with `push`.
2. **Look first.** What the reader will see is settled before building: one picture (phone and desktop) or one question. Mockups start from the live wiki page. **Both servers start now** and stay up to the close: `pnpm dev --own` (the real data, 3100) and `pnpm dev --sample` (3200, until the gate). Never restarted to look or to test; only a changed sample or back-end dependency needs it.
3. **Task file** in `docs/tasks/`, under 8 KB.
   - S: `TEMPLATE-S.md`, by the main session; shown, no approval. It keeps its first scope: what else is found is listed, not built. At 20 minutes of work, stop: cut it, or tell the user.
   - M and L: `TEMPLATE.md`, by its owner; the tech lead adds the plan, and **nothing is built before the user approves it**. The plan may ask for the full team on an M, with the reason.
4. **Build.** Two developers both work until all is built (D210): at each hand-over, the fix round too, the main session splits what the other has left, never on one file; each runs only their own spec files, browser tests at a hand-over, when nobody is editing (until then `vitest` and one page by `page-check`). When back end and front end both change, the API field is agreed and generated first. A data task runs `mp-data build` and `tests/test_real_data.py` right after its back-end part. **A visible change is shown when it is built,** pictures at 390 and 1280, and the work goes on (D206); wait only when the message asks them to choose, or shows numbers with exceptions.
5. **Built: everything left starts at once.**
   - **Review** (M and L; an S has none, D213: the main session reads its own diff once against "Done when"). All reviewers at once, **one list**. The brief is the task ID, changed files, pictures folder and definition of done, never the builder's reasoning.
   - **`pnpm gate <spec>...`** by the main session (D212), naming the browser test files of the pages touched, with `pages` and `large-text` (only the kinds of page the other names say). The `--sample` server is stopped first: the gate serves its own, and memory is short. No `--speed` (D218). Pages are looked at before it or after it, never beside it; a new page or table passes `large-text` first. To a log, no pipe; its last `gate:` line counts.
   - **Docs** by the docs maintainer (an S: the main session); a decision's row first, or the gate finds its number with no row.
6. **One fix round,** once both have answered: a file changed under the gate fails it. What is no bug, breaks no rule and changes nothing the reader sees is noted, not fixed. The reviewer rechecks **only the lines changed**, the same gate runs beside. A kind of finding seen twice becomes a lint rule or test. A third rejection goes to the user.
7. **The user is told** it is ready, with a suggested commit message; pictures not answered yet are shown again.
8. **`/task-finish`** closes the task; **push** only when the user says so.

Approvals and rejections are logged in the task file, and its status line is kept current.

## Fifteen minutes on one obstacle (T167)

A limit passed, a check that fails, an unsteady test, a tool's surprise: read the tool's docs first; after 15 minutes stop. The rest of the task goes on, and the user gets the cheapest way out: the limit raised by the measured number with a parked task, or the part cut.

## Checks

- **While building:** browser tests by name on the sample server (`pnpm e2e <spec> -g "<title>"`), the real data with `page-check.mjs`. Whole files: the gate, or a built site (`frontend-tests.md`).
- A fix is proved where it changed. To a width, a wrap or a height: `page-check.mjs --widths=320,390,768,1280`.
- A look is checked by those pictures, not by a new test (`.claude/rules/frontend-tests.md`).
- A task that should change nothing saves every API answer (`pnpm same save`, `--html` for a sample of the pages) and the built `data/` first, and compares at the end.
- **Page weight:** a change of it or of loading order is tried small first: scripts and styles with `pnpm dev --sample --then weight` (40 s), order and pictures on a built site (`pnpm dev --low-memory`, 3300) with `node scripts/page-speed.mjs <page>`. A page's first content: the build's log is read (`.gate/site.log`). A task that adds or moves pictures runs `pnpm dev --then speed`. A limit changes only by the number of the final code.
- **"Everywhere"** is looked at in each place, at each width.
- Long commands run in the background; wait with `Yield`.

## Git

- Conventional Commits with a scope, `type(scope): description`: `data`, `api`, `web`, `docs`, `dev`, `ci`, `deps` (Dependabot: `chore(deps)`, `chore(deps-dev)`, `ci(deps)`); add more as parts appear.
- No pre-commit hook while the repo is shared: run `pnpm check` by hand; CI runs it too (D35).
