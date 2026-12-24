# New MaccabiPedia — planning docs

The plan for rebuilding www.maccabipedia.co.il from scratch, replacing MediaWiki.
Written during planning, on a branch of the wiki bot repository, and
carried over to this repository (D48, D52); each doc is filled in step by step.

**Start with `roadmap.md`**: the open tasks. The workflow is in `../CLAUDE.md`.

| Doc | Status | What it defines |
|---|---|---|
| `roadmap.md` | current | The 10 open tasks to pick from, and the done ones (D54) |
| `tasks/` | current | One file per picked task (`TEMPLATE.md`): description, tech plan, log |
| `data-pipeline.md` | current | Cargo export, raw snapshot, static JSON layout, ID registry, season titles and shelf rules, players, events and periods, the whole-wiki export, dry run and refusal rules, squad data (profiles and personal details, season pages), title games, adding a season, quality gate, the first slice (D50–D63, D82, D83, D94–D103, D106, D109, D111, D112), the safe build and its fall check, the test sample; the API is in `api.md` |
| `games.md` | current | The game record field by field, enums, technical score, derived result, sport rules, squad rules, player rules, boxscore parts, data traps |
| `conventions.md` | current | The standing rules of how we write code, UI, docs and commits, one bullet each (D89); `decisions.md` keeps the choices |
| `launch-phases.md` | reference | The original phases from planning to launch, definitions of done, risks |
| `dev-roadmap.md` | reference | Milestones M0–M19, dev-days, calendar. Its order is replaced by `roadmap.md` (D54); its contents still describe the work |
| `schema/` | target design | The data model's design, its SQL draft and the Cargo mapping; grown task by task. Its README lists the changes since the draft (T01, T07, T15, T29, T30) |
| `stack.md` | reviewed | Next.js, FastAPI, PostgreSQL, Docker, and why each was chosen |
| `architecture.md` | current | What runs today on one page: pipeline, data folder and its safe swap, the API, the site and its gate, CI (D108, D109). Database, CDN, bots and chatbot come when built |
| `frontend.md` | current | The Next.js app (T05–T08, T29, T36, T38, T39): stack and pins, commands, structure, content design system, design tokens, game page and boxscore, season page, games list and squad (folding sections), table of contents, player page, site shell and font, the gate and error pages, rules, known limits (D67–D116) |
| `api.md` | current | The read API (T04, T07, T15, T29, T30, T31, T36): run, endpoints, health identity, rules, the boxscore, squad and player-page contracts, structure. Paging, caching tags, writes and auth still to write |
| `config-engine.md` | to write | `defineCollection`: fields, generated pages, escape hatches, blocks |
| `design-system.md` | to write | Plain CSS + tokens, RTL rules, folder structure, `/styleguide` |
| `testing.md` | to write | pytest, Vitest, Playwright, visual checks, migration comparison harness |
| `infra.md` | to write | Hetzner VPS, Docker Compose, Cloudflare, R2, CI/CD, backups, security |
| `chatbot.md` | to write | Tools vs text search, models, cost, streaming, evals |
| `features.md` | first version | Phase 1 inventory: every MediaWiki feature and page type, keep / replace / drop |
| `migration.md` | to write | Cargo, wikitext, categories, files and URLs into the new site |
| `decisions.md` | current | Every decision made so far, with the reason, and the open ones |

## Principles agreed so far

- **Few dependencies.** A library only when building it ourselves would be large
  and risky (framework, block editor, charts, test tools). Small things are ours.
- **Build, don't buy the CMS.** Payload CMS was considered and declined.
- **One big launch.** Every sport, portal and old URL on day one.
- **Python backend, TypeScript front end**, one source of truth for the data shape.
- **Keep every old URL** (200 or 301).
