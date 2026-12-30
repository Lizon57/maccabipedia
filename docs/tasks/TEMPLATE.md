# T<nn> — <title>

> A task file stays at about 100 lines, plan included, and under 8 KB (`pnpm docs-size`): bullets, not prose; one line per pitfall. Every agent of the task reads all of it.

Owner: product | tech · Need: must | should | nice · Effort: M | L (S: `TEMPLATE-S.md`)
Status: described
<!-- described → planned → plan approved → in progress → review → documented -->

## Motivation

- Why now, for whom.

## Way to implement

- Product: what the user sees. Tech: the shape of the solution.

## Pitfalls

- One line each.

## Scaling

- How it holds when the slice becomes the whole wiki.

## Definition of done

- [ ] … (each box names its proof: a test or a picture)

## Technical plan (tech lead)

- **Team:** one developer and `code-reviewer` (M) · two and all reviewers (L) (D117).
- **Files / data shapes / interfaces:** only what the code will not show.
- **Flow** (one line per step: who, does, depends on, checked by; never two juniors on one file):
  - 1 junior-developer-1 …
  - 2 junior-developer-2 …

- **Checks:** the tests, the browser test files the gate names, `--speed` or not, and the pages and widths for `page-check.mjs`. Any check over 5 minutes on its own line, with its time.

## Log

One line per approval or rejection; the last line: what slowed us.

| Date | Who | Event |
|---|---|---|
