# New site — data model

PostgreSQL 18 + pgvector + pg_trgm. **This is the target design, not built here yet.**
The SQL files next to this README are the reviewed draft, as it became migration 0001 on
the `oren-playground` branch (2026-11-23). In this repo the schema is grown brick by brick
(D52): each brick builds only the tables it needs, starting from this design, and records
any change from it in `decisions.md`.

| File (in this folder) | What |
|---|---|
| `01_core.sql` | entities (with `version` for edit conflicts), seasons, people, teams, venues, competitions, name aliases, tags |
| `02_games.sql` | competition stages, games (all sports), periods, officials, lineups, videos, series |
| `03_sport_facts.sql` | football events, basketball and volleyball player lines, achievements |
| `04_collections.sql` | kits, songs, tifos, books, stickers, scarves, memorials |
| `05_content_media.sql` | slugs (URLs), media files and links, users, revisions, search |
| `06_read_side.sql` | precomputed stats views, refreshed on every write |
| `07_jobs.sql` | the job queue (added in M1) |

## Three rules

1. **Every addressable thing is an `entities` row.** Its own table's PK is an FK
   to it, so slugs, media, revisions and the blocks area get real foreign keys.
2. **Facts once, by ID.** No names as references, no copied values, no derived
   counts on source rows. Name spellings live only in `name_aliases`.
3. **Shared by default, per sport only where the facts differ.** One `games`
   table; only football events and basketball/volleyball box scores are split.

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
4. **Stages are a table now** (D39): `competition_stages`. Match day and leg are typed
   columns on `games` (they are numbers, not names).
5. **Handball stays a sport value** with content pages only (D40); its data model is
   shaped when handball data reaches the new site.
