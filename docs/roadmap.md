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
| 2 | T12 | **Full-wiki dry run of the data build.** Run the export and build on every season of all three sports into an uncommitted scratch folder, list every value our rules refuse (including every season label shape: any shape other than `YYYY/YY` or `YYYY` needs a slug decision before T06 fixes the page map, T04), and turn each finding into a rule or a decision while the slice is small. Also records each lookup file's role in the raw manifest (one source for the table names), checks whether volleyball venues need their own name column, and runs alongside T05 (no shared files). | tech | should | M | open |
| 3 | T06 | **Design direction and site shell (עיצוב ומסגרת האתר).** The look from the live wiki's colours and logo, Hebrew RTL type, a mobile-first header with a sport switch, breadcrumbs and a footer, plus a page map with the URL per page type that keeps the wiki's title pattern for later redirects (built on T04's season slugs `1976-77` / `1937` and game IDs; old titles resolved by T14). The design and page-map work starts in parallel with T05; the shell is built on T05. | product | must | M | open |
| 4 | T10 | **Dev loop + CI.** One command starts the API (`uvicorn maccabipedia.api.app:default_app --factory --reload`) and the web app locally. A GitHub Actions workflow runs lint, types and tests (which already include the `openapi.json` drift check) and adds a check that fails when the TS types are out of date. | tech | should | S | open |
| 5 | T07 | **Season games page (עמוד משחקי עונה).** One page per sport and season, listing games by date, grouped by competition: date, opponent, home/away (בית / חוץ / נייטרלי / רדיוס), score coloured by result, venue. At the top, all from `get_season_games`: games, wins, draws, losses, goals/points/sets for and against (awarded scores included). | product | must | M | open |
| 6 | T08 | **Game page (עמוד משחק).** Score and teams first, then date, hour, competition, fixture (מחזור 33, חצי גמר), venue and crowd, with "לא ידוע" for unknown values; an awarded game shows its awarded score (the sport's default or the game's override) with "ניצחון טכני" / "הפסד טכני", and penalties show "ניצחון בפנדלים" / "הפסד בפנדלים". Links to the season page and to the previous and next game (by date across the whole sport), all from `get_game`. | product | must | S | open |
| 7 | T09 | **Sports and seasons entry page (דף כניסה: ענפים ועונות).** The three sports, each with its seasons and each season's record (`list_sports`, `list_seasons`), linking to the season page. | product | should | S | open |
| 8 | T11 | **Teams and competitions across renames.** Group the slice's teams and competitions the way the wiki does (`CanonicalName`, `CurrentName`) through a name-aliases file, including the ID registry accepting two names that point to one ID, so "games against a club" spans all its names and the API's opponent and competition fields follow the groups. Needed before game search (T13) and any opponent or competition page. | tech | should | M | open |
| 9 | T13 | **Game search (חיפוש משחקים).** A games list per sport, filtered by season, competition, opponent, home/away (בית / חוץ / נייטרלי / רדיוס), result and technical result, with a count and a win/draw/loss record for the filters applied, kept in the URL so a search can be shared. Replaces the wiki's game-search form and game-list categories, building on T07 and T11 (an opponent means all of a club's names), with a new filtered, cursor-paged games endpoint in the API. | product | should | M | open |
| 10 | T14 | **Old wiki URL resolver (`/api/resolve`).** A read endpoint that takes a wiki page title (game pages `משחק:…`, season pages `עונת 1976/77` / `עונת 1937`), normalises it once (D45), and returns what it points to (kind, sport, ID or season slug), using the `wiki_page_name` / `wiki_page_id` already on every game. T06's page map then turns that into the new URL, so every old link can be redirected with one 301 (D16), starting with the slice. | tech | should | S | open |

## Done

| ID | Task | Owner | Done on |
|---|---|---|---|
| T01 | Static JSON from Cargo: raw snapshot, committed table-shaped static JSON per sport, ID registry, `mp-data` (`tasks/T01-static-json.md`) | tech | 2026-12-17 |
| T04 | Read API (FastAPI): sports, seasons with record, season games, game with previous/next, behind a `Store` protocol (`StaticStore` now); committed `openapi.json`; `mp-api` (`tasks/T04-read-api.md`, `api.md`) | tech | 2026-12-17 |
| T05 | Next.js app wired to the API: standalone `frontend/` pnpm project (Next 16.5.2, strict TS, Biome, own RTL lint), TS types generated from `openapi.json` with a drift check, server-side `no-store` client, `/api/*` rewrite, one unstyled season games route, smoke script (`tasks/T05-web-app.md`, `frontend.md`) | tech | 2026-12-17 |
