# Data pipeline

Status: current. Python project in `backend/` (uv, package `maccabipedia`); the read API shares it (`api.md`). The wiki is only read, never written (D51).

## Folders

```
backend/src/maccabipedia/
  domain/                        shared by build and API; imports nothing from dataset/ or api/
  dataset/                       the build; tables/ one module per output table, no file access
data/
  raw/cargo/                     manifest.json and the files below
    games/ achievements/ players/  {f,b,v}_<table>/<1976-77>.json
    lookups/                     {f,b,v}_opponents, stadiums, competitions, profiles, title_games, songs, season_tables (one file, no sport)
    season_pages/, items/        {b,v}_season_pages.json; ticket, poster, program, scarf
  chords/                        hand-written <wiki page id>.cho (below)
  ids.json                       the ID registry
  static/                        manifest.json, seasons.json, venues.json, people.json (shared), <sport>/... (below)
```

Everything else in `data/` is committed. Commands: `CLAUDE.md`, Layout. `--data-dir` defaults to `$MP_DATA_DIR` (empty counts as unset), else `<repo>/data`; `mp-api serve` reads the same variable. `refuse_inside_repo` always uses the checkout, never the variable.

## Safe build (D109)

- **Order:** write `static.new/` and `ids.json.new` (never into the live `ids.json`), check `static.new/`, swap `static` to `static.old` and `static.new` to `static`, replace `ids.json` in one atomic step (a failure undoes the swap), delete `static.old/`. A build that fails before the swap changes nothing; a dry run swaps even after a failed check, since that is its purpose.
- **Crashes:** the next build runs `recover` first (puts `static.old/` back if `static/` is missing, deletes leftovers). After a crash between the swap and the registry replace the data is new and the registry old; the same raw files give the same IDs, and the static up-to-date test stops that state being committed.
- **Windows:** a held folder cannot be renamed: retried 2 s, then the old one is put back.
- **Fall check (T72, D163):** new `row_counts` against the `static/manifest.json` being replaced, one error listing every fall, before the swap: games per sport and season, any loss; lineups per sport and season, under 90% (a raw manifest can list games but no players and build silently); seasons with a captain, with staff, and season tables, under half. `--accept-fall` lets all through; a dry run only warns in `refusals.txt`; an unreadable old manifest is a warning. The comparison is `falls.py`, shared with the export.

## The whole wiki (D100, D101)

- **Export:** always every season: each games and titles table is asked for its seasons and counts; a label that is not `YYYY` / `YYYY/YY` stops it. It may write into the repo's `data/`. The manifest is saved after every file, so a killed run resumes; a file whose count differs from `COUNT(*)` is refetched.
- **Export guards (T72, D163):** a short answer (a table being rebuilt) would drop seasons, then their games. Against the old raw manifest: *first guard*, right after discovery and before any file changes, games and titles per sport and season, any loss; *second guard*, per file before it is written (also in `--only season-tables`), games, titles and season tables any loss, other raw files under 90% (a smaller loss is a printed line),. A gain is never a fall; a renamed label is. `export --accept-fall` turns both off for that run. A killed accepted run needs the flag again. First run: nothing to compare. Item files (T57) may lose 10%.
- **Trial:** `build --dry-run` and a trial export go outside the repo; its IDs are throwaway: never copy them in.
- **Measured:** 8,729 games, 0 refusals, 294 warnings; build about 27 s.
- **Dry run:** strict and dry-run builds run **one path** and list the same problems; each stage leaves out the refused row and what hangs on it. The strict build writes nothing on a problem; the dry run goes on, writes `static/`, runs the check, writes every refusal and warning to `<dir>/refusals.txt` and exits 1 if any refusal.
- **Refusal rules (D100):**
  - Digits-only text arrives as a number: read through `numeric_text` (`conventions.md`).
  - Blank `HomeAway` is null (22 football games, 1923-1943); any other unknown value is refused.
  - Hour typos (`21"00`, `2000`) are read as meant, with a warning. A game date over a year outside its season's years is refused; within a year, a warning. Seasons sort by first year, then last (`1955` before `1955/56`).
  - A volleyball player row with no name, number or points is dropped with a warning; nameless with a value is refused. Goals of type 13 (disallowed) are not stored, like type 8.
  - A competition with no unique wiki row refuses its games and title entries, except `OWN_ROWS` (`tables/competitions.py`, D151): a unique wiki row always wins, two or more are still a refusal. The four flags of **every** lookup row are checked, used or not.
  - Achievements: `edition` (`1966/67`) is the entry's own `Season` when it differs from its page's label; key `(season, competition, edition)`; a repeat without an edition is allowed only on a season page over two years (football 1966/68, basketball 1958/60). A season with titles and no games (football 1937/38, 1943; volleyball 1972/73, 1985/86) is kept.
  - Volleyball's lookup keeps its name in `CurrentName`.
  - Names: invisible direction and zero-width marks are stripped in `canonical_text` and in the web's twin `searchKey` (one person was two); of the spellings of one `match_key` the shown name has the most quotes and geresh (a tie: the first met, T28).
  - A shirt number above 99 is dropped with one warning per game and number.
  - `validate_groups` also refuses a `group_name` that is no name in its group.

## Raw snapshot

- Exactly what Cargo returns (still HTML-escaped): one file per games table and season, per achievements table and season, per lookup table and sport, per players table and season.
- Every column is fetched (`cargofields`) plus `_pageName`, `_pageID`: a new field needs no re-export.
- Client: sequential, 1 s apart, paged by 500, 4 attempts, backing off 1 s * 3^n or `Retry-After` (at most 120 s); a cut-off answer is a failure.
- `raw/cargo/manifest.json`: per file the table, sport, season (null for lookups), fields, query, rows and sha256, plus exporter version and time. `table` and `query` keep the Cargo table names. The build reads only the files the manifest lists, never `cargo/config.py`.

## Static JSON

The row shapes are the Pydantic models in `domain/models.py`. What the code cannot say:

- Table-shaped (D56): one row per record, references by ID, UTF-8, LF, indent 2, rows sorted by `id` (games by `played_on`, then `id`).
- Shared across sports: seasons (same span), venues (a hall is one place), people. Per sport: teams, competitions, games (a club's football and basketball teams differ; D59, D62). No `sport` field in any row; the folder is the sport.
- `competitions.json`: `shelf_rank` is null when a competition is on no shelf. `achievements.json` keeps the wiki's facts, unofficial entries included; `result` null is unknown or running; `edition` is null unless the wiki gives the entry's own year (D100); `won` is not stored (D58).
- `lineups`: the same columns in every sport (D60). `football/events`, `basketball|volleyball/player_lines` and `periods` exist for the sports that have them. `officials`: head coaches only, from the raw games' `CoachMaccabi` / `CoachOpponent`.
- `profiles.json`: `position` is one integer enum across sports (D102); details in "Squad data". `season_captains.json` and `season_staff.json` (basketball, volleyball): staff are names only, no person IDs.
- `manifest.json`: format version (5 since T78: `season_tables.json`), raw manifest sha256, row counts per file, and `file_sha256`: the SHA-256 of every other static file by relative path.
- The display name comes from the sport's lookup when exactly one row matches, else from the game's value.

## ID registry (`data/ids.json`, D57)

| Kind | Key |
|---|---|
| game | `game:wiki:<_pageID>` |
| season | `season:1976/77` |
| venue | `venue:<match_key>` |
| team | `team:<sport>:<match_key>` |
| competition | `competition:<sport>:<match_key>` |

- One ID space for all kinds and sports, so an ID alone names a record (URLs, the future `entities.id`). The registry returns an existing ID; new keys get the next IDs in sorted key order, so the result does not depend on file order.
- IDs are never changed or reused. Commit `ids.json` with the data.
- Names across renames (T11, D140): `teams`, `competitions`, `venues` rows carry `group_id`, teams also `group_name`. Clubs group by the lookups' `CanonicalName`, competitions by `CurrentName` (their `_pageID` is one shared list page), per sport; venues by `SAME_VENUE` in `tables/groups.py` (the lookups group none; the bare `בת ים`, `יבנה`, `פתח תקווה`, `רחובות` are volleyball halls, so out). Lookup rows that disagree: no group, a warning. Mergers are grouped as the wiki does.

## Adding a season

1. `uv run mp-data export` (needs no config: it asks Cargo for every season; fetches only what is missing).
2. `uv run mp-data build`. It stops, listing by `_pageID`, any unknown enum value, bad hour, contradicting awarded score or `ResultOpt` mismatch; a new value is a decision (`decisions.md`), not a silent null.
3. Run the quality gate and `pnpm dev --then season-size` (D167); commit `data/raw/`, `data/static/`, `data/ids.json`. **After a change in `dataset/` run `mp-data build` and commit the result**: the rebuild test runs only in CI (skipped without `CI`), so a stale `data/static/` fails there.

## Players, events and periods (D94-D96)

- **Export:** each sport's players table has no season column, so it is queried by `_pageID IN (...)` for that season's raw games, in chunks of 60, `order by=_pageID,_ID` (the wiki's order breaks minute ties). Periods and coaches are already in the raw games.
- **People (D95):** keys `person:<sport>:<match_key>` (Maccabi players, coaches) and `stub:<sport>:<match_key>` (opponents); the wiki's disambiguator stays in the name (`טל בן חיים (החלוץ)`).
- **Lineups:** keyed by `line`, unique per game. Football: one row per player with any event, `played` null, `goalkeeper` from the wiki's subtypes 111 (starter) / 211 (bench), number 0 and negative = null, event-only lines `starter` null. Basketball: `starter` null for a whole side with none flagged, `played` from `IsPlayed`, `goalkeeper` null, number 0 kept (a real shirt, 110 raw rows), negative null. Volleyball: `Team` 2 is the opponent, `starter` null, a duplicate name with two numbers kept as two lines. Awarded games have no player rows.
- **Events:** goal / assist / yellow / second_yellow / red / sub_in / sub_out; `how` penalty / own_goal / header / free_kick / null (goal subtypes 30-39 are one known table; only 32 header, 33 own goal, 34 free kick and 35 penalty set `how`); minute 0 becomes null. A goal comes from type 3 only (a penalty goal's companion row is not a second goal). An unknown type or subtype stops the build, listing page IDs.
- **Player lines:** basketball null points with minutes become 0; volleyball null is 0 when any player of the side has points, else null for the whole side (names-only seasons).
- **Periods:** half / quarter / overtime / set / golden_set. Written only when every period of the game is known and they add up: to the score in basketball, to the sets count and the points totals in volleyball; `TotalSets*` leaves the golden set out and `TotalPoints*` includes its points, and the check does the same. When they do not add up (e.g. basketball 52234's halves) no periods are written and the build warns; neither it nor goals that do not add up fail the build.

## Squad data (D102, D103)

- **Export (about 10 requests):** each sport's profile table whole; the wikitext of every basketball and volleyball season page (`api.php`, `prop=revisions`, 50 a request) into `season_pages/`. Football pages are not fetched (no staff or captain).
- **Matching:** Maccabi people only (coaches too), same sport, the page name without its prefix, by `match_key`. No match is no row and one warning per sport with the count; two pages for one key stop the build.
- **Positions:** the wiki's `MainPosition` codes map to one enum (`domain/squad.py`). Empty is null; unknown is null with a warning.
- **Season page text:** `קפטן` / `קפטנים` and `צוות מקצועי` (`name^role`), items split by comma or line break; a value may run over lines. A captain not in the lineups is a warning, left out. Staff exist only in volleyball pages; the head coach comes from the games, so a staff row with a head-coach role is dropped in the API. Football captains are derived from the lineups (`games.md`).
- **Personal details:** read from the same profile rows. Empty is null; `foot` (football only) is the wiki's `PreferFoot` code, 1 right, 2 left, 3 both. `birth_date` / `death_date` hold only what is known: `1987-07-25`, or `1909` when `DoB__precision` is 3 (year only); any other precision or shape stops the build. `height_cm` is whole cm, 100 to 250, else the build stops. A page stored twice with differing details gets null there and a warning; a differing position or flag stops the build.
- **Not stored:** captains from the lineups, games played, numbers, top scorers: derived (D58, D103).

## Title games (D106)

- **Export (3 requests):** each sport's wiki category `משחקי זכייה בתואר (כדורגל / כדורסל / כדורעף)` by `list=categorymembers` into `lookups/{f,b,v}_title_games.json`: one file per sport, season null.
- **An empty category stops the export** (a missing one also answers 200 with no members), as does a member that is not a page (games moved to a subcategory): nothing is written, so a badge never vanishes quietly. The build likewise stops on a sport whose file is missing or empty.
- **Build:** a game is a title game when its page ID is in its sport's file; `won_title` is written on every game. Members that are not among our games are one warning per sport with the count.
- **Gaps list (warnings, for the owner):** a won title (`shelf.is_won`, unofficial too) of a season and competition (`match_key`) with no marked game, and a marked game with no such title.

## Season titles (D83)

Every shelf rule is in `domain/shelf.py`, the one filter and order for every store (`api.md`). Order is a fact of the competition (`shelf_rank`): it reproduces the written order on all 226 season pages with `|הישגים=`; Cargo row order does not (volleyball 1991/92). Won is the result exactly `זכיה`, the only won word on the wiki; empty and `לא ידוע` are null; a league is the wiki's `League` flag.

- The build **stops**, listing all problems, on: a competition with no unique lookup row (its official flag is unknown, never guessed); an official competition not in `SHELF_ORDER`; a ranked competition that is not official; a result that looks like a title but is not `זכיה` (contains `זכי`, `אליפות`, `אלוף`, or is `מקום 1`); a season that differs from the file's; the same competition twice in a season (unless it has an `edition`, or the page covers over two years: D100).

## Songs (T49, D127-D129)

- **Export:** the song pages' wikitext, not Cargo columns, which lack "על השיר", the original song's link, the win season, the performer, the source link and the extras. Cargo `Songs` (`BranchId` 1001 / 1002 / 1003) gives only the page IDs; wikitext comes by `pageids`, 50 a request. It stops when the lists miss `COUNT(*)` or a page.
- **Parser** (`text/wikitext.py`): a whitelist, no HTML ever. Anything else (unknown parameter or tag, a note whose quote is not in the words, a malformed video link) is a build warning, never a refusal. A video ID is fixed where clear (`?si=` tails), else dropped.
- **Static:** `<sport>/songs.json`; IDs `song:wiki:<_pageID>`. Links stay wiki titles (`api.md`).
- **Lyrics are in `data/` (D127):** copyright text; the repo is private; the owner decides before it goes public.
- **Chord files (D129):** `data/chords/<wiki page id>.cho`, by hand: the song's whole words, one line each, an empty line between stanzas, with `[Am]` before the word it stands over; `{define: Am x02210}` gives a chord shape (six frets, low E first, `x` = not played); `{start_of_tab}` ... `{end_of_tab}` holds tab lines. With the marks removed the words must equal the wiki's, else the build warns and the song has no chords (never chords over the wrong words); an unknown `{directive}` is the same.

## Season tables (T78, D161)

- **Export:** the tables are in the wiki's template pages `טבלת ...`, not in Cargo. Listed by `allpages` (namespace 10, an empty list stops it), texts by `pageids`, 50 a request, into `lookups/season_tables.json`. A full export asks every time (no row count shows a change), writes only on a changed hash. `--only season-tables` (about 8 requests) keeps every other manifest entry, and stops with no manifest.
- **Static:** `<sport>/season_tables.json`, a row per table, **whole** (every row and note); only the API cuts it to 7 rows (`api.md`). The difference is derived.
- **Parser** (`tables/season_tables.py`): the sport is the renderer's name; a page with no renderer or table is skipped quietly. Rows are not uniform (a last field that is the difference, `0\` typos, `{{#switch}}` on European pages): the field count says the layout. Basketball: a signed last field means points unknown for the **whole** table. Name alone or all blank is a withdrawn team, kept.
- **Pages with no season, by page ID:** 2683 is 1934/35. 2677, 2681, 2685, 2703 are old copies of tables we have, 2776 a draft: skipped and named. A new one is skipped with a warning. A table of a season we have no page for is skipped and named too.
- **Refuses:** Maccabi not exactly once; a competition we lack that season; an unknown row shape. **Warns:** sums that do not add up (10: shown as the wiki has them), an unreadable number (null), two tables with one season, competition and stage, team names with no `team_id` (links by `match_key`, else the opponents lookup; basketball spelling misses many: `roadmap-notes.md`, Parked).

## Collectible items (T57, D168)

- **Export:** `export --only items` (64 requests, about 83 s), always fetched again: an edited tag shows in no count. `api.php` `allpages` in the file namespace by name prefix; raw files `raw/cargo/items/`. Cargo's ticket table keeps 6 old names and misses a file, so files are read, not Cargo.
- **Static:** `<sport>/items.json`, a row per item: kind, season IDs, game IDs, files. A file's own tag beats the media tag. A football ticket has no tag: its game is the one on its exact date. Equal `sha1` in one kind is one item; a programme is one booklet, not its pages. Season cards (`מנוי`) and handball are left out.
- **Date to season** (`domain/item_season.py`): our games that day; else the season whose span holds it; else the neighbour whose label has the year. None: not counted, warned.
- **Warns:** one line a sport and kind for files with no game (142 football posters), one a file left unplaced; a missing kind stops the build.

## Quality gate

- `build` and `check` run the row rules in `dataset/validate.py`; the files on disk must be exactly the manifest's `file_sha256` keys (an extra file fails). `build` also checks the result against `ResultOpt`. The field order is guarded by the hash and `test_static_up_to_date.py`, not by `check`.
- **What the API start covers (D112):** `mp-api serve` runs only the manifest part (`static_files.check_files`: manifest, format version, every file's hash) and then parses each file with its model; the row rules are `build`'s and CI's `mp-data check`. A single-file table missing from both disk and manifest is refused; a season file or folder missing from both is not noticed, so adding a table raises `FORMAT_VERSION` (`conventions.md`).
- **Test data (D111):** a small raw fixture (`backend/tests/dataset/fixtures/`) and a **sample** built from it in code (`tests/sample.py`) are built once a session; the store contract tests and the squad and app tests run on the sample. `test_real_data.py` checks the committed data by invariants only; `test_static_up_to_date.py` rebuilds the committed raw and expects byte-identical `data/static/`.
