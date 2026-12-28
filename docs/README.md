# New MaccabiPedia — planning docs

The plan for rebuilding www.maccabipedia.co.il from scratch, replacing MediaWiki. Written
during planning, carried over to this repository (D48, D52). A doc says what the code cannot
say, within its size limit (D123).

This is an index: open only the doc you need. The open tasks are in `roadmap.md`. The workflow is in `../CLAUDE.md`.

| Doc | Status | What it holds |
|---|---|---|
| `roadmap.md` | current | The open tasks and the last done ones (D54, D189) |
| `roadmap-parked.md` | current | Tasks waiting their turn, in order, one line each |
| `roadmap/` | current | One file per open or parked task that has notes: measured facts, the owner's answers, what it waits for. Read only the picked task's. Also `owner-wiki.md` (what the owner fixes on the wiki) and `dropped.md` (left by health reviews) |
| `tasks/` | current | One file per picked task (`TEMPLATE.md`, small ones `TEMPLATE-S.md`): description, tech plan, log. Finished ones are in `tasks/done/`: history, nobody needs to read them |
| `decisions.md` | current | Every decision with its reason and rejected options, and the open questions |
| `conventions.md` | current | The standing rules for code, UI, docs, tests and commits (D89) |
| `data-pipeline.md` | current | Export, snapshot, static JSON, ID registry, the safe build, whole-wiki measurements and refusal rules, the test sample |
| `data-sources.md` | current | The `api.php` sources: title games, songs and chord files, season tables, collectible items, stickers and photos, current squads; how to add a source |
| `games.md` | current | The game record, enums, derived result, sport rules, data traps |
| `api.md` | current | The read API: endpoints, health identity, rules, contracts |
| `frontend.md` | current | The Next.js app: how it is built, tokens, shell, the gate and error pages, the tall-table and hydration traps, known limits |
| `frontend-checks.md` | current | Dev loop, browser tests and what they leave out, page check, speed check, page size |
| `pages/` | current | What each page shows and why, a file per page: game, season, player, opponent, song, songs portal, titles, players portal, and the shell with the contents list |
| `architecture.md` | current | What runs today on one page: pipeline, data folder, API, site, dev loop and CI |
| `stack.md` | reviewed | The chosen stack (Next.js, FastAPI, PostgreSQL, Docker) and why |
| `schema/` | target design | The data model, its SQL draft and Cargo mapping; its README lists the differences since |
| `features.md` | first version | Phase 1 inventory of every MediaWiki feature and page type: keep / replace / drop |
| `launch-phases.md` | reference | The planned phases to launch, definitions of done, risks |

## Principles agreed so far

- **Few dependencies.** A library only when building it ourselves would be large
  and risky (framework, block editor, charts, test tools). Small things are ours.
- **Build, don't buy the CMS.** Payload CMS was considered and declined.
- **One big launch.** Every sport, portal and old URL on day one.
- **Python backend, TypeScript front end**, one source of truth for the data shape.
- **Keep every old URL** (200 or 301).
