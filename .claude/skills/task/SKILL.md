---
name: task
description: The steps of a task on the new MaccabiPedia, from the pick to "ready". Use when the user picks, starts or approves a task from docs/roadmap.md, or asks for a change big enough to be one. For the main session only; agents have their own files.
---

# Running a task (D54, D189)

The team is the agents in `.claude/agents/`. **Agents never talk to each other:** the main session starts each one, passes the task file and messages between them, and resumes the same agent (`SendMessage`) for its follow-ups. An agent with a question stops and reports it. The user gets questions **in one message**, each with a recommended default, while whatever does not depend on the answer goes on. Who builds and who reviews: the table in `CLAUDE.md`.

1. **The user picks** a task from `docs/roadmap.md` (7 to 12 open). Read its notes, `docs/roadmap/T<nn>.md`, when it has any. An S pick is answered with one or two more S tasks to do with it, on any pages: one review, one gate, one close (each saves about 18 minutes).
2. **Look first.** What the reader will see is settled before building: one picture (phone and desktop) or one question to the user. Mockups start from the live wiki page.
3. **Task file** in `docs/tasks/`, under 8 KB.
   - S: `TEMPLATE-S.md`, by the main session; shown to the user, no approval. It keeps its first scope: what else is found is listed, not built. At 20 minutes of work, stop: cut it, or tell the user.
   - M and L: `TEMPLATE.md`, by its owner; the tech lead adds the plan, and **nothing is built before the user approves it**. The plan may ask for the full team on an M task, with the reason (it rewrites stored data, or changes the API contract for several pages).
4. **Build.** **With two developers, both work until all is built** (D210): at each hand-over, the fix round too, the main session splits what the other has left, never on one file, and tells both. Nothing left: the finished part's review starts. One has the server at a time. When back end and front end both change, the API field is agreed and generated first, then both are built at once. A data task runs `mp-data build` and `tests/test_real_data.py` right after its back-end part. **A visible change is shown to the user when it is built,** pictures at 390 and 1280, and **the work goes on without waiting for the answer** (D206): the review starts at once, then the fixes and the gate. A change they ask for stops a running gate and is built; its lines are rechecked. Wait only when the message asks them to choose, or shows numbers with exceptions.
5. **One joint review:** all reviewers at once, on the same code and pictures, merged into **one list**. The brief is only the task ID, changed files, pictures folder, definition of done and the test files that passed on this code, never the builder's reasoning. On an L task, or an M task with both sides, a finished part may be reviewed while the rest is built; same list.
6. **One fix round.** Each finding goes to whoever owns that code; one that is no bug, breaks no rule and changes nothing the reader sees is noted, not fixed. Its reviewer rechecks **only the lines changed for it**. A kind of finding seen twice becomes a lint rule or test. A reviewer who rejects the same task 3 times stops the loop and the question goes to the user.
7. **Gate and docs, side by side,** once the review approves, the user's answer to the pictures in or not: the main session runs `pnpm gate` on the final code, once for all the S tasks picked together and then as `pnpm gate --small <spec>...`, naming the browser tests of the pages touched (D209) (to a log, never through a pipe; only its last `gate:` line counts, `gate: PASSED`), the docs maintainer updates `docs/`.
8. **The user is told** the task is ready, with a suggested commit message; pictures not answered yet are shown again.
9. **`/task-finish`** (only the user runs it) closes the task, refills the roadmap and reviews the code base's health when due.
10. **Push** only when the user says so (`CLAUDE.md`, Commits).

Approvals and rejections are logged in the task file, and its status line is kept current.

## Checks

- **While building, browser tests run by name** (`pnpm e2e <spec> -g "<title>"`), the whole files the change touches once, before the review. The gate runs them all.
- A fix is proved where it changed: that test, or that page at the widths it touches. A fix to a width, a wrap or a height is looked at on four widths before the recheck: `page-check.mjs --widths=320,390,768,1280`.
- Pages are checked by the browser tests of their spec file and, on the committed data, with `page-check.mjs` (`frontend/CLAUDE.md`).
- A task that should change nothing saves every API answer (`pnpm same save`, with `--html` for a sample of the pages) and the built `data/` before its first change, and compares after each hand-over.
- **Any change to front-end code** runs `pnpm dev --sample --then weight` (40 s) before the review; a page that gets its first content also runs `--then speed`, and its build log is read (T161).
- **Page weight:** a change of weight or of loading order is tried small and measured before it is built whole: scripts and styles with `pnpm dev --sample --then weight` (40 s), order and pictures with `page-speed.mjs`. A limit changes only by the number of the final code.
- **"Everywhere"** is tried: what is said to hold on every page or place is looked at in each of them, at each width.
- Long commands run in the background; wait for the notice with `Yield`.

## Git

- Conventional Commits with a scope, `type(scope): description`: `data`, `api`, `web`, `docs`, `dev`, `ci`, `deps` (Dependabot: `chore(deps)`, `chore(deps-dev)`, `ci(deps)`); add more as parts appear.
- No pre-commit hook while the repo is shared: run `pnpm check` by hand; CI runs it too (D35).
