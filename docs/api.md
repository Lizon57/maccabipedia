# Read API

Status: current. Code in `backend/src/maccabipedia/api/`; the contract is the committed `backend/openapi.json`, so field lists live there, not here. Writes, auth, paging and caching tags are not built yet. Commands: `CLAUDE.md`, Layout.

## Run

- `mp-api serve` loads the data folder (`--data-dir`, else `$MP_DATA_DIR`, else the checkout) after `check_files` (manifest, format version, hashes; not the row rules, D112). A changed or missing file, a file that does not fit its model, a single-file table missing from both disk and manifest, or a missing `static/` stops start-up, one line per problem naming the file. Serves on `127.0.0.1:8000`. `/docs`, `/redoc` and `/openapi.json` are 404 unless `--docs` (a flag, so no setting leaks in; the dev loop passes it; the contract hash is the same both ways). The API sends `nosniff` and no `server` header itself (D149).
- `mp-api openapi [--check]` writes `backend/openapi.json` (deterministic); a test fails on drift (D12).
- **After a schema change** (a model or route edit): `uv run mp-api openapi` in `backend/`, then `pnpm api:types` in `frontend/`. Until then the site's gate shows the 503 page (`frontend.md`).
- Importing `maccabipedia.api.cli` loads neither `maccabipedia.cli`, `cargo` nor anything of `dataset` (a test checks it; the shared file checks are in `static_files.py`).

## Endpoints (all GET, JSON, under `/api`)

| Path | Returns |
|---|---|
| `/api/health` | `{status, data_version, openapi_sha256}` (D85): `data_version` is opaque (static store: SHA-256 of `manifest.json`), `openapi_sha256` hashes the running app's spec as `mp-api openapi` writes it. The dev loop, the browser tests' setup and the site's gate (D108) compare it with the checkout's |
| `/api/sports` | Each sport with season and game counts (`season_count` includes seasons with titles and no games; `game_count` counts all games, unofficial too) |
| `/api/sports/{sport}/seasons` | Seasons with their record (official games only), those with titles and no games too. The site no longer calls it (the menu and the season's neighbours have their own answers); tests and later pages do |
| `/api/menu` | Per sport its 4 newest seasons, newest first: the menu's one small answer instead of three full lists (T18) |
| `/api/pages` | Every address that has a page: per sport the season slugs and game IDs, then opponent group IDs (those with a page), player IDs (those with a page) and song IDs. The gate answers 404 for any other (T18, `frontend.md`). **A new kind of page is added here and in `lib/page-exists.ts`**, or its addresses pass the gate unchecked |
| `/api/sports/{sport}/seasons/{season}` | The season, its record, its title `achievements`, all its games and its `squad` |
| `/api/sports/{sport}/games/{game_id}` | One game, with `previous` / `next` across the whole sport by date, and its `boxscore` |
| `/api/sports/{sport}/opponents/{opponent_id}` | One opponent club's whole page (T19) |
| `/api/players/{player_id}` | A Maccabi player's whole page |
| `/api/songs` | Every song as a small row for the portal (T50): `id`, `name`, `sport`, `kind`, `season`, `organisation`, `youtube_id` (first video), `has_premiere_game`, `search` (`match_key` of names, tune and performer; never the words). Newest first, unknown season last; no parameters, the web server filters (D135) |
| `/api/songs/{song_id}` | One song's whole page (any sport) |

- `{sport}`: `football | basketball | volleyball`. `{game_id}`: the registry ID (D57, global: another sport's game or a team ID is a 404).
- `{player_id}`: a person's registry ID; one who took part in no official game, an opponent's player, a placeholder name or a coach who never played is a 404. A person of two sports has one page per ID (T28 merges them).
- `{season}`: the label with `-` for `/` (`1976-77`, `1999-00`); a single-year label is its own slug (`1937`). A label of any other shape stops the build (`validate.check`), not the start (D112).
- Any bad or unknown path value is 404 `{"detail": "Not Found"}`; the spec lists no 422.
- **A season with titles and no games** (football 1937/38 and 1943, volleyball 1972/73 and 1985/86): listed, and its season answers 200 with a zero `Record`, `games: []`, its `achievements` and a `squad` with no players or coaches. A season with neither games nor a shown title is a 404.

## Rules

Conventions (enums, paths, versioning): `conventions.md`, API.

- Storage keeps integers, the API lowercase strings (D58). `home_away` is null when the wiki leaves it blank (D100); `result` follows `games.md` (a shoot-out decides).
- Derived with `domain/rules.py`, never stored: `score` is the shown score (an awarded game shows the awarded score, `played_score` is null), `result` is null without a score (not a draw), the season `Record` counts the shown score in `scored` / `conceded` and `no_result` games only in `games` and `no_result`.
- **Official only (D82).** `CompetitionRef` carries `official`. The season `Record` counts only games of official competitions; the games list stays complete and the page filters on `official`. A clean sheet is a game whose shown opponent score is 0, so an awarded win counts; an awarded loss or a game with no score does not (`rules.is_clean_sheet`).
- **Competition kind (D105).** `CompetitionRef.kind`: `league | cup | international | other`, from the competition's flags (`rules.competition_kind`). No flag is `other`; should two ever be set, international wins over league, league over cup.
- **Titles (D83).** `SeasonGames.achievements` are official competitions only, already in shelf order (`competitions.shelf_rank`), never Cargo order. `title` is `championship` (a top-tier league won), `promotion` (a second-tier one: volleyball `ליגה א`, `ליגה ב`, `ליגה ארצית`, D151; counts as a title), `trophy` (another won) or null; `edition` is the year of a competition played twice in a season (`1966/67`), else null; a won entry has `stage: null`; an unknown stage is null too. The front end only puts words on it.
- **Title game (D106).** `GameSummary.title` (so `GameDetail` too; not `GameLink`) has the same values: set when the game's `won_title` is true, whatever its result (`shelf.won_kind`, shared with `title_kind`).
- **Boxscore (D94-D96).** `GameDetail.boxscore` is one contract for every sport (D60), still one request per page (D65); its sides may have no players: a known coach, or period scores, still show (`extra_time` is then null). Null only when the game has nothing at all, or is awarded with no player rows. A part a sport lacks is `[]` or null. Rules are in `domain/rules.py` (D96); `api/boxscore.py` turns one game's rows into the model, for any store.
  - `Boxscore.sides` are two, Maccabi first; `players` come in the wiki's order and each sport's page sorts them (D99).
  - `FootballEvent.score_after` is null on every goal unless every goal has a minute and the goals add up to the played score.
  - `Period` is empty unless every period is known and adds up. A basketball stat the game did not record is null on every line; one rule decides (`appearances.recorded_stats`, D154): 2 or more Maccabi lines have it, or the game's rebounds are recorded and any line of either side has it (the bare rule blanked blocks in 470 of 1,810 games since 2000).
  - `total_points` (volleyball) is the sum of its set points; `points` is null for a side with none recorded.
- **Squad (D103).** `SeasonGames.squad`: one request per page (D65), official games only (D82), built per request by `api/squad.py` over `domain/squad.py` (`games.md`).
  - `players` arrive in the page's order (position, games, goals / points, name); `position` is a lowercase enum, null for "ללא עמדה"; `games` 0 means listed, never played; `scored` is null when unknown (football: goals known in under half of his games); `scored_partial` (football: some game's goals are not known, so `scored` is a floor, shown `*`); `scorers_ranked` is false when goals or points are recorded in under 80% of the season's games: nobody is marked top scorer (D153).
  - The flags come from the profile, so no profile means no icons.
  - `lineups_partial`: an official game with a result has no lineup or a short one (under 11 / 5 / 6 Maccabi lines).
  - `SquadCoach` records follow the hero's result rule; `draws` is 0 in basketball and volleyball. `SquadStaff` holds other roles from the season page's text (volleyball only today); a head-coach role is dropped.
- **Opponent page (T19, D141, D142).** `GET /api/sports/{sport}/opponents/{opponent_id}` returns `OpponentPage`: one request per page (D65), official games only, built per request by `api/opponent.py` (pure, D134).
  - `{opponent_id}` is the group's `group_id` (D140); who has a page, and the 404 for a member ID, are in `pages/opponent.md`. `GameDetail.opponent_has_page` tells the hero whether to link.
  - **`views`: counting is done once per view in Python** (D134), not in the browser: the first has `name` null (all names), then one per name, latest game first; a club with one name has only the first. Each holds the record, rows per competition (`id` is the competition's `group_id`, so a renamed league is one row) and per place (home, away, neutral; radius joins neutral), and `memory` (game IDs; the object is null with 5 games or fewer). `games` are shared by all views, newest first; `opponent.name` on a game is the toggle's key.
  - The biggest-win order is `win_rank` / `loss_rank` in `domain/rules.py`. `Record` is in `schemas/common.py`; `official_record` (was `season_record`) is the one official-only count. No collectibles field until T57.
- **Player page (D113-D115).** `GET /api/players/{player_id}` returns `PlayerPage`: one request per page (D65), official games only (D82), built per request by `api/player.py` over `domain/appearances.py` (what one player did in one game, and the `Totals`; the squad uses it too) and `domain/career.py` (periods, title rows, the opponents list). About 25 KB gzip for the heaviest page measured (368 KB raw). Seasons, periods and title years come oldest first; the page turns them round. `?` fields are null when unknown. The slowest answer may take 100 ms (was 50, D101).
  - Birth and death dates are `1987-07-25`, or `1909` when only the year is known.
  - Kinds come in the order league, cup, international, other, their competitions most games first; opponents are the 15 with the most games (then name), cut after joining a club's names, `opponent_count` the whole number. A club is one row under `group_name`, the name in Maccabi's latest game against it; `TeamRef.id` is the club's `group_id` everywhere (T11, D140), `name` the name of the time.
  - **Who has a page:** a Maccabi person with `took_part` (`games.md`) in an official game and no placeholder name; whole wiki 803 football, 416 basketball, 268 volleyball = 1,487. `PersonRef.has_page` (in the squad, the boxscore and the page itself) says so, so a link never leads to a 404.
  - **Periods and `current` (D114):** a period splits only where he missed a *known* season (an official game with a full Maccabi lineup somewhere); `current` when no known season follows his last. 117 football, 44 basketball and 43 volleyball players have several periods on the whole wiki.
  - **Titles (D113):** won entries of the seasons he took part in; a league is one `championship` row, the rest group by the competition's `current_name`, in shelf order (`shelf.TITLE_GROUP_NAMES` renames two, one `יורוליג` as `גביע אירופה`). Basketball: equal to the wiki's own count for 362 of 403 players; the 41 that differ are ours on purpose (25 are 2025/26 and 2026/27 not yet counted there, 14 from 1953-1966 where the wiki misses cups, 2 count fewer seasons than the lineups show).
  - **Unknown numbers (D115, D154):** `scored` and the per-sport totals are null when no game of the row records them; a basketball stat is recorded by the rule above (shots by their attempts) and shows when recorded in at least `MIN_SHARE_RECORDED` (half) of the row's games, else null (one stray value, rebounds in 28 games of 1980/81, is no record).
  - **Old football (D152):** goals are known in a game when it has Maccabi lines and the goal events that count for Maccabi reach its score (0 needs none; an awarded game with a lineup is known); `scored` is null when known in under half of his games, else the sum, with `scored_partial` for the `*`. Assists are known from the season 1972/73, cards from 1971/72 (`ASSISTS_FROM`, `CARDS_FROM`: by season, never date), so `assists`, `yellow`, `red` are null when none of his games is, else the sum of those games (`assist_games`, `card_games` count them; below `games` is a `*`); `penalties` is null with `scored`. A game page still shows every event it has. So a basketball row can show null where its parts have numbers, and a stat's rows can add up to less than the total (never more). Wins, losses and draws follow the shown-score rule; eight basketball careers with a drawn game have wins plus losses one short of the games (accepted).
  - Shirt numbers over 99 are dropped by the build (a warning), not here.
- **Song page (T49, D127-D128).** `GET /api/songs/{song_id}` returns `SongPage`: one request per page, never other songs' words; `{song_id}` is the registry ID (`song:wiki:<_pageID>`), unknown is a 404. Built by `api/song.py`.
  - **Structured text, never HTML (D128):** words, "על השיר", notes and extras are lists of `TextRun` / `LyricRun` (text, bold, outside `url`, optional `link`, a chord, a `source` number), so the front end draws them without parsing.
  - **Links are resolved by the store at start:** `static/` keeps wiki titles (`עונת`, `משחק:`, `שיר:`, a person), the store turns each into a `PageLink` only when we hold the page (a person with `has_page`, the sport's prefix `כדורסל:` / `כדורעף:`); T32 turns more on with no change here. No `link` means plain text.
  - Derived at load over all sports, never stored: same-tune songs (original name and performer both known and equal), other songs of a player (his sport) and of an organisation.
  - `LyricLine.notes` lists the line notes starting in the line (several may share one); `chords` is null when the song has none. `videos[0]` is the main one.
- `wiki_page_name` is the wiki's exact title, for later redirects.

## Request ID and logs (T62, D148)

- `x-request-id` in: used when it is a well-formed UUID, else a new one is made; out: always on the response. The `/api/*` rewrite passes a browser's header through, so it is checked here.
- An exception before the answer began: logged once with its stack, answered `500` with `{"detail": "Internal Server Error"}` (the shape of our other errors; not in `openapi.json`).
- An exception after the answer began: an `error` line, no `request` line. A cancelled request (the reader left): neither.

## Structure

- `routes.py` (thin, one `Store` call each) -> `store/base.py` (`Store` protocol; `RecordStore` writes each endpoint once: a row method, then one builder) -> page files (`site`, `season`, `game`, `player`, `song`: a page's rules and its answer from rows) -> `squad`, `boxscore` -> `assemble.py` (parts several pages share) -> `schemas/` (the contract, one module per page, no re-exports: import the page's module). `store/static.py` (`StaticStore`, in memory) only reads files and returns rows; a Postgres store implements the same row methods (D134). Page files never import a store, `dataset/` or each other; `store/static` never imports `schemas`. The rows' models and every rule live in `maccabipedia/domain/`, which imports nothing from `dataset/` or `api/`. `official_record` in `assemble.py` is the one official-only count.
- A `PostgresStore` later extends `RecordStore`; `tests/api/test_store_contract.py` runs on the test sample (D111), and a new store joins as one more `store` parameter.
- Sync routes (D33). No CORS: Next forwards `/api/*` (D32).
- **Song count (T68, D150).** `SeasonGames.song_count`: the songs of the season's sport and label, counted at the API's start (`SongIndex.season_count`) and passed in through `SeasonRows`; the season page links the songs page with that filter, so the two numbers must agree (`test_real_data.py`).
- **Leaders (T42, D143).** `SeasonGames.leaders` (null when nothing is recorded): `kinds` (`all`, then league, cup, international with games), each with every list of the sport, `rows` as [index into `people`, value], best first, ties by name, zero left out; `rows` is empty when `recorded` is 0. `LeaderList.ranked` is false on a season page when a stat is recorded in under 80% of the kind's games (`MIN_SHARE_NAMED`, D153): `rows` empty, `count` 0, the page says there is not enough data; always true on the opponent page. Official games only; a super cup counts in `all` only. Built by `api/leaders.py` over `domain/leaders.py`; place and notes are the front end's.
- **Opponent leaders (T60, D144).** `OpponentView.leaders` (null when nothing is recorded), one per view, same shape as the season's. `LeaderList.count` is everyone above 0; `rows` is at most 30 (`LEADER_ROWS`), `people` only the rows sent. Season pages send every row, so `count` equals their length.
