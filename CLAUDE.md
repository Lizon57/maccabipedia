# New MaccabiPedia

The from-scratch rebuild of www.maccabipedia.co.il (Maccabi Tel Aviv's history wiki, today on MediaWiki), one task at a time. "The user" is the project owner, who picks and approves tasks.

## Ground rules

- **The wiki is read, never written.** Nothing in this repo edits www.maccabipedia.co.il or the bot repository `C:\dev\maccabipedia github\maccabipedia`.
- **No data sync yet** (D51; photos: `/sync-live-wiki`, D199): exports are re-runnable snapshots; every record keeps the wiki's `_pageName` and `_pageID`.
- **Grow the schema** (D52): build only what the current task needs; the target design is `docs/planning/schema/`.
- **No bookkeeping:** new stored state (a list, count, stamp, cache, status) needs a named reader and a reason it cannot be worked out from the code, the data or `git log`. A cache also needs a time measured with the caches before it in place. A loader refuses a field it does not know.
- **Few dependencies:** a library only when building it ourselves would be large and risky; pinned exactly, 3 days old at least (`docs/stack.md`).

## For every agent

- **Never stop the owner's site** (:3000, :8000). Your own run beside it, from the root, for the whole task: `pnpm dev --own` (the real data, :3100) and `pnpm dev --sample` (:3200); an edit shows at once. `--then` and the gate build on ports of their own (:3300); never two builds at once. A script that opens many pages at once runs on your own server only.
- **Checks are as big as the change** (D117): while building and fixing, only the tests of what you changed. A check of over 5 minutes must be in the approved plan or asked for.
- Run a long command in the background and wait for its notice, not with `sleep`.
- Never inline Python (`python -c`) or heredocs into it: write the script to a file (a temporary one in the session's scratch folder), then run it. Python through `uv run`, Node through `pnpm`.
- The site's text is Hebrew; code, comments, commits and docs are English. Files are UTF-8 with no BOM (`utf-8-sig` only for a file meant for Excel).
- **Commits:** only the main session, only when the owner says push (at the pick counts), for that work only, straight to `main`, never forced. Then it reports, watches the GitHub runs (`gh run list`) in the background and tells only a failure, fixed at once (D212).

## What the reader sees (the owner's rules)

- No red anywhere, no opponent symbols, one block for one thing (only the data differs).
- Mockups start from the live wiki page. Pictures are at 390 and 1280.

## Tasks

The user picks from `docs/roadmap.md`; the main session then runs the `task` skill, which holds the steps. `/task-finish [push]` closes a task.

| Effort | Builds | Reviews |
|---|---|---|
| S | The main session, no approval needed | None (D213) |
| M | One developer, plan approved | `code-reviewer` |
| L | Two developers, never on the same file, work split again when one is free (D210), plan approved | `code-reviewer`, `tech-lead`, and `product-manager` on a product task |

## Where things are

| Path | What |
|---|---|
| `frontend/` | The Next.js app; commands in its `CLAUDE.md` |
| `backend/` | The data pipeline and the read API; commands in its `CLAUDE.md` |
| `data/` | The committed wiki snapshot, ID registry and static JSON |
| `scripts/` | The repo's own tools: gate, dev loop, docs size, `same-answers`; page checks are in `frontend/scripts/` |
| `docs/` | `README.md` is the index: open only the doc you need |
| `.claude/` | `agents/` the team, `rules/`, `skills/` |
| `.github/workflows/` | CI, one file per job by path (`docs/architecture.md`) |

From the root: `pnpm gate <spec>...` (the final check, about 5 minutes; skips each step whose files already passed; `--speed`: D218), `pnpm dev`, `pnpm docs-size`, `pnpm sync-wiki check` (what the wiki's photos changed; `docs/pictures.md`), `pnpm same save <folder>` and `compare <a> <b>` (every API answer, before and after a change that must change none).

## The rules, by the file you touch

They load by themselves when you **open or write** such a file with Read, Edit or Write; a shell read (`cat`, `grep`) loads nothing. If you do not see one, read it.

| File you touch | Rules |
|---|---|
| CSS | `.claude/rules/css.md` |
| A component or a page | `.claude/rules/ui.md`, `react.md` |
| Other TypeScript | `.claude/rules/react.md` |
| A front-end test, a test in `scripts/`, `frontend/e2e/` | `.claude/rules/frontend-tests.md` |
| Python | `.claude/rules/backend.md` |
| A back-end test | `.claude/rules/backend-tests.md` |
| The export and the build (`cargo/`, `dataset/`, `text/`), the picture sync (`scripts/sync/`), the live wiki | `.claude/rules/cargo.md` |
| `docs/` | `.claude/rules/docs.md` |

`D<n>` is a decision: `grep -n "| D<n> |" docs/decisions*.md`. Never read the archive whole.
