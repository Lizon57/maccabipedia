---
name: task
description: The steps of a task, from the pick to "ready". Use when the user picks, starts or approves a task from docs/roadmap.md, or asks for a change big enough to be one. For the main session only; agents have their own files.
---

# Running a task (D54, D189)

The team is in `.claude/agents/`. **Agents never talk to each other:** the main session starts each, passes the task file and messages between them, and resumes the same one (`SendMessage`) for follow-ups. An agent with a question stops and reports it. The user gets questions **in one message**, each with a recommended default; what does not depend on them goes on.

1. **The user picks** a task from `docs/roadmap.md` (7 to 12 open). Read its notes, `docs/roadmap/T<nn>.md`, if any. An S pick is answered with one or two more S tasks for the same gate and close. **"Push" said at the pick** holds for that pick: once ready and its pictures sent, the main session Reads `.claude/skills/task-finish/SKILL.md` and follows it, with `push`.
2. **Look first.** Settle what the reader will see before building: one picture (phone and desktop) or one question. Mockups start from the live wiki page. **Both servers start now** and stay up to the close: `pnpm dev --own` and `pnpm dev --sample` (until the gate). Restarted only for a changed sample or back-end dependency.
3. **Task file** in `docs/tasks/`, under 8 KB.
   - S: `TEMPLATE-S.md`, by the main session; shown, no approval. Keeps its first scope: else found is listed, not built. At 20 minutes of work, stop: cut it, or tell the user.
   - M and L: `TEMPLATE.md`, by its owner; the tech lead adds the plan, and **nothing is built before the user approves it**. The plan may ask for the full team on an M, with the reason.
4. **Build.** Two developers work until all is built (D210): at each hand-over, fix round too, the main session splits what the other has left, never on one file; each runs only their own specs, browser tests only at a hand-over with nobody editing (until then `vitest` and `page-check` of one page). When back end and front end both change, the API field is agreed and generated first. A data task runs `mp-data build` and `tests/test_real_data.py` right after its back-end part. **A visible change is shown when it is built,** pictures at 390 and 1280, and the work goes on (D206); wait only when the message asks for a choice or shows numbers with exceptions.
5. **Built: everything left starts at once.**
   - **Review** (M and L; an S has none, D213: the main session reads its own diff once against "Done when"). All reviewers at once, **one list**. Brief: task ID, changed files, pictures folder, definition of done, never the builder's reasoning.
   - **`pnpm gate <spec>...`** by the main session (D212), naming the browser test files of the pages touched, with `pages` and `large-text` (only the kinds of page the other names say). Stop the `--sample` server first: the gate serves its own, and memory is short. No `--speed` (D218). Look at pages before or after it, never beside it; a new page or table passes `large-text` first. To a log, no pipe; its last `gate:` line counts.
   - **Docs** by the docs maintainer (an S: the main session); a decision's row first, or the gate finds its number with no row.
6. **One fix round,** once both have answered: a file changed under the gate fails it. What is no bug, breaks no rule and changes nothing the reader sees is noted, not fixed. The reviewer rechecks **only the lines changed**, the same gate runs beside. A kind of finding seen twice becomes a lint rule or test. A third rejection goes to the user.
7. **The user is told** it is ready, with a suggested commit message; pictures not answered yet are shown again.
8. **`/task-finish`** closes the task; **push** only when the user says so.

Only the main session writes the task file's Log, which a new session goes on from: the owner's words, the plan's approval, a rejection, what was noted and not fixed, what slowed us.

## Fifteen minutes on one obstacle (T167)

A limit passed, a check that fails, an unsteady test, a tool's surprise: read the tool's docs first; after 15 minutes stop. The rest of the task goes on, and the user gets the cheapest way out: the limit raised by the measured number with a parked task, or the part cut.

## Checks

- **While building:** browser tests by name on the sample (`pnpm e2e <spec> -g "<title>"`), real data by `page-check.mjs`. Whole files: the gate, or a built site (`frontend-tests.md`).
- A fix is proved where it changed. To a width, a wrap or a height: `page-check.mjs --widths=320,390,768,1280`. A look is checked by those pictures, not a new test.
- A task that should change nothing saves every API answer (`pnpm same save`, `--html` for a sample of the pages) and the built `data/` first, and compares at the end.
- **Page weight:** a change of it or of loading order is tried small first: scripts and styles with `pnpm dev --sample --then weight` (40 s), order and pictures on a built site (`pnpm dev --low-memory`, 3300) with `node scripts/page-speed.mjs <page>`. A page's first content: the build's log is read (`.gate/site.log`). A limit changes only by the number of the final code.
- **"Everywhere"** is looked at in each place, at each width.

## Git

- Conventional Commits with a scope, `type(scope): description`: `data`, `api`, `web`, `docs`, `dev`, `ci`, `deps` (Dependabot: `chore(deps)`, `chore(deps-dev)`, `ci(deps)`); more as parts appear.
- No pre-commit hook while the repo is shared: run `pnpm check` by hand (D35).
