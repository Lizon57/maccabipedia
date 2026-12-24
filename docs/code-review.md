# New MaccabiPedia: code and architecture review

Dec 22, 2026

## Verdict

The code is solid for its stage, and the main work needed is around it, not inside it. The rules live in one place, both sides are strictly typed, and 1,314 tests pass. I found no critical bug in what is built. I found 2 real bugs, 5 design gaps that get more expensive with every new page, and a list of smaller clean-ups.

The five changes that matter most:

1. **Decide the caching design now.** A game or season page makes 4 API calls on every render and nothing is cached anywhere. The site is read-only data that changes only on a rebuild, which is the easiest case to cache.
2. **Fix identity before the whole wiki goes in.** People, teams, venues and competitions get their IDs from their names. A spelling fix on the wiki would give a new ID and break the URL.
3. **Put the browser checks in the repo.** The squad task’s layout bugs were found by eye, one by the owner and one in a screenshot. The scripts that checked the built page were thrown away.
4. **Deploy a staging copy.** Nothing has run outside a developer machine. Start-up time, memory and the CDN behaviour are unknown until it does.
5. **Add the missing safety net on pages:** an error page, a request timeout, and the search-engine basics.

Scope: commit `1161d9e` on `main`. Read in full: every doc except the per-task history files, all back-end source, and the front end’s `app/`, `lib/` and shared components. Sampled: the tests, the component style sheets and the dev scripts. One finding was checked by running it on the whole-wiki data folder.

## Bugs

Seven defects, worst first. The first two can lose a page or the data; the rest are latent or small.

| # | Bug | Where | Fix |
| --- | --- | --- | --- |
| 1 | **A season with titles and no games cannot be opened.** On the whole-wiki data, football 1937/38 and 1943 are missing from the seasons list and their page answers 404. Their title shelf is built at start-up and never served. D100 says these seasons are kept. Confirmed by running the store on the full data. | `backend/.../api/store/static.py:207`, `:246` | Build the season list from games and titles together. Return the season with an empty games list. Add the case to the store contract test. |
| 2 | **The build deletes `data/static/` before it writes the new one.** A crash in between leaves no data, and the API cannot start. `ids.json` is saved before the final check, so a build that then fails has already handed out new IDs. | `backend/.../dataset/build.py:371`, `:385` | Write to a temporary folder, run the check on it, then swap the folders and save `ids.json` last. The exporter already writes this way (`_write_atomic`). |
| 3 | **An API failure shows Next’s default English error screen.** There is no `error.tsx` or `global-error.tsx`. The API call also has no timeout, so a hung API hangs the page. | `frontend/src/app/`, `frontend/src/lib/api/client.ts:27` | Add a Hebrew error page that answers 503, and `AbortSignal.timeout` on the fetch. |
| 4 | **The commands find their folders from the source file’s path** (`parents[3]`). This works only from a source checkout. Installed as a package (a Docker image), `mp-api serve` looks for data in the wrong place unless a data folder is passed by hand. | `backend/.../cli.py:17`, `api/cli.py:18` | Read the data folder from an environment variable (`MP_DATA_DIR`), keep the checkout path as the fallback. |
| 5 | **A renamed template parameter on the wiki would silently empty the captains and staff.** The season-page reader returns nothing when it finds no `קפטן` or `צוות מקצועי` line, with no warning. | `backend/.../dataset/tables/season_pages.py` (`parameter`) | Count the pages that have each parameter in the build report, and stop the build when the count falls sharply against the last manifest. |
| 6 | **Text sizes are in pixels**, so a reader who raised the browser’s default font size gets no larger text. Breakpoints are already in rem. | `frontend/src/styles/tokens/typography.css` | Define the `--text-*` tokens in rem. |
| 7 | **A bad volleyball `PlayerScore` is reported twice**, because the value is read in two loops that both record the problem. | `backend/.../dataset/tables/player_rows.py:319`, `:324` | Read it once per row and reuse the value. |

Already known and on the roadmap, so not counted here: the 404 page renders Next’s error shell with the Hebrew text added in the browser (D68), and a competition heading with an English name is scrambled (T31).

## System design

The overall design fits the data: small, read-only, rebuilt in batches. Five gaps need a decision, and each one costs more with every page added.

How a page is made today:

1. `mp-data export` reads the wiki (Cargo and `api.php`) into raw JSON files, committed.
2. `mp-data build` turns them into table-shaped static JSON and gives every record an ID from `ids.json`, committed.
3. `mp-api serve` checks all of it, loads it into memory and answers page-shaped JSON.
4. Next renders the page on every request and calls the API with `no-store`.
5. The browser gets finished HTML. Only the menu and the team tabs run JavaScript.

Worth keeping as it is: static JSON with measured limits instead of Postgres (D101), all rules in `domain/`, Next with no data or auth logic (D3), and API types generated and checked for drift (D69).

### 1. Nothing is cached

- A game or season page makes 4 API calls on every render: one for the page and three full season lists, only to show 4 seasons per sport in the menu (`frontend/src/app/layout.tsx:32`).
- `connection()` in the root layout makes every route render per request, the home page and the 404 included. HTML goes out as `Cache-Control: no-store`. The API sends no `ETag`.
- The data changes only when it is rebuilt, and the API already has one value that names the data: `data_version`.
- D68 left caching for the hosting work. The decision is needed earlier, because page code is already shaped by its absence, and each new page copies that shape.

Change: pick the caching model in one small task. Use `data_version` as the cache key and the `ETag`. Cache pages until the version changes. Give the menu one small answer (for example `latest_seasons` on `/api/sports`) instead of three lists. Then remove `connection()` from the layout, which also fixes the 404 page.

### 2. IDs come from names

- Games are safe: their key is the wiki page ID (`game:wiki:<id>`).
- People, teams, venues and competitions are keyed by their normalised name (`backend/.../dataset/ids.py`). A corrected spelling on the wiki makes a new key, a new ID and a dead URL. The registry refuses two keys for one ID, so it cannot record the rename.
- Venues share one ID space across sports by name alone, so two halls with the same name become one.

Change: key a record by its wiki page ID wherever a page exists (profiles and lookup rows carry `_pageID`), keep the name key as the fallback, and add an alias map from old keys to IDs. T11 covers teams and competitions; widen it to people and venues. It must land before T32 commits whole-wiki IDs and before T29 puts person IDs in URLs.

### 3. Start-up repeats the whole data check

- Starting the API on the whole wiki took 20.5 s in T12 and 26 s today, at 470 MB. About 14 s of that is the data check, which the build and CI have already run.
- With one process, start-up time is downtime on every deploy.

Change: at start-up compare file hashes with the manifest only. Keep the full check in `build` and CI, and make it faster (see Back-end code quality).

### 4. The storage seam sits one level too high

- The `Store` protocol has one method per endpoint and returns finished responses. So `StaticStore` both indexes rows and assembles pages (288 lines, growing with every page).
- A Postgres store would have to repeat the assembly for every page, and each new page adds a method to both stores.

Change: let the store return rows (a season’s games, a game’s boxscore rows, profiles) and build the responses once in a layer above it. `assemble.py`, `boxscore.py` and `squad.py` already take rows, so this is mostly moving calls. Do it before T29 adds the next page.

### 5. Nothing is deployed

- There is no Dockerfile and no staging server. Compose, the VPS and the CDN exist only in `stack.md`.
- Unknown until deployed: memory for the API and Next together, restart behaviour, what the CDN does with Next’s headers, and a build that needs Google Fonts over the network.

Change: a thin deployment now. Two images, one Compose file, a staging host behind a login, deployed from `main`. It makes the caching decision testable.

### Smaller design points

- **Endpoint name.** `/seasons/{season}/games` returns the whole season page: record, titles, games and squad. Rename it to `/seasons/{season}` before a second client uses it.
- **Public API by accident.** The `/api/*` rewrite exposes the internal API through Next, with no limit and no cache. Question O3 is still open; decide it, or block the rewrite in production.
- **Page weight.** A season page is 442 to 513 KB of HTML on the dev server (51 KB gzipped). Each games list is drawn twice, as a table and as a phone list, and Next’s payload repeats the content. Measure a production build and set a budget.
- **Search engines.** Pages set a title and nothing else: no description, canonical link, Open Graph, `robots`, sitemap or structured data. Readers come from Google (`stack.md`). Add them to each page’s metadata now, so new pages inherit them.
- **Headers.** `X-Powered-By: Next.js` is on, and no security headers are set yet.

## File architecture

The folder structure is sound on both sides and needs moves, not a redesign. The back end layers cleanly around a pure `domain/`; the front end mirrors `components/<page>/` with `lib/<page>/`. Eleven changes follow.

### Back end (`backend/src/maccabipedia/`)

| Change | Now | Why |
| --- | --- | --- |
| Give paths and settings their own module | `api/app.py` and `api/cli.py` import `maccabipedia.cli`, the pipeline’s command file, to find the data folder. `api/store/static.py` imports `dataset.validate`. | The read API should not load the exporter and the build to start. |
| Split `api/` by role | `assemble.py`, `boxscore.py`, `squad.py` and `schemas.py` sit flat beside `routes.py`. | With the player and opponent pages it becomes `api/pages/<page>.py` beside `api/store/`. |
| Split `dataset/tables/` | Output tables sit with decoders and collectors (`game_rows`, `player_rows`, `boxscores`, `squads`, `common`). | Two folders, one for raw rows to drafts and one for drafts to table rows, make the build’s two phases visible. |
| One name per model | `domain.models` and `api.schemas` both define `Achievement`, `Period`, `FootballEvent` and `BasketballLine`, so every file that needs both imports one `as …Row`. | Name the stored rows `…Row` at the source. |
| One place for shared literals | `SideName` and `PeriodKind` are defined twice (`domain/models.py:91`, `api/schemas.py:212`). `FORMAT_VERSION` too (`build.py:60`, `validate.py:33`). | Two copies drift. |
| One place for the wiki’s table names | They are listed in `cargo/config.py`, `dataset/build.py`, `tables/games.py` and `tables/player_rows.py`. | A fourth sport would need four edits. |

The health review chose to leave `dataset/validate.py` (444 lines) and `dataset/build.py` (420) whole until about 500 lines. That is reasonable; the split of `tables/` above is the more useful move.

### Front end (`frontend/src/`)

| Change | Now | Why |
| --- | --- | --- |
| Move `nameParts` to shared `lib/` | `components/season/season-games.tsx:6` imports it from `lib/game/hero`. | One page reaches into another page’s folder; page folders should not depend on each other. |
| One breadcrumb type | `BreadcrumbItem` in `lib/game/hero.ts` and `CrumbItem` in `lib/crumbs.ts`. | Same thing, two shapes. |
| Labels per page | `lib/labels.ts` holds every Hebrew string; `lib/season/squad.ts` imports 22 names from it. | Shared words stay; a page’s own words live in `lib/<page>/labels.ts`. |
| One URL pattern each | The season slug pattern is written in `api/schemas.py`, `lib/params.ts` and `lib/nav.ts`; the game ID pattern in `params.ts` and `nav.ts`. | `nav.ts` should call the parsers in `params.ts`. |
| Freeze `scripts/` | 1,320 lines of our own Node tooling: dev loop, process tree, health, smoke, with tests. | It works, but it is the largest code that is not the product. When Playwright lands, the smoke script’s page checks move there. |

Not a change, a thing to watch: `data/` lives in the code repository. The whole wiki is 176 MB on disk and 8 MB packed (T12), and every re-export rewrites large files, so history will grow with each refresh.

## Back-end code quality

The back end is careful and readable; its main weakness is that build problems travel as text. About 6,400 lines of source, `mypy --strict` clean, 767 tests.

What is done well and should stay the model for new code:

- One rule per fact in `domain/`, used by both the build and the API, so the two cannot disagree.
- The build lists every problem in one pass, and the strict and dry-run builds share one path.
- Output is deterministic, and a test rebuilds the committed data and compares bytes.
- Stored rows are strict, frozen Pydantic models that refuse unknown fields.
- The Cargo client checks status and content type, writes files atomically and resumes a killed run.

Changes, most valuable first:

1. **Make a build problem a record, not a sentence.** Table modules append formatted text to a shared `problems: list[str]`. `dataset/refusals.py:20` and `:65` then read the page ID and the sport back out of that text with regular expressions. Rewording a message silently empties its columns in `refusals.txt`. Use a `Problem` record (kind, stage, table, page ID, text) from the first line. Do it with T32, whose main input is that file.
2. **Stop re-serialising rows in the data check.** `dataset/validate.py:57` turns each parsed row back into JSON text to validate it, and `:69` to `:71` call `model_dump()` three times per row to test the sort order. On 374,000 rows this is avoidable work in a check that takes 14 seconds. Parse each file once with a `TypeAdapter` and compare attributes. The store’s `_read` also builds a new `TypeAdapter` for each of 1,043 files; build one per model.
3. **Type the response assembly.** `api/assemble.py` fills a `dict[str, object]` and calls `model_validate`, because `GameDetail` extends `GameSummary`. `mypy` cannot see the field names, so a renamed field fails only at run time. Build the models with keyword arguments.
4. **Type sides and events in the rules.** `domain/rules.py` takes `side: str` and `how: str | None`, though `SideName` and `EventHow` exist.
5. **Derive enum names instead of listing them.** Five hand-written tables map integer enums to API strings (`HOME_AWAY_NAMES`, `RESULT_NAMES`, `AWARDED_NAMES`, `PENALTIES_NAMES`, `POSITION_NAMES`). Derive them from the enum and test them against the schema’s literals.
6. **Remove small copies.** The season slug is written three times (`domain/season_slug.py:9`, `cargo/snapshot.py:67`, `dataset/tables/games.py:37`). JSON is written by three helpers with three layouts.
7. **Catch only our own errors in the commands.** `cli.py` and `api/cli.py` catch `ValueError`, so a programming mistake prints one line and exits 1 with no traceback.
8. **Retry only what can succeed.** The Cargo client retries every failure three times at a fixed 1 second, a 400 or 404 included. Retry network errors and 5xx, with a growing wait.

## Front-end code quality

The front end uses Next the right way, and its weak spots are CSS discipline and markup drawn twice. About 6,100 lines of TypeScript and 3,500 of CSS, strict `tsc`, 547 tests.

What is done well and should stay the model for new code:

- Only two client components (`site-nav`, `team-tabs`). Everything else is rendered on the server and works without JavaScript.
- A page’s logic is a pure function in `lib/<page>/` with its own tests; components only draw.
- Per-sport tables are typed over `Sport`, so a new sport fails the type check until it is handled.
- Every URL comes from `routes.ts`, every colour from a role token, and tests enforce both.
- URL parameters are validated before any API call.

Changes, most valuable first:

1. **Stop drawing things twice.** The season games list renders a table and a phone list for every competition (`components/season/season-games.tsx`). Previous and next links render twice, the hero art renders landscape and portrait, and squad words render full and short. CSS hides one copy at each width. It doubles the HTML, and every change has to be made in two places. The period strip already shows the alternative: one DOM, placed by grid areas. Make that the rule; T31 is the moment for the games list.
2. **Enforce the token rule for spacing, or narrow it.** `conventions.md` says spacing, type and radius come from tokens. Component CSS holds about 260 pixel literals against 173 uses of `--space-*`; the most are in `football-timeline.module.css` (43), `site-nav.module.css` (28) and `period-strip.module.css` (24). Many are fair (1px borders, drawn geometry), but nothing tells them apart. The colour rule has a test and this one has none. Add a test with a `px-ok` marker, as `rtl-ok` works today. This belongs to T27.
3. **Add one global `box-sizing: border-box`.** Fifteen rules set it one by one. The one that was missing made the squad’s number badge 35px wide instead of 27.
4. **Text sizes in rem.** See bug 6.
5. **Guard the server-only API client.** `lib/api/client.ts` says in a comment that a client component must not import it. Add a test that no `"use client"` file does, like the import checks that already exist.
6. **Add a `cx()` helper.** `[a, b].filter(Boolean).join(" ")` is written 9 times, beside template-string variants of the same thing.
7. **Relax the date rule.** `lib/format.ts` implements leap years, month lengths and a weekday formula by hand, because `conventions.md` forbids `new Date`. The risk behind the rule, a date shifting by a day, is gone with `Date.UTC` and `timeZone: "UTC"`, and `Intl.DateTimeFormat("he-IL")` knows the Hebrew names. The current code is tested, so leave it; change the rule to “never a local-time date” so later code does not grow more calendar maths.
8. **Tidy `team-tabs.tsx`.** The tab list sits in a stray `{ … }` block and the panel’s role is passed through an object spread. Both work and both read as leftovers.
9. **Use the z-index tokens everywhere.** `--z-header` and `--z-drawer` exist, but `globals.css` uses `100` and three modules use bare 1 and 2.

Accessibility has a good base: skip link, visible focus, reduced motion, named regions, full content without scripts. Still open: one axe finding on the games-list links (it goes with T31), and no check yet with a screen reader or outside Chrome (T17).

## Tests, CI and tooling

Tests are strong where logic lives and absent where the reader looks: in the browser. CI itself is well built: three jobs, the smoke run on Ubuntu and Windows, actions pinned by commit, frozen installs, and a 3-day wait on new releases.

1. **No browser test is in the repo.** Layout, overflow, keyboard and axe checks were run from throwaway scripts outside the repo (D94) and deleted after each task. The squad task’s visible bugs were found by eye: text overflowing below 1,050px, seen by the owner in the mockup, and a badge covering the first letter of names, seen in a screenshot of the built page. Playwright (T17) is fifth on the roadmap; it should be first or second. Start with what T30 checked by hand: no sideways scroll from 320 to 1280, no text past a card’s edge, axe clean, on one page per sport.
2. **Many tests read the committed slice.** `test_app_real_data.py`, `test_squad_real_data.py` and others assert exact numbers from the 469 committed games. T32 changes every one of them. Before T32, move the pinned facts to a small fixture folder under `tests/`, and let tests on the real data check invariants only.
3. **Style rules are enforced by regex parsers written as tests** (`no-red` 259 lines, `tokens` 204, `class-names` 163, `contrast` 124). They work and they are the price of having no stylelint. Keep them, but the next rule that needs real CSS parsing is the point to add a parser instead.
4. **No size or speed budget.** Nothing fails when a page doubles in weight. Add one check to the smoke run once the caching model is chosen.

## Docs

The docs match the code, but three that the entry points name are not in the repository, and the decision log has become hard to scan.

1. **Tracked files point at untracked docs.** `.gitignore` keeps `docs/README.md`, `docs/api.md`, `docs/frontend.md`, `features.md`, `launch-phases.md`, `dev-roadmap.md` and every task file out of git. `CLAUDE.md`, which is tracked, opens with “Read `docs/README.md` first” and points to `docs/frontend.md` and `docs/api.md`; so do `data-pipeline.md` and `decisions.md`. A fresh clone has none of them, and they exist on one machine only. Track at least the README, `api.md` and `frontend.md`.
2. **Decision rows have become essays.** D83 and D100 are over 200 words inside one table cell, and the tables in `frontend.md` read the same way. A log is for scanning: one or two sentences a row, with the detail in the doc the row names. Trim rows as they are touched.
3. **No doc says what runs today.** `stack.md` and `schema/` describe the target (Postgres, a worker, sign-in, 39 tables), and the schema README already lists four rounds of differences from its SQL. `architecture.md` is still “to write”. Write it as one page of what exists now; the five steps under System design are its start.

## Change list

Twenty-two changes in four groups, by when they must land. Effort: S is a day or less, M a few days, L a week or more.

### Now: one small hardening task

1. Make a season with titles and no games reachable (bug 1). S
2. Build into a temporary folder and swap; save `ids.json` last (bug 2). S
3. Add a Hebrew error page and a timeout on the API call (bug 3). S
4. Read the data folder from the environment; the API stops importing the pipeline’s command file (bug 4). S
5. CSS basics: global `box-sizing`, text sizes in rem, z-index tokens, a `cx()` helper, tidy `team-tabs.tsx`. S
6. Track `docs/README.md`, `api.md` and `frontend.md` in git. S

### Before the whole wiki goes in (T32)

7. Identity by wiki page ID with an alias map; T11 widened to people and venues. L
8. Build problems as records instead of text. M
9. A fast data check, and a hash-only check when the API starts. M. **Done** (T43, D112)
10. Test fixtures apart from the committed data. M
11. Count the season pages that carry captains and staff, and stop on a sharp fall (bug 5). S

### Before more pages (T29 and after)

12. Browser tests in the repo: T17 moved to the top of the list. M
13. The caching model: `data_version` as the key, one small menu answer, no `connection()` in the layout. M
14. The storage seam one level down, with `api/pages/`; rename the season endpoint in the same change. M
15. One DOM per block, starting with the games list in T31. Part of T31
16. Search-engine basics in every page’s metadata, plus `robots` and a sitemap. M
17. A staging deployment from `main`. M
18. A test for the spacing token rule (T27). S

### When the code is next touched

19. Back-end names: `…Row` for stored rows, shared literals once, wiki table names once, one slug function, derived enum names, typed assembly.
20. Front-end moves: labels per page, one breadcrumb type, `nameParts` in shared `lib/`, `nav.ts` using the parsers in `params.ts`.
21. Trim long decision rows, and write `architecture.md` as what runs today.
22. Decide question O3: is the API public, and if not, block the `/api/*` rewrite in production.

### Effect on the roadmap

The order this suggests: the hardening task, then T31 (games list), T17 (Playwright), T11 (widened), T32 (the whole wiki), then caching and the storage seam before T29 (player page). Caching is the parked T18; it should come back into the ten.
