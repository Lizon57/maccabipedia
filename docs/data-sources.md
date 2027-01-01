# Data sources

Status: current. The wiki sources that come from `api.php` or a category, not from a plain Cargo table: how each is fetched, parsed and stored. The pipeline as a whole: `data-pipeline.md`.

## Title games (D106)

- **Export (3 requests):** each sport's wiki category `משחקי זכייה בתואר (כדורגל / כדורסל / כדורעף)` by `list=categorymembers` into `lookups/{f,b,v}_title_games.json`: one file per sport, season null.
- **An empty category stops the export** (a missing one also answers 200 with no members), as does a member that is not a page (games moved to a subcategory): nothing is written, so a badge never vanishes quietly. The build likewise stops on a sport whose file is missing or empty.
- **Build:** a game is a title game when its page ID is in its sport's file; `won_title` is written on every game. Members that are not among our games are one warning per sport with the count.
- **Gaps list (warnings, for the owner):** a won title (`shelf.is_won`, unofficial too) of a season and competition (`match_key`) with no marked game, and a marked game with no such title.

## Songs (T49, D127-D129)

- **Export:** the song pages' wikitext, not Cargo columns, which lack "על השיר", the original song's link, the win season, the performer, the source link and the extras. Cargo `Songs` (`BranchId` 1001 / 1002 / 1003) gives only the page IDs; wikitext comes by `pageids`, 50 a request. It stops when the lists miss `COUNT(*)` or a page.
- **Parser** (`text/wikitext.py`): a whitelist, no HTML ever. Anything else (unknown parameter or tag, a note whose quote is not in the words, a malformed video link) is a build warning, never a refusal. A video ID is fixed where clear (`?si=` tails), else dropped.
- **Static:** `<sport>/songs.json`. Links stay wiki titles (`api.md`).
- **Lyrics are in `data/` (D127):** copyright text, public with the repo (owner, 2026-12-28).
- **Chord files (D129):** `data/chords/<wiki page id>.cho`, by hand: the song's whole words, one line each, an empty line between stanzas, with `[Am]` before the word it stands over; Also `{define: Am x02210}` (a chord shape) and `{start_of_tab}` ... `{end_of_tab}`. With the marks removed the words must equal the wiki's, else the build warns and the song has no chords (never chords over the wrong words); an unknown `{directive}` is the same.

## Season tables (T78, D161)

- **Export:** the tables are in the wiki's template pages `טבלת ...`, not in Cargo. Listed by `allpages` (namespace 10, an empty list stops it), texts by `pageids`, 50 a request, into `lookups/season_tables.json`. A full export asks every time, writes only on a changed hash. `--only season-tables` (about 8 requests) keeps every other manifest entry, and stops with no manifest.
- **Static:** `<sport>/season_tables.json`, a row per table, **whole** (every row and note), and the API sends it whole (`api.md`).
- **Parser** (`tables/season_table_page.py`): the sport is the renderer's name; a page with no renderer or table is skipped quietly. Rows are not uniform (a last field that is the difference, `0\` typos, `{{#switch}}` on European pages): the field count says the layout. Basketball: a signed last field means points unknown for the **whole** table. Name alone or all blank is a withdrawn team, kept.
- **Pages with no season, by page ID:** 2683 is 1934/35. 2677, 2681, 2685, 2703 are old copies, 2776 a draft: skipped and named, as is any new one or one of a season we have no page for.
- **Refuses:** Maccabi not exactly once; a competition we lack that season; an unknown row shape. **Warns:** sums that do not add up (10: shown as the wiki has them), an unreadable number (null), two tables with one season, competition and stage, team names with no `team_id`. Links: by `match_key`, else the opponents lookup, else the hand list `SAME_CLUB` (D188).

## Collectible items (T57, T180, D168)

- **Export:** `export --only items` (83 s), always fetched again: an edited tag shows in no count. `api.php` `allpages` by file name prefix. Cargo's ticket table keeps 6 old names and misses a file, so files are read, not Cargo.
- **Static:** `<sport>/items.json`. A file's own tag beats the media tag. A football ticket has no tag: its game is the one on its exact date. Equal `sha1` in one kind is one item; a programme is one booklet, not its pages. Handball is left out. `file_date`: the date in the name, all a ticket with no game has.
- **Season cards** (`מנוי`, kind `season_card`): the season is in the name, and may have several. Not in the tiles until T185.
- **Date to season** (`domain/item_season.py`): our games that day; else the season whose span holds it; else the neighbour whose label has the year. None: not counted, warned.
- **Warns:** one line a sport and kind for files with no game (half the football posters), one a file left unplaced; a missing kind stops the build.

## Stickers and photos of people (T51, D171)

- **Export:** `export --only albums` (41 requests), always fetched again, last in a full export. `api.php` `allcategories` with sizes, keeping `מדבקות וקלפים של <name>` and `<name>/תמונות`; raw `lookups/albums.json`.
- **Static:** 0 files is no number.
- **Matching:** name minus a last sport bracket; a bare photo name counts only when one person in all sports has it. The larger of two categories, never the sum. One warning a kind lists the unmatched.

## Current squads (T44, D184)

- **Export:** the wikitext of one template page a sport (`squad_template`, `cargo/config.py`), a list of names split by commas or `<br>`, into `lookups/current_squads.json`. `--only squads` is 1 request. A missing page, an empty list or leftover markup stops the export: the squad is mandatory.
- **Build:** A name with a profile page and no game yet becomes a person, under the key a later lineup gives him; one who matches nobody is kept with no `person_id`; a repeat is kept once. All three warn.

## Venue pages (T146)

- **Export:** `export --only venues` (about 11 requests): the wikitext of every page of the three sports' venue categories (`venues_category`, `cargo/config.py`) into `lookups/venue_pages.json`; city, opening year and seats are in no Cargo table. An empty category stops it. How they are read: `data-pipeline.md`.

## Adding a source (T91, D176)

The `api.php` sources are described once, in `SOURCES` (`cargo/sources.py`); the export and the build read that one list. Plain Cargo tables stay in `SportConfig`, the staff tables among them (`staff_table`, `data-pipeline.md`).

- **Steps:** one `Source` in `SOURCES`, in manifest order (per-sport ones between each sport's Cargo files, shared ones last); its parser and output model in `dataset/tables/`; one `Part` in `build()` (`dataset/build.py`).
- **A `Source` says:** its `table`, `fields`, `files(sport, seasons)` (a `FileSpec` per raw file), `fetch`, the manifest's `query`; `shared` (the sports together, may have `--only`), `exact` (no row may be lost; else 10%). Every file that is not one season's is asked again on every run and written only when its bytes changed.
- **Forgotten, it fails loud:** a source with no `Part` (season pages and title games are read by the squad and title stages) stops the build ("no block for the source of table"); a manifest missing any file of a source, or listing a table no source describes, stops it naming the file. A source left out of `SOURCES` is never fetched.
- **Limit:** `required_files()` asks each source with no seasons, so a source with a file per season would require none. Give it its own check first.
- **Tests:** the raw fixture (`tests/dataset/fixtures/data`) needs an empty file for the new source, as it has for items. The manifest must stay byte for byte: file order, `query`, `fields`; a changed `query` makes the next export write again for nothing.
