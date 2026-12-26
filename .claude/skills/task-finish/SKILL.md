---
name: task-finish
description: Close the current task after the user approved it and bring the project back to point zero, ready for the next task. Verifies the task is fully done and documented, leaves no leftovers, and has the tech lead and product manager refill and prioritise the roadmap. Run only when the user types /task-finish.
disable-model-invocation: true
---

# /task-finish

The user has approved the task. Bring the project to **point zero**: the task closed with
nothing left behind, the roadmap full and in priority order, and the working tree holding
only what the user is about to commit. The main session runs every step (`CLAUDE.md`,
Workflow); agents never talk to each other directly.

Argument: the task ID (e.g. `T01`). Without one, take the task whose status is
`documented` or the last one in progress, and confirm it with the user if unsure.

## 1. The task is really done

Check each item; fix it yourself when it is bookkeeping, otherwise send it to the owner of
the work (a junior through the tech lead, docs through the docs maintainer).

- `docs/tasks/T<nn>-*.md`: status `documented`; every definition-of-done box ticked; the
  Log has the approval of every reviewer the task's team has (`CLAUDE.md`, D117) and the docs
  update. Add a Log row: `task finished (user approved)`.
- `docs/roadmap.md`: the task is under **Done** with its date, and not under Open.
- Notes left for later in the task's Log (by the tech lead, reviewer or owner) are either
  on the roadmap as a task, recorded as a decision, or explicitly dropped. Bring any that
  are none of these to step 4.

## 2. No leftovers

- **Quality gate** green from `backend/` (and the web app's checks once it exists):
  `uv run ruff check . && uv run ruff format --check . && uv run mypy && uv run pytest -n 6 --dist worksteal`,
  plus `uv run mp-data check`.
- **Speed check** when the task touched `frontend/` or `backend/src/`: `pnpm dev --then speed` (repo
  root, about 2 minutes with the build, run alone, T76). It fails on a page over its KB or request limit
  (`frontend/scripts/page-limits.mjs`); times are only printed. A page that must grow raises its
  limit in that file, with the reason in the task.
- **Working tree** (`git status --short --untracked-files=all`): every change belongs to
  the task. No temp files, scratch scripts, stray folders, caches outside `.gitignore`, or
  files written outside the repo by the task's runs. Remove what the session itself
  created; ask the user before removing anything else.
- **Docs are current:** search `docs/`, `CLAUDE.md`, `README.md` and `.claude/agents/`
  for names, paths or files the task renamed or retired; the `CLAUDE.md` Layout and
  commands tables match the tree; new docs the user wants tracked are in `.gitignore`'s
  allow-list (ask if unsure).
- **Doc size limits** (`docs-maintainer.md`, D123): `wc -c` on the limited docs and the longest row of `decisions.md`; over a limit goes back to the docs maintainer. Delete the finished task's section from `roadmap-notes.md`, and keep Done at the last 10 tasks.
- **Agents:** no task agent is still running; stop only those this session started.

## 3. Health review (every 3 finished tasks)

Count the tasks finished since the last health review (the line in `docs/roadmap.md`,
this task included). At 3 or more, ask the `tech-lead` (text only, no edits) to review
the whole code base, not just this task:

- **File structure:** do folders and modules still fit what the code has become?
- **Design system:** tokens, shared components and CSS conventions: duplication,
  missing tokens, components that should be shared.
- **Scale:** is the code ready for the next tasks and for the whole wiki and Postgres?

Each finding becomes a tech task proposal for step 4, a decision, or is dropped with a
reason. Update the roadmap's health review line to this task's ID and date.

## 4. Refill and prioritise the roadmap

The roadmap must hold **10 open tasks in priority order** after this step.

1. **Proposals, in parallel.** Ask the `tech-lead` and the `product-manager` (resume them
   if they ran this session) each for:
   - enough new tasks of their own kind to reach 10 open between them (the tech lead
     includes the health review's task proposals, if one ran) (the finished
     task's owner proposes at least one), each: title, up to 2 sentences, need, effort;
   - their priority order of **all** open tasks (existing + proposed), one line of reason
     each.
   They return text only; neither edits files at this point.
2. **Discussion.** Send each the other's proposals and ranking. Each answers: agree, or the
   specific changes they want and why (the tech lead on effort, dependencies and
   feasibility, and may push back; the product manager on reader value). At most two
   rounds. Whatever they still disagree on goes to the user as one short question.
3. **Write it.** The tech lead writes `docs/roadmap.md` (a task's notes go in `docs/roadmap-notes.md`): Open table sorted by priority with a
   `Priority` column (1 = next), every row with owner, need, effort, status `open`. Fix
   any row that is out of date with what the finished task changed.

## 5. Report to the user

Short:
- the task closed (ID, title), checks passed, anything fixed on the way;
- the health review's findings, if one ran;
- the leftovers removed or still waiting for a decision;
- the new roadmap: the top 3 by priority, and what was added;
- what changed in the tree, and a suggested commit message.

Never commit or push: the user commits.
