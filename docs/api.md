# Read API

Code in `backend/src/maccabipedia/api/`. The contract is the committed `backend/openapi.json`: **what a field means is said there**, by its name (`grep`), and not here. The rules of one page's answer are in that page's doc, "Data rules". Commands: `backend/CLAUDE.md`. Not built: writes, auth, paging.

## Run

- `mp-api serve` loads the data folder after `check_files` (manifest, format version, hashes, and that every table has its files; not the row rules, D112), then works out each official game's appearances (D183). Start about 12 s, memory about 310 MB (whole wiki, 2026-12-28), and up to 64 MB of kept answers; both grow with the games. What was loaded is frozen (`gc.freeze`), or a full memory clean-up stops the API for half a second.
- **New data while it runs** (T132, `api/reload.py`): `mp-api serve` looks at `static/manifest.json` every 3 s and, when it changed and stayed so for two looks, loads it in a thread and swaps: 12 s from the build to the site. The web server then drops its own kept answers by the new `data_version`. Refused data is one error line and the old stays up, until the manifest changes again; a file that could not be read is tried again. **Cost:** memory goes to about 570 MB and stays there (room for two loads); during a load the slowest answer takes 0.3 to 0.6 s, and one stop of up to 0.8 s follows the swap.
- At the start, a changed or missing file, one that does not fit its model, or a missing `static/` stops the start, one line per problem naming the file.
- `/docs`, `/redoc` and `/openapi.json` are 404 unless `--docs` (a flag, so no setting leaks in; the dev loop passes it; the contract hash is the same both ways). The API sends `nosniff` and no `server` header itself (D149).
- **After a schema change** (a model or route edit): `uv run mp-api openapi` in `backend/`, then `pnpm api:types` in `frontend/`. Until then the site's gate shows the 503 page. A test fails on drift (D12).
- Importing `maccabipedia.api.cli` loads neither `maccabipedia.cli`, `cargo` nor anything of `dataset` (a test).

## Endpoints (all GET, JSON, under `/api`)

One request per page (D65). `<sport>` below stands for `/api/sports/{sport}`.

| Path | Returns |
|---|---|
| `/api/health` | `data_version` (opaque: SHA-256 of `manifest.json`) and `openapi_sha256`, the running app's spec. The dev loop, the browser tests' setup and the gate compare it with the checkout's (D85, D108) |
| `/api/sports`, `<sport>/seasons` | Counts, and every season with its record. The site no longer calls the second; tests and later pages do |
| `/api/menu` | The menu's one small answer: 4 newest seasons per sport (T18) |
| `/api/pages` | Every address that has a page; the gate answers 404 for any other. **A new kind of page is added here and in `lib/page-exists.ts`**, or its addresses pass the gate unchecked |
| `<sport>/seasons/{season}` | Season page |
| `<sport>/games/{game_id}` | Game page |
| `<sport>/opponents/{opponent_id}` | Opponent page; `/leaders/{kind}/{stat}` one list whole, on a press; `?name=` one of the club's names |
| `/api/players/{player_id}` | Player page |
| `<sport>/players` | Players portal: a small row per player; `/squad`, `/leaders`, `/titles` its tabs and block; `/leaders/{kind}/{stat}` and `/titles/all` whole, on a press |
| `/api/songs`, `/api/songs/{song_id}` | Songs portal (no words), song page |
| `/api/titles` | Titles portal and the three cabinets: one kept answer |

- IDs are registry IDs, one space for all (D57): another sport's game, or a team's ID, is a 404. A person of two sports has one page per ID (T28 merges them).
- `{season}` is the label with `-` for `/` (`1976-77`, `1999-00`); a single year is its own slug (`1937`). A label of another shape stops the build, not the start (D112).
- **One answer has one address:** an ID is plain digits with no leading zero. Any other, a bad or unknown path value, an unknown query name or one given twice, is 404 `{"detail": "Not Found"}`; the spec lists a 422 only for the one route with a query, which never sends it.
- **A season with titles and no games** (football 1937/38 and 1943, volleyball 1972/73 and 1985/86) is listed and answers 200 with a zero record and empty lists. With neither it is a 404.

## Rules that cross pages

- Storage keeps integers, the API lowercase strings (D58). `score` is the shown score: an awarded game shows the awarded score and `played_score` is null. No score is no result, not a draw; such games count only in `games` and `no_result`.
- **Official only (D82).** A `Record` and every total count official competitions only; a season's games list stays complete and the page filters on `official`. A clean sheet is a shown opponent score of 0, so an awarded win counts.
- **Kind (D105):** `league | cup | international | other`, from the competition's flags; were two ever set, international wins over league, league over cup. A super cup and the Toto Cup are `other`: in leaders and numbers they count in `all` and have no tab; the games list and a player's career do show them, as "יתר המסגרות".
- **Titles (D83, D151):** `championship` (a top league won), `promotion` (a second-tier one: volleyball `ליגה א`, `ליגה ב`, `ליגה ארצית`), `trophy`, or null. Shelf order is `competitions.shelf_rank`, never Cargo's. The front end only puts words on it. A game's `title` has the same values, from `won_title`, whatever its result (D106).
- **A club is its group (D140):** `TeamRef.id` is the `group_id` everywhere, `name` the name of the time. A renamed league is one row the same way.
- **Known numbers:** one rule per stat, in `domain/known.py`. A basketball stat is recorded in a game when 2 or more Maccabi lines have it, or when the game's rebounds are recorded and any line of either side has it (D154: the bare rule blanked blocks in 470 of 1,810 games since 2000); shots go by their attempts. The page's shares: half of a player's games (D115), half of a season's (D162), 80% to name a leader (D153).
- **Who has a page:** `has_page` and `opponent_has_page` say so, so a link never leads to a 404.
- **A long list** is sent whole and filtered by the web server up to about 1,000 light rows (songs, a sport's players); a longer one (8.7k games, T13) gets an endpoint that filters and pages in the API (D137).
- **Answer sizes** are held by `test_real_data.py`; the largest player page is 34,000 characters.
- `wiki_page_name` is the wiki's exact title, for later redirects.

## Kept answers and cache headers (T124, D196)

- Every 200 under `/api/` is kept as finished bytes by its address (`answers.py`, 64 MB, least recently used out): a second ask reaches neither route nor store. **Not kept:** health, and games (2 ms each, 8,729 of them would push out the slow ones).
- **Kept as long as their data:** the store and its kept answers are one object (`Loaded`), taken once a request and replaced whole.
- **`ETag`** is a hash of the bytes, not `data_version`: the same data under changed code is another answer. Browsers and a CDN may keep an answer 60 s, then ask with `If-None-Match` (304). Health and every error are `no-store`.
- `HEAD` answers as `GET` without the body (uptime monitors).

## Request ID and logs (T62, D148)

- `x-request-id` in: used when it is a well-formed UUID, else a new one is made; out: always. The `/api/*` rewrite passes a browser's header through, so it is checked here.
- An exception before the answer began: logged once with its stack, answered 500 `{"detail": "Internal Server Error"}` (not in `openapi.json`). After it began: an `error` line and no `request` line. A cancelled request: neither.

## Structure

- `routes.py` (thin, one `Store` call each) -> `store/store.py` (`Store`: one method per endpoint) -> `store/read_model.py` (`ReadModel`: all that is worked out from the rows, once) -> `store/records.py` (`Records`: the plain rows). The builders are `pages/` (one file a page) and `parts/` (what pages share); the answers are `schemas/`.
- `store/static.py` only reads the files into `Records`. **Another store (Postgres) fills `Records` and repeats nothing**; `Store` is one class, not an interface: the API swaps data, not code.
- `SportFacts` (`parts/facts.py`) is a sport's rows and what is known of the whole sport; every page's rows and shared builder takes it. A list already cut to the official games is called `official_games` (`rules.official_games`, D82).
- Which seasons, players and clubs have a page: `domain/existence.py`, once, at the load; the build's "pages gone" asks it too.
- **Name index** (`parts/name_index.py`, T133): `one` gives the only holder of an exact name (the song links, `parts/links.py`), `find` every name with the text in it, as the lists' search boxes do (T13, T138).
- `parts/` never imports `pages/`; page files never import a store, `dataset/` or each other. `tests/test_imports.py` holds who imports whom.
- **A new kind of page** touches: its file in `pages/`, its schema, a method of `ReadModel` and of `Store`, the route, and, when not all of its kind have a page, `existence.py`, `SportFacts` and `/api/pages`; also `site_pages` (`dataset/pages.py`) and the name index.
- Rows' models and every rule live in `maccabipedia/domain/`. `official_record` in `assemble.py` is the one official-only count.
- **Appearances (`Found`, D183):** worked out once per official game with player rows and passed in the rows; no request calls `appearances()` (a test). Shared by all requests: never changed. **Trap for a store that sends fewer rows:** `found` must hold every such game of them; the squad and the leaders read a missing one as a game nobody played, with no error.
- Sync routes (D33). No CORS: Next forwards `/api/*` (D32).
