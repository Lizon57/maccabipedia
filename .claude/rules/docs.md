---
paths:
  - "docs/**"
---

# Docs rules

- A doc says what the code cannot say: why, the rule behind a choice, a measured fact, a trap, a limit, where to look. Never sizes, names or file lists the code holds (D123).
- Nothing is written that `git log`, the roadmap or the code can answer: no counters, next IDs, commit hashes or history of closed tasks.
- A rule lives once, in `.claude/rules/` (`docs/conventions.md` is their index); others point to it. A bullet gives the rule and its reason in a clause (D89).
- A choice earns a row in `docs/decisions.md` only by the test at its top; most are a line in the page's doc. The docs a change touches are updated in the same commit.
- Each doc has a size limit, held by `pnpm docs-size`. Who builds only adds; the docs maintainer shortens, a doc over 95% included.
- `docs/README.md` is the index. `docs/planning/` is the plan of 2026-11, not kept current; `docs/tasks/done/` is history: neither is read for a task.
- `docs/` is partly git-ignored: `.gitignore` lists the tracked docs, and the owner decides what to track.
- English; Hebrew only for names and UI text.
