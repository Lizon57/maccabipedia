---
name: task-finish
description: Close the current task after the user approved it and bring the project back to point zero, ready for the next task. Verifies the task is fully done and documented, leaves no leftovers, runs the health review when due, and refills the roadmap when 7 open tasks are left. Run only when the user types /task-finish, or said "push" when picking the task.
argument-hint: "[T<nn>...] [push]"
disable-model-invocation: true
---

# /task-finish

The user has approved the task, or said "push" when picking it (`task` skill, step 1). Bring the project to **point zero**: the task closed with
nothing left behind, the roadmap in priority order, and the working tree holding
only what the user is about to commit. The main session runs every step; agents never talk to each other directly.

Arguments, both optional, in any order:

- the task IDs (e.g. `T01`, or `T01 T02` for tasks built together). Without one, take the files in `docs/tasks/`,
  and confirm with the user if unsure. Tasks closed together share one
  gate and one commit: step 1 is done for each, and "the task" below means all of them.
- `push`: also commit and push at the end (step 6), e.g. `/task-finish T01 push`.

## 1. The task is really done

Check each item; what is missing goes to the owner of the work (a junior through the tech lead, docs through
the docs maintainer).

- Every line of the task file's "Definition of done" holds, with the proof it names; every reviewer the task's team
  has (`CLAUDE.md`; an S has none) approved, and the docs are updated.
- "What slowed us" goes in one line to `docs/tasks/slowed.md`, when something did.
- Notes left for later in the task's Log (by the tech lead, reviewer or owner) are either
  on the roadmap as a task, recorded as a decision, or explicitly dropped. Bring any that
  are none of these to step 4. Then delete the task file, and the task's row in `docs/roadmap.md`.

## 2. No leftovers

- **Gate:** `pnpm gate <spec>...` (repo root, the specs its gate had), no pipe; only its last `gate:` line counts, `gate: PASSED`. It runs only the steps whose files changed since they passed. A cap or a limit that must be passed
  is the owner's yes: its own number changes, no exception beside it (`page-weight.mjs`; `page-limits.mjs` for the rest).
- **Working tree** (`git status --short --untracked-files=all`): every change belongs to
  the task, or is a wide review's (`docs/roadmap*.md`, `docs/roadmap/`). No temp files, scratch scripts, stray folders, caches outside `.gitignore`, or
  files written outside the repo by the task's runs. Remove what the session itself
  created; ask the user before removing anything else.
- **Docs are current:** search `docs/`, `CLAUDE.md`, `README.md` and `.claude/`
  for names, paths or files the task renamed or retired; the tables of the three `CLAUDE.md` files
  (root, `frontend/`, `backend/`) match the tree; new docs the user wants tracked are in `.gitignore`'s
  allow-list (ask if unsure).
- **Doc sizes:** `pnpm docs-size`; over a limit or over 95% goes to the docs maintainer. Delete the
  finished task's notes, `docs/roadmap/T<nn>.md` (what still matters is in the docs).
- **Agents and servers:** no task agent and neither of the task's two servers is still running; stop only those this session started.

## 3. Health review (every 10 finished tasks)

Count the finished tasks, this commit's included: the IDs in the subjects since the last review's commit, which
`docs/roadmap.md` names (`git log <commit>.. --format=%s | grep -oE 'T[0-9]+' | sort -u`). At 10 or more, ask the `tech-lead` (text only, no edits) to review
the whole code base, not just this task:

- **File structure:** do folders and modules still fit what the code has become?
- **Design system:** tokens, shared components and CSS conventions: duplication,
  missing tokens, components that should be shared.
- **Scale:** is the code ready for the next tasks and for the whole wiki and Postgres?
- **Workflow:** what the lines of `docs/tasks/slowed.md` since the last review say: which rule or tool changes?

Beside it the main session runs `pnpm gate --speed` with both servers stopped (D218), and lists the unsteady tests of GitHub's `e2e` runs since the last review (`gh run view <id> --log | grep -A20 " flaky"`; the run is green): all are fixed in one task, or set aside. Each finding becomes a tech task proposal for step 4, a decision, or is dropped with a
reason; nothing is fixed outside a task. The roadmap's health review line then names this commit by its task.

**Wide review (every 25 finished tasks):** counted the same way from its own line. At 25 or more say so in the
report, and run the `wide-review` skill after it (after the push, when there is one); it never holds the task.

## 4. Refill and prioritise the roadmap (only at 7 open or fewer)

The roadmap holds 7 to 12 open tasks. With **8 or more open** after this task's row is gone, skip
this step: only put a health review's or a leftover's task under Parked in
`docs/roadmap-parked.md`, one line, its facts in `docs/roadmap/T<nn>.md` (or in Open when it cannot wait and there is room). With **7 or fewer**,
bring it to **12**:

1. **Proposals, in parallel.** Ask the `tech-lead` and the `product-manager` (resume them
   if they ran this session) each for:
   - enough tasks of their own kind to reach 12 open between them, the first parked ones before
     new ones; each new one: title, up to 2 sentences, need, effort;
   - their priority order of **all** open tasks (existing + proposed), one line of reason
     each.
   They return text only; neither edits files at this point.
2. **Discussion.** Send each the other's proposals and ranking. Each answers: agree, or the
   specific changes they want and why (the tech lead on effort, dependencies and
   feasibility, and may push back; the product manager on reader value). At most two
   rounds. Whatever they still disagree on goes to the user as one short question.
3. **Write it.** The tech lead writes `docs/roadmap.md` (a task's notes: `docs/roadmap/T<nn>.md`): the Open table in order, the next one first, every row with owner, need, effort and, in its text, what it waits for. Fix
   any row that is out of date with what the finished task changed.

## 5. Report to the user

Short:
- the task closed (ID, title), checks passed, anything fixed on the way;
- the health review's findings, if one ran;
- the leftovers removed or still waiting for a decision;
- the new roadmap: its first 3, and what was added;
- what changed in the tree, and a suggested commit message (with `push`: the commit made).

## 6. Push (only with `push`, or when the user then says push)

Before the report, once steps 1 to 4 are done and every file is final:

1. **Stop, do not push,** and say why, if the gate failed, a doc is over its limit, something of step 1 is
   missing, a file in the tree is not the task's (or a wide review's, step 2), a question waits for the user, or the user has not been
   shown the pictures of a visible change (a push typed after they were sent is their answer).
2. Stage the task's files (and a wide review's, step 2) by name, commit with the suggested message, its subject naming **every** task it closes (`(T183, T184)`: the reviews count them), push to `main`. A
   rejected push is reported, never forced.
3. **Report at once** (step 5): the task is closed by the push, and the user can pick the next. The GitHub runs of
   that commit are watched in the background; only a failure is told, and fixed and pushed at once (D212).

Without `push`, nothing is committed (`CLAUDE.md`, Commits).
