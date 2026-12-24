# Read API

Status: current, after T04, T07, T15, T30, T31, T35, T36 and T43 (D64–D66, D82, D83, D94–D96, D102, D103, D105, D106, D108, D109, D112). Code in `backend/src/maccabipedia/api/`; the
contract is the committed `backend/openapi.json`. Writes, auth, paging and caching tags
are not built yet.

## Run

| Command (from `backend/`) | Does |
|---|---|
| `uv run mp-api serve [--data-dir PATH] [--host H] [--port N]` | Loads the data folder (`--data-dir`, else `$MP_DATA_DIR`, else the checkout) after `check_files` (manifest, format version, hashes; not the row rules, D112); a changed or missing file, a file that does not fit its model, a single-file table missing from both disk and manifest, or a missing `static/` stops start-up, with one line per problem naming the file (the message says to run `mp-data build`). Serves on `127.0.0.1:8000` |
| `uv run mp-api openapi [--check]` | Writes `backend/openapi.json` (deterministic); `--check` exits 1 if it differs. A test fails on drift (D12) |

## Endpoints (all GET, JSON, under `/api`)

| Path | operationId | Returns |
|---|---|---|
| `/api/health` | `health` | `{status, data_version, openapi_sha256}` (D85): `data_version` is opaque (static store: SHA-256 of `manifest.json`), `openapi_sha256` hashes the running app's spec as `mp-api openapi` writes it. The dev loop, `pnpm smoke` and the site's gate (D108) compare it with the checkout's |
| `/api/sports` | `list_sports` | Each sport with season and game counts (`season_count` includes seasons with titles and no games; `game_count` counts all games, unofficial too) |
| `/api/sports/{sport}/seasons` | `list_seasons` | Seasons with their record (official games only), those with titles and no games too |
| `/api/sports/{sport}/seasons/{season}/games` | `get_season_games` | The season, its record, its title `achievements`, all its games and its `squad` |
| `/api/sports/{sport}/games/{game_id}` | `get_game` | One game, with `previous` / `next` across the whole sport by date, and its `boxscore` (below) |

- `{sport}`: `football | basketball | volleyball`. `{game_id}`: the registry ID (D57,
  global: another sport's game or a team ID is a 404).
- `{season}`: the label with `-` for `/` (`1976-77`, `1999-00`); a single-year label is
  its own slug (`1937`). Pattern `^\d{4}(-\d{2})?$`. A label of any other shape stops
  the build (`validate.check`), not the start (D112).
- Any bad or unknown path value is 404 `{"detail": "Not Found"}`; the spec lists no 422.
- **A season with titles and no games** (T36; football 1937/38 and 1943 on the whole wiki, volleyball 1972/73 and 1985/86 too once T32 rules on their competitions; none in the committed slice): listed, and its season answers 200 with a zero `Record`, `games: []`, its `achievements` and a `squad` with no players or coaches. A season with neither games nor a shown title is a 404. `openapi.json` did not change.
- **After a schema change** (a model or route edit): `uv run mp-api openapi` in `backend/`, then `pnpm api:types` in `frontend/`. Until then the site's gate shows the 503 page (the API's `openapi_sha256` differs from `OPENAPI_SHA256` in `schema.gen.ts`); in development the page and the server log say so and name both commands (`frontend.md`).
- Importing `maccabipedia.api.cli` loads neither `maccabipedia.cli`, `cargo` nor `dataset.build` (a test checks it): `paths.py` and `console.py` hold what both commands share.

## Rules

- Enums are lowercase strings (`home | away | neutral | radius`, `win | draw | loss`,
  `awarded`, `penalties`); storage keeps integers (D58). `home_away` is null when the wiki
  leaves it blank (D100); `result` follows `games.md` (a shoot-out decides).
- Derived with `domain/rules.py`, never stored: `score` is the shown score (an awarded
  game shows the awarded score, `played_score` is null), `result` is null without a score
  (not a draw), the season `Record` counts the shown score in `scored` / `conceded`
  and `no_result` games only in `games` and `no_result`.
- **Official only (D82).** `CompetitionRef` carries `official`. The season `Record`
  (`games, wins, draws, losses, no_result, scored, conceded, clean_sheets`) counts only games
  of official competitions; the games list stays complete and the page filters on `official`.
  A clean sheet is a game whose shown opponent score is 0, so an awarded win counts; an
  awarded loss or a game with no score does not (`rules.is_clean_sheet`).
- **Competition kind (T31, D105).** `CompetitionRef.kind`: `league | cup | international | other`,
  from the competition's flags (`rules.competition_kind`), so every game and title entry carries it.
  No flag is `other`; should two ever be set, international wins over league, league over cup.
- **Titles (D83).** `SeasonGames.achievements`: `{competition, stage, title}`, official
  competitions only, already in shelf order (`shelf.season_shelf`: `competitions.shelf_rank`),
  never Cargo order. `title` is `championship` (a league won), `trophy` (another won) or null;
  a won entry has `stage: null`; an unknown stage is null too. The front end only puts words
  on it.
- **Title game (T35, D106).** `GameSummary.title: championship | trophy | null` (so `GameDetail` too; not `GameLink`), required, same values as `Achievement.title`: set when the game's `won_title` is true, whatever its result; `championship` for a league competition, else `trophy` (`shelf.won_kind`, shared with `title_kind`). The front end only puts words on it.
- **Boxscore (T15, D94–D96).** `GameDetail.boxscore: Boxscore | null`, one contract for every sport (D60), still one request per page (D65); null when the game has no player rows (awarded games have none). A part a sport lacks is `[]` or null:

  | Type | Holds |
  |---|---|
  | `Boxscore` | `sides` (two, Maccabi first), `periods`, `events` (football, wiki order), `extra_time` (football) |
  | `Side` | `side`, `team_name`, `coach: PersonRef | null`, `total_points` (volleyball: the sum of its set points), `players` (wiki order; each sport's page sorts it, D99) |
  | `PlayerLine` | `line` (unique per game), `person {id, name, placeholder}`, `number`, `starter`, `captain`, `goalkeeper` (football), `played` (basketball, volleyball), `basketball: BasketballLine | null`, `points` (volleyball; null for a side with none recorded) |
  | `BasketballLine` | the stat columns as the wiki stores them; a stat unknown for the whole game is null on every line |
  | `Period` | `kind` (half, quarter, overtime, set, golden_set), `number` within its kind, `maccabi`, `opponent`; empty unless every period is known and adds up |
  | `FootballEvent` | `line`, `side`, `event`, `how`, `minute` (null unknown), `counts_for`, `score_after` (null on every goal unless every goal has a minute and the goals add up to the played score) |

  The rules are in `domain/rules.py` (D96); `api/boxscore.py` turns one game's rows into the model, for any store.
- **Squad (T30, D103).** `SeasonGames.squad`, one request per page (D65), official games only (D82), built per request by `api/squad.py` over `domain/squad.py` (`games.md`):

  | Type | Holds |
  |---|---|
  | `Squad` | `coaches`, `staff`, `players` (already in the page's order: position, games, goals / points, name), `lineups_partial` (an official game with a result has no lineup or a short one: under 11 / 5 / 6 Maccabi lines) |
  | `SquadCoach` | `person`, `first_game`, `last_game`, `games`, `wins`, `draws`, `losses` (the hero's result rule; `draws` 0 in basketball and volleyball) |
  | `SquadStaff` | `name`, `role`: other roles from the season page's text (volleyball only today); a head-coach role is dropped |
  | `SquadPlayer` | `person`, `number`, `position` (null: "ללא עמדה"), `games` (0: listed, never played), `scored` (null when unknown on every line), `clean_sheets`, `captain`, `home_player`, `naturalized`, `foreign`, `top_scorer` |

  `position` is a lowercase enum string; the flags come from the profile, so no profile means no icons. Size: 43 players about 11 KB.
- `wiki_page_name` is the wiki's exact title, for later redirects.

## Structure

- `routes.py` (thin, one `Store` call each) -> `store/base.py` (`Store` protocol, four
  sync methods) -> `store/static.py` (`StaticStore`, in memory). `assemble.py` builds the
  response models from dataset rows and rules, for any store (`boxscore.py` the boxscore, `squad.py` the squad). The rows' models and every rule live in `maccabipedia/domain/` (`enums`, `models`, `rules`, `shelf`, `season_slug`), which imports nothing from `dataset/` or `api/`. `schemas.py` is the contract. `StaticStore` also loads `achievements.json` and keeps each
  season's shelf, and indexes people, lineups, events, periods, player lines, officials and profiles by game or person, and the season's captains and staff; `season_record` in `assemble.py` is the one official-only count.
- A `PostgresStore` later implements `Store`; `tests/api/test_store_contract.py` runs on the
  test sample (D111), and a new store joins as one more `store` parameter.
- Sync routes (D33). No CORS: Next forwards `/api/*` (D32).
