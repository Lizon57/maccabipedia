# Roadmap

Always 10 open tasks (D54). The user picks one; its owner runs it (`CLAUDE.md`, Workflow).
When a task is done it moves to **Done**; `/task-finish` refills and re-ranks the list.

- **Priority:** 1 = next, agreed by the tech lead and product manager (`/task-finish`).
- **Owner:** product (product manager) or tech (tech lead; technical only).
- **Need:** must / should / nice. **Effort:** S (a day or less) / M (a few days) / L (a week+).
- Description: up to 2 sentences. The full task is in `tasks/T<nn>-<slug>.md` once picked.
- **Parked:** candidates outside the 10, in order; the first ones come back in at the next refill. An ID is given when an item enters the 10 (T14, T16, T18 keep theirs).
- **Health review** every 3 finished tasks (`CLAUDE.md`, Workflow). Last: T06, 2026-12-20; the next is due after 3 more finished tasks.

## Open

| Priority | ID | Task | Owner | Need | Effort | Status |
|---|---|---|---|---|---|---|
| 1 | T07 | **Season games page (עמוד משחקי עונה)** at `/<sport>/seasons/<slug>`: games by date, grouped by competition, with date, opponent, home/away (בית / חוץ / נייטרלי / רדיוס), the result in words in T08's result style (no red) and venue, and at the top, all from `get_season_games`, games, wins, draws, losses, goals/points/sets for and against (awarded scores included; the record's type alias is `SeasonRecord`, not `Record`, which hides TypeScript's built-in). Reuses T08's client, `routes.ts`, tokens and `components/ui/`; turns the season in T08's breadcrumb into a link (`BUILT.season`); the menu's season columns then list each sport's latest seasons as links. | product | must | S | open |
| 2 | T10 | **Dev loop + CI.** One command starts `uv run mp-api serve` (from `backend/`) and `pnpm dev` (from `frontend/`). A GitHub Actions workflow runs the backend gate plus `mp-data check`, `pnpm check`, `pnpm build` (needs Google Fonts, D73) with frozen installs, and `pnpm smoke` against both servers; browser tests are T17. | tech | should | S | open |
| 3 | T20 | **Icons (סמלים) for content labels.** Choose between an icon library (a new dependency: a `decisions.md` row, an exact pin) and our own small registry of inline SVGs (growing `components/shell/icons.tsx` into a shared one), then use it first in the game page's facts strip: icons in place of "תאריך", "שעה", "מגרש", "קהל", "סוג משחק", each keeping its label as an accessible name (shown only visually as the icon), so the strip gets shorter. | product | should | S | open |
| 4 | T12 | **Full-wiki dry run of the data build.** Run the export and build on every season of all three sports into an uncommitted scratch folder, list every value our rules refuse (including every season label shape: any shape other than `YYYY/YY` or `YYYY` needs a slug rule before T14 fixes the redirects; T07 builds the standard slugs only), and turn each finding into a rule or a decision while the slice is small. Also measures raw and static size and the build, check and API start-up times at full scale, to decide what stays committed in `data/` (D55) before T15; records each lookup file's role in the raw manifest; checks whether volleyball venues need their own name column. | tech | should | M | open |
| 5 | T09 | **Sports and seasons entry page (דף כניסה: ענפים ועונות).** The three sports, each with its seasons and each season's record (`list_sports`, `list_seasons`), linking to the season page. | product | should | S | open |
| 6 | T11 | **Teams and competitions across renames.** Group the slice's teams and competitions the way the wiki does (`CanonicalName`, `CurrentName`) through a name-aliases file, including the ID registry accepting two names that point to one ID, so "games against a club" spans all its names and the API's opponent and competition fields follow the groups. Needed before the opponent page (T19), game search (T13) and any competition page. | tech | should | M | open |
| 7 | T15 | **Football lineups and scorers on the game page (הרכב ומבקיעים).** Export the slice seasons' football lineups and events from Cargo into the static JSON, with a people registry (one person per player, D36; opponent players name-only, D37), add them to `get_game`, and show the starting XI, subs, goals with minute and cards on T08's page, with 'לא ידוע' where missing. After T08 and T12; its plan splits `dataset/build.py` per table. | product | must | L | open |
| 8 | T19 | **Opponent page (עמוד יריב: מאזן ראש בראש)** at `/<sport>/opponents/<id>`: the head-to-head record overall, by competition and by home/away, and every game, across all the club's names (T11). Opponent names on the season and game pages link to it; needs T11, T07, T08 and one new API endpoint. | product | should | M | open |
| 9 | T17 | **Browser tests (Playwright).** Playwright tests against both servers replace `pnpm smoke`: the shell, the season and game pages checked against the API, the 404s, `lang`/`dir`, menus without JavaScript, plus axe and screenshot checks at 390 and 1440, run in CI. After T08; Playwright and axe are new dev dependencies (a decision row). | tech | should | M | open |
| 10 | T13 | **Game search (חיפוש משחקים)** at `/<sport>/games`: a games list per sport, filtered by season, competition, opponent, home/away (בית / חוץ / נייטרלי / רדיוס), result and technical result, with a count and a win/draw/loss record for the filters applied, kept in the URL so a search can be shared. Replaces the wiki's game-search form and game-list categories, building on T07 and T11 (an opponent means all of a club's names), with a new filtered, cursor-paged games endpoint in the API. | product | should | M | open |

## Parked

1. **T14 Old wiki URL resolver (`/api/resolve`)** (tech, should, S): takes a wiki page title (`משחק:…`, `עונת 1976/77`, `עונת 1937`), normalises it once (D45) and returns what it points to; `lib/routes.ts` (D74) then turns that into the new URL, for one 301 per old page (D16).
2. **T18 Page caching and full-HTML 404s** (tech, should, M): the caching mode decided with the infra (D20, D68: `generateStaticParams` + `dynamicParams = false` or revalidation tags, ETag/Cache-Control on the API) and a full-HTML "הדף לא נמצא" that works without JavaScript for unknown sports, seasons and games, malformed shapes refused early by Proxy; after T09 and T14.
3. **Player page (עמוד שחקן)** (product, should) at `/players/<id>` (no sport: one person can play several): after T15 creates the people registry.
4. **T16 Site footer (פוטר)** (product, nice, S): bring back the footer approved in T06; spec, code and restore steps in `tasks/T06-site-shell.md`, "Footer (removed 2026-12-20, for T16)".
5. **Sports filter (functionality + design)** (product, nice, M): the header chips (a static placeholder today) become toggle buttons kept in the browser, shaping the menus; designed in the same task.
6. **Site search** (product, should, L): turns on the header search, once players and opponents have pages (a search index; `features.md`).
7. **Shell emphasis font** (product, nice, S): an emphasis font for the header and menu, the owner's choice (D73).

## Done

| ID | Task | Owner | Done on |
|---|---|---|---|
| T01 | Static JSON from Cargo: raw snapshot, committed table-shaped static JSON per sport, ID registry, `mp-data` (`tasks/T01-static-json.md`) | tech | 2026-12-17 |
| T04 | Read API (FastAPI): sports, seasons with record, season games, game with previous/next, behind a `Store` protocol (`StaticStore` now); committed `openapi.json`; `mp-api` (`tasks/T04-read-api.md`, `api.md`) | tech | 2026-12-17 |
| T05 | Next.js app wired to the API: standalone `frontend/` pnpm project (Next 16.5.2, strict TS, Biome, own RTL lint), TS types generated from `openapi.json` with a drift check, server-side `no-store` client, `/api/*` rewrite, one unstyled season games route, smoke script (`tasks/T05-web-app.md`, `frontend.md`) | tech | 2026-12-17 |
| T06 | Site shell: mockup E header (two-row desktop, one-header phone with drawer; the footer was removed before review, T16), one menu definition (`lib/nav.ts`), native `<details>` menus, static sports chips (placeholder), unavailable search, placeholder symbol files, site font Assistant (D73) (`tasks/T06-site-shell.md`, `frontend.md`) | product | 2026-12-20 |
| T08 | Game page (עמוד משחק) at `/<sport>/games/<id>`: the A3 hero (home on the start side, the winner's score box yellow, the result in words with טכני / בפנדלים, date, time, venue, crowd and home / away with "לא ידוע"), small previous / next links, the season in the breadcrumb. Done before T07, so it also brought the shared front-end pieces: API client, URL table `routes.ts` (D74), content tokens with the result style, `components/ui/` (D75), no-red test (`tasks/T08-game-page.md`, `frontend.md`) | product | 2026-12-20 |
