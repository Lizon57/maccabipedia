"""What the export fetches: the tables it reads, per sport (docs/data-pipeline.md)."""

from dataclasses import dataclass

EXPORTER_VERSION = "0.1.0"
USER_AGENT = f"maccabipedia-new-site-exporter/{EXPORTER_VERSION}"
ENDPOINT = "https://www.maccabipedia.co.il/index.php"
API_ENDPOINT = "https://www.maccabipedia.co.il/api.php"


@dataclass(frozen=True)
class SportConfig:
    sport: str
    prefix: str  # one letter, used in raw file names (f_games, b_opponents, ...)
    games_table: str
    opponents_table: str
    venues_table: str
    competitions_table: str
    achievements_table: str  # the season page's `הישגים`: one row per competition
    players_table: str  # the game page's players (and events): no season column
    profiles_table: str  # one row per Maccabi player page: position, home / naturalized / foreign
    season_page_prefix: str  # namespace of the season pages: "" (football), "כדורסל:", "כדורעף:"
    title_games_category: str  # the wiki category of the games that won a title (T35)
    songs_branch: int  # the Cargo `Songs.BranchId` of the sport's songs (T49)
    squad_template: str  # the page with the hand-kept list of the current squad (T44)
    venues_category: str  # the wiki category of the sport's venue pages (T146)
    # One row per staff member's page: birth details, for a coach with no player profile (T135).
    # None: football, whose coaches' pages are profiles.
    staff_table: str | None = None

    @property
    def games_dir(self) -> str:
        return f"games/{self.prefix}_games"

    @property
    def achievements_dir(self) -> str:
        return f"achievements/{self.prefix}_achievements"

    @property
    def players_dir(self) -> str:
        return f"players/{self.prefix}_players"

    @property
    def profiles_file(self) -> str:
        return f"lookups/{self.prefix}_profiles.json"

    @property
    def staff_file(self) -> str:
        return f"lookups/{self.prefix}_staff.json"

    @property
    def season_pages_file(self) -> str:
        return f"season_pages/{self.prefix}_season_pages.json"

    @property
    def title_games_file(self) -> str:
        return f"lookups/{self.prefix}_title_games.json"

    @property
    def songs_file(self) -> str:
        return f"lookups/{self.prefix}_songs.json"

    @property
    def has_season_pages(self) -> bool:
        """Football's season pages are not fetched: prose only, no staff or captain."""
        return bool(self.season_page_prefix)

    def season_page_title(self, season: str) -> str:
        """The season page's title: `עונת 1976/77`, with the sport's namespace."""
        return f"{self.season_page_prefix}עונת {season}"

    @property
    def lookup_files(self) -> tuple[str, str, str]:
        p = self.prefix
        return (
            f"lookups/{p}_opponents.json",
            f"lookups/{p}_venues.json",
            f"lookups/{p}_competitions.json",
        )

    @property
    def lookup_tables(self) -> tuple[str, str, str]:
        return (self.opponents_table, self.venues_table, self.competitions_table)

    @property
    def tables(self) -> tuple[str, ...]:
        """Every Cargo table of the sport the export reads."""
        return (
            self.games_table,
            *self.lookup_tables,
            self.achievements_table,
            self.players_table,
            self.profiles_table,
            *((self.staff_table,) if self.staff_table else ()),
        )


SPORTS: tuple[SportConfig, ...] = (
    SportConfig(
        sport="football",
        prefix="f",
        games_table="Football_Games",
        opponents_table="Opponents",
        venues_table="Stadiums",
        competitions_table="Competitions",
        achievements_table="Achievements",
        players_table="Games_Events",
        profiles_table="Profiles",
        season_page_prefix="",
        title_games_category="קטגוריה:משחקי זכייה בתואר (כדורגל)",
        songs_branch=1001,
        squad_template="תבנית:שחקני סגל נוכחי בכדורגל",
        venues_category="קטגוריה:אצטדיוני כדורגל",
    ),
    SportConfig(
        sport="basketball",
        prefix="b",
        games_table="Basketball_Games",
        opponents_table="Basketball_Opponents",
        venues_table="Basketball_Stadiums",
        competitions_table="Basketball_Competitions",
        achievements_table="Basketball_Achievements",
        players_table="Basketball_Player_Game_Events_Summary",
        profiles_table="Basketball_Players",
        staff_table="Basketball_Staff",
        season_page_prefix="כדורסל:",
        title_games_category="קטגוריה:משחקי זכייה בתואר (כדורסל)",
        songs_branch=1002,
        squad_template="תבנית:שחקני סגל נוכחי בכדורסל",
        venues_category="קטגוריה:מגרשי כדורסל",
    ),
    SportConfig(
        sport="volleyball",
        prefix="v",
        games_table="Volleyball_Games",
        opponents_table="Volleyball_Opponents",
        venues_table="Volleyball_Stadiums",
        competitions_table="Volleyball_Competitions",
        achievements_table="Volleyball_Achievements",
        players_table="Volleyball_Players_Game_Events",
        profiles_table="Volleyball_Players",
        staff_table="Volleyball_Staff",
        season_page_prefix="כדורעף:",
        title_games_category="קטגוריה:משחקי זכייה בתואר (כדורעף)",
        songs_branch=1003,
        squad_template="תבנית:שחקני סגל נוכחי בכדורעף",
        venues_category="קטגוריה:מתקני כדורעף",
    ),
)

# Always selected, in addition to every column of the table.
SYSTEM_FIELDS: tuple[str, ...] = ("_pageName", "_pageID")
ORDER_BY = "_pageID,_ID"
PAGE_SIZE = 500
# The player tables have no season: they are asked for by game page, this many per request.
PLAYERS_CHUNK = 60
# Pseudo-table of the raw manifest for the season pages' wikitext (`api.php`, not Cargo).
SEASON_PAGES_TABLE = "season_pages"
# Pseudo-table of the raw manifest for a category's members (`api.php list=categorymembers`).
TITLE_GAMES_TABLE = "title_games"
# `api.php` gives the text of at most this many pages in one request.
SEASON_PAGES_CHUNK = 50
# Pseudo-table of the raw manifest for the song pages' wikitext (`api.php` by page ID, T49).
SONGS_TABLE = "songs"
# The wiki's own table that lists the song pages, by sport (`BranchId`).
SONGS_CARGO_TABLE = "Songs"
# Pseudo-table of the raw manifest for the season tables (T78): one file for the three sports.
# The tables are not in Cargo: each is a template page `תבנית:טבלת ...` whose call holds the rows.
SEASON_TABLES_TABLE = "season_tables"
SEASON_TABLES_FILE = "lookups/season_tables.json"
# `list=allpages` in the Template namespace (10), titles that start with this.
SEASON_TABLES_PREFIX = "טבלת "
TEMPLATE_NAMESPACE = 10

# Pseudo-table of the raw manifest for the current squads (T44): one template page per sport,
# its wikitext a list of names split by commas, the three sports in one file.
CURRENT_SQUADS_TABLE = "current_squads"
CURRENT_SQUADS_FILE = "lookups/current_squads.json"

# The venue pages (T146): city, country, opening year and seats are in each page's own template and
# not in Cargo. The pages of three categories, the three sports in one file.
VENUE_PAGES_TABLE = "venue_pages"
VENUE_PAGES_FILE = "lookups/venue_pages.json"

# The library (T194): books and films, the three branches in one file. Cargo's table lists the
# pages; each page's own template is the source.
LIBRARY_TABLE = "library"
LIBRARY_CARGO_TABLE = "Maccabi_Library"
LIBRARY_FILE = "lookups/library.json"

# The collectible items (T57): the file pages of tickets, posters, programmes, scarves and season
# cards (T180). They are
# not in Cargo in full (its ticket table keeps 6 old file names and misses a file), so the files are
# read: `list=allpages` in the File namespace by name prefix, with the page's text and the file's
# `sha1`. One raw file per kind, the three sports together (the sport is in the file's name).
ITEMS_TABLE = "items"
FILE_NAMESPACE = 6


@dataclass(frozen=True)
class ItemKind:
    kind: str  # the raw file's name and the static row's `kind`
    prefixes: tuple[str, ...]  # the file names start with one of these (after `קובץ:`)

    @property
    def file(self) -> str:
        return f"items/{self.kind}.json"


# The album categories (T51): a person's stickers and cards (`קטגוריה:מדבקות וקלפים של <name>
# (<sport>)`) and photos (`קטגוריה:<name>/תמונות`). Their file counts are the numbers on a player's
# page. One listing of all the wiki's categories (`list=allcategories`, 500 a request) serves both,
# since a suffix cannot be asked for; the rows kept are those with this prefix or this suffix.
ALBUMS_TABLE = "albums"
ALBUMS_FILE = "lookups/albums.json"
CATEGORY_PREFIX = "קטגוריה:"
STICKERS_PREFIX = "מדבקות וקלפים של "
PHOTOS_SUFFIX = "/תמונות"
CATEGORIES_CHUNK = 500


ITEM_KINDS: tuple[ItemKind, ...] = (
    ItemKind("ticket", ("כרטיס משחק",)),
    ItemKind("poster", ("כרזת משחק",)),
    ItemKind("program", ("תוכניית משחק", "תכניית משחק")),  # two spellings on the wiki
    ItemKind("scarf", ("צעיף משחק",)),
    ItemKind("season_card", ("מנוי",)),  # `מנוי 1988-89`, `מנוי כדורעף עונת 1988-89`
)
