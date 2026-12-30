# New site — data model

**Written 2026-11, not kept current** (T123): a plan, not what is built. Tables built since with no line here: `songs`, `season_tables`, `items`, `albums`, `current_squad`; their shapes are in `domain/models.py`.

PostgreSQL 18 + pgvector + pg_trgm. **This is the target design, not built here yet.**
The SQL files next to this README are the reviewed draft (one column added since: `won_title`), as it became migration 0001 on
the `oren-playground` branch (2026-11-23). In this repo the schema is grown brick by brick
(D52): each brick builds only the tables it needs, starting from this design.

| File (in this folder) | What |
|---|---|
| `01_core.sql` | entities (with `version` for edit conflicts), seasons, people, teams, venues, competitions, name aliases, tags |
| `02_games.sql` | competition stages, games (all sports), periods, officials, lineups, videos, series |
| `03_sport_facts.sql` | football events, basketball and volleyball player lines, achievements |
| `04_collections.sql` | kits, songs, tifos, books, stickers, scarves, memorials |
| `05_content_media.sql` | slugs (URLs), media files and links, users, revisions, search |
| `06_read_side.sql` | **dropped (D197)**: precomputed stats views; its results ignore awarded games and shoot-outs |
| `07_jobs.sql` | the job queue (added in M1) |

## Changes since the draft (T01, D58–D63)

What the static JSON built in T01 does differently; the
Postgres migration must follow this, not the draft.

| Draft | Now | Decision |
|---|---|---|
| One `games`, `teams`, `competitions` table with a `sport` column | One table per sport (`football_games`, `basketball_teams`, …), no `sport` column, identical columns; `seasons` and `venues` shared; IDs stay in one space; a cross-sport query is a `UNION ALL` view | D62, D57, D60 |
| `stage_id`, `match_day`, `leg` | `fixture` text (the wiki's `Leg`, e.g. `מחזור 33`, `חצי גמר`); no stages table yet | D63 |
| (none) | `won_title` boolean: the wiki's title-game categories, by page ID (T35); stored, not derived | D106 |
| `is_awarded` boolean | `awarded` 1 technical win / 2 technical loss / null | D58 |
| `awarded_maccabi`, `awarded_opponent`: the technical score | `awarded_maccabi`, `awarded_opponent`: null override; default per sport is a backend constant (football 3:0, basketball 20:0, volleyball 3:0); `score_*` hold the played score only | D61 |
| `shootout_maccabi`, `shootout_opponent` | `penalties` 1 won / 2 lost / null (Cargo has no shoot-out score) | D58, D59 |
| `home_away` home / away / neutral | `home_away` 1 home, 2 away, 3 neutral, 4 radius | D58 |
| Result and weekday | Neither stored: the result is derived, the weekday is computed from `played_on` | D58 |
| `went_to_extra`, `series_id`, `summary` | Not built yet | D52 |

## Changes for season titles (T07, D82, D83)

| Draft | Now |
|---|---|
| `achievements.result NOT NULL` | Nullable: null is an unknown or running result. `edition` added (`1966/67`, null when the wiki gives none); key `(season_id, competition_id, edition)`. A duplicate stops the build, except entries without an edition in a season over two years (1958/60; D100) |
| No order for a season's titles | `competitions.shelf_rank int`, null when on no shelf; the order of a shelf, set from `SHELF_ORDER` in `domain/shelf.py` |

## Changes for boxscores (T15, D94–D96)

| Draft | Now |
|---|---|
| `game_lineups` keyed `(game_id, person_id)`, `is_starter` not null, `played` default true | `lineups` keyed by `line` (unique per game; two people can share a name on a side), `starter` null when the wiki does not flag starters, `goalkeeper` added, `played` null in football; `person_id` points at the shared `people` (opponent players and coaches are stubs, D37), per sport |
| `football_events` with `person_id`, `side`, `added_time`, `part`, `related_id`, penalty event types | `events` with `line` (the player's side comes from it), no added time (minute 93 = 90+3), no part, no link between events; a penalty goal is a goal with `how` penalty |
| `basketball_player_lines`: `fg_made` (2 + 3), `reb_off` / `reb_def`, `tech_fouls` | The wiki's columns: `two_made` / `two_att` (2-pointers only), `rebounds` (total), no technical fouls; an all-zero stat for the game is unknown, not 0 |
| `volleyball_player_lines.points` | Same, null for a side with no recorded points |
| `game_periods`: `period_kind`, `period_no` | `periods` per sport, columns `kind` and `number` (counts within its kind); written only when they add up |
| `game_officials` | Head coaches only, as `officials` (`role` head_coach, the opponent's a stub) |
| `name_aliases` for a club's names | Every name keeps its own `teams` row; `group_id` (lowest ID of the group) and `group_name` join them; competitions and venues have `group_id` too | D140 |
| `venues`: no place, one name | `city` and `country` from the wiki's page of the place (T146); `group_name` is the name shown for all its rows. `games.venue_id` is the only reference to it, and points at the row of the name the game used (T147) |
| `season_summary` view | Must count official games only and add clean sheets (D82); the shelf is `WHERE c.is_official ORDER BY c.shelf_rank` |

## Changes for the season squad (T30, D102)

| Draft | Now |
|---|---|
| `person_sport_profiles`: `main_position` text, `positions[]`, `main_number`, `roles[]`, `is_home_grown`, `is_foreign`, `whole_career`; `person_spells` | `<sport>/profiles.json`: `position` (one integer enum across sports), `home_player`, `naturalized`, `foreign`, the personal details (`foreign_name`, `birth_date` and `death_date` as text, a year alone when only it is known, `birth_city`, `birth_country`, `height_cm`, `foot`; T29), `wiki_page_id`, `wiki_page_name`, per person and sport; no number but football's `main_number` (the rest from the lineups, D103), no spells yet |
| `season_captains` from `Volleyball_Season_Captain` | `season_captains` for basketball and volleyball, read from the season pages' wikitext; lineup captains are derived (more than 5 games), never stored |
| Staff in `person_spells` | `season_staff`: `season_id, line, name, role`, names only, no person IDs until a page needs them |

## Three rules

1. **Every addressable thing is an `entities` row.** Its own table's PK is an FK
   to it, so slugs, media, revisions and the blocks area get real foreign keys.
2. **Facts once, by ID.** No names as references, no copied values, no derived
   counts on source rows. Name spellings live only in `name_aliases` (built instead as `group_id`, above).
3. **Same columns in every sport.** Games, teams and competitions are one table per
   sport with identical columns (D62, see "Changes since the draft"); only football
   events and basketball/volleyball box scores differ in shape.

## Where each Cargo table goes (65 → 39 tables + the job queue + read side)

| Cargo today | New |
|---|---|
| Football_Games, Basketball_Games, Volleyball_Games, Football_Games_Metadata | `games` |
| the ~30 quarter / half / set / overtime columns | `game_periods` |
| Games_Referees, Volleyball_Games_Referees, Coach*/Refs columns | `game_officials` |
| Games_Videos, *Video/*Video2 columns | `game_videos` |
| Games_Events (types 3–8) + 3 mapping tables | `football_events` |
| Games_Events (types 1, 2, 9: started / bench / captain) | `game_lineups` |
| Basketball_Player_Game_Events_Summary | `game_lineups` + `basketball_player_lines` |
| Volleyball_Players_Game_Events | `game_lineups` + `volleyball_player_lines` |
| Profiles, Basketball_Players, Volleyball_Players, *_Staff | `people` + `person_sport_profiles` + `person_spells` |
| Opponents, Basketball_Opponents, Volleyball_Opponents | `teams` + `name_aliases` |
| Stadiums, Football_/Basketball_/Volleyball_Stadiums | `venues` + `name_aliases` |
| Competitions (×3) + *_Competitions_Map (×3) | `competitions` + `name_aliases` |
| Achievements (×3) | `achievements` |
| Volleyball_Season_Captain | `season_captains` |
| Uniforms, Football_/Basketball_/Volleyball_/Handball_Uniforms | `kits` |
| Football_Games_Uniforms, Basketball_Games_Uniforms | `game_kits` |
| *_Game_Posters (×4), Basketball_Game_Tickets, Basketball_Game_Scarfs | `media_files` + `media_links` (role) |
| Songs, Songs_Videos, tiny_Original_Songs_Caralog | `songs` + `song_videos` |
| Tifo_MetaData, Maccabi_Books, Stickers_Pages/Singles, Scarves, In_Memory_Of | `tifos`, `books`, `sticker_albums` + `stickers`, `scarves`, `memorials` |
| Days_In_Week, Games_Results, Branches_Mapping, *_Positions, *_Professional_Roles | dropped: enums, or computed (`extract(dow …)`) |
| Win counts on players (ChampionsWinCount, …) | read side (`06`), never stored |
| Categories (not Cargo, 18,781 pages) | hand-assigned → `tags` + `entity_tags`; derived from data → list pages; maintenance → admin reports |

## Decided by the owner (2026-11-09, `decisions.md` D36–D40)

1. **One person across sports** (D36). A football profile and a `כדורסל:` profile of the
   same human are one `people` row; what the person page looks like is decided later.
2. **Opponent players are name-only people** (D37): `people.is_stub = true`, one row per
   name per sport, no page and no slug, never matched to a Maccabi person automatically.
   ~20k distinct names today (football 11,902, basketball 5,958, volleyball 2,348) —
   a few MB. Namesakes may share a row until someone splits them.
3. **History is imported later** (D38). `revisions` already carries what an import needs:
   `source = 'mediawiki'`, `legacy_rev_id`, `legacy_text` (the old wikitext, since an old
   revision has no structured snapshot), and old authors as `users` with `legacy_name`.
4. **Stages are a table** (D39; not built: `fixture` text for now, D63): `competition_stages`. Match day and leg are typed
   columns on `games` (they are numbers, not names).
5. **Handball stays a sport value** with content pages only (D40); its data model is
   shaped when handball data reaches the new site.
