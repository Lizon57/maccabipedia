# Roadmap

Always 10 open tasks (D54). The user picks one; its owner runs it (`CLAUDE.md`, Workflow).
When a task is done it moves to **Done**; `/task-finish` refills and re-ranks the list.

- **Priority:** 1 = next, agreed by the tech lead and product manager (`/task-finish`).
- **Owner:** product (product manager) or tech (tech lead; technical only).
- **Need:** must / should / nice. **Effort:** S (a day or less) / M (a few days) / L (a week+).
- Description: up to 2 sentences. The full task is in `tasks/T<nn>-<slug>.md` once picked.

## Open

| Priority | ID | Task | Owner | Need | Effort | Status |
|---|---|---|---|---|---|---|
| 1 | T04 | **Read API (FastAPI).** Read-only endpoints for sports, seasons with their record, a season's games and one game (with previous/next), behind a storage interface that Postgres later replaces without touching the routes; `openapi.json` is generated and committed. T12 runs alongside it (no shared files). | tech | must | M | documented |
| 2 | T12 | **Full-wiki dry run of the data build.** Run the export and build on every season of all three sports into an uncommitted scratch folder, list every value our rules refuse, and turn each finding into a rule or a decision while the slice is small. Also records each lookup file's role in the raw manifest (one source for the table names) and checks whether volleyball venues need their own name column. It also lists every season label shape across the wiki: any shape other than `YYYY/YY` or `YYYY` needs a slug decision before T06 fixes the page map (T04). | tech | should | M | open |
| 3 | T05 | **Next.js app wired to the API.** The bare app: pnpm, strict TypeScript, Biome, an RTL root, an empty design-token file, a lint that blocks left/right CSS, and TS types generated from `openapi.json`. One unstyled route lists games from the API, proving the flow end to end; all look and layout are T06. | tech | must | M | open |
| 4 | T06 | **Design direction and site shell (עיצוב ומסגרת האתר).** The look from the live wiki's colours and logo, Hebrew RTL type, a mobile-first header with a sport switch, breadcrumbs and a footer, plus a page map with the URL per page type that keeps the wiki's title pattern for later redirects. The design and page-map work starts in parallel with T04 and T05; the shell is built on T05. | product | must | M | open |
| 5 | T10 | **Dev loop + CI.** One command starts the API and the web app locally; a GitHub Actions workflow runs lint, types and tests, and fails if `openapi.json` or the TS types are out of date. | tech | should | S | open |
| 6 | T07 | **Season games page (עמוד משחקי עונה).** One page per sport and season, listing games by date, grouped by competition: date, opponent, home/away (בית / חוץ / נייטרלי / רדיוס), score coloured by result, venue. At the top: games, wins, draws, losses, goals/points/sets for and against. | product | must | M | open |
| 7 | T08 | **Game page (עמוד משחק).** Score and teams first, then date, hour, competition, fixture (מחזור 33, חצי גמר), venue and crowd, with "לא ידוע" for unknown values; an awarded game shows its awarded score (the sport's default or the game's override) with "ניצחון טכני" / "הפסד טכני", and penalties show "ניצחון בפנדלים" / "הפסד בפנדלים". Links to the season page and to the previous and next game. | product | must | S | open |
| 8 | T09 | **Sports and seasons entry page (דף כניסה: ענפים ועונות).** The three sports, each with its seasons and each season's record, linking to the season page. | product | should | S | open |
| 9 | T13 | **Game search (חיפוש משחקים).** A games list per sport, filtered by season, competition, opponent, home/away (בית / חוץ / נייטרלי / רדיוס), result and technical result, with a count and a win/draw/loss record for the filters applied, kept in the URL so a search can be shared; replaces the wiki's game-search form and game-list categories, building on T07. Until T11, the opponent filter matches the name stored on each game and the page doesn't claim "all games against a club". | product | should | M | open |
| 10 | T11 | **Teams and competitions across renames.** Group the slice's teams and competitions the way the wiki does (`CanonicalName`, `CurrentName`) through a name-aliases file, including the ID registry accepting two names that point to one ID, so "games against a club" spans all its names. Needed before any opponent or competition page. | tech | should | M | open |

## Done

| ID | Task | Owner | Done on |
|---|---|---|---|
| T01 | Static JSON from Cargo: raw snapshot, committed table-shaped static JSON per sport, ID registry, `mp-data` (`tasks/T01-static-json.md`) | tech | 2026-12-17 |
