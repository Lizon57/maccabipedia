# Docs

The index: open only the doc you need. The rules for writing one: `.claude/rules/docs.md`.

**For a task**

| Doc | What it holds |
|---|---|
| `roadmap.md` | The open tasks and the last done ones |
| `roadmap-parked.md` | Tasks waiting their turn, in order, one line each |
| `roadmap/T<nn>.md` | A task's notes: measured facts, the owner's answers, what it waits for. Read only the picked task's. Also `owner-wiki.md` (what the owner fixes on the wiki) and `dropped.md` (left by health reviews), `declined.md` (the owner's no) |
| `tasks/` | The open task files and the templates; `slowed.md`, a line per finished task. `tasks/done/` is history |
| `pages/` | What each page shows and why, and its data rules, a file per page |

**How it works**

| Doc | What it holds |
|---|---|
| `architecture.md` | What runs today on one page; logs; CI |
| `frontend.md` | How the app is built: tokens, the gate and error pages, waits, lists, hydration traps, known limits |
| `frontend-checks.md` | Dev loop, gate, browser tests, page check, speed check, page size |
| `pictures.md` | Where pictures live, how one is added or synced from the wiki, the storage's rules and limits |
| `api.md` | The read API: endpoints, rules that cross pages, logs, structure |
| `data-pipeline.md` | Export, snapshot, static JSON, IDs, the safe build, refusal rules |
| `data-sources.md` | The `api.php` sources: title games, songs, season tables, items, photos, squads; how to add one |
| `games.md` | The game record, what is worked out from it, the traps in the wiki's data |
| `stack.md` | The stack used today and the dependency policy |

**Rules and choices**

| Doc | What it holds |
|---|---|
| `conventions.md` | Which file in `.claude/rules/` holds which rules |
| `decisions.md` | Choices from D205 on, what earns a row, the open questions |
| `decisions-archive.md` | D1 to D204: found by number, never read whole |
| `planning/` | The plan of 2026-11, **not kept current**: the target stack and data model, and on the owner's computer the inventory of wiki features and the launch phases |
