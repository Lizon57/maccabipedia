"""Pydantic rows of the static JSON (D56). One model each, used for every sport's table.

Field order is the order written to the files (the sample record in the T01 task file).
Rows are strict and reject unknown fields, so a sport, a weekday or a sport-only column
cannot slip in. Load files with ``model_validate_json`` / ``TypeAdapter.validate_json``
(strict mode accepts JSON integers for the enums there).

No field has a default: a file written before a field existed must fail to parse, because
the API start checks only hashes and shape (T43). A change that keeps the shape but changes
what a field means raises ``static_files.FORMAT_VERSION``.
"""

from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from maccabipedia.domain.enums import (
    Awarded,
    Foot,
    HomeAway,
    Penalties,
    Position,
    SongKind,
    Sport,
)

KICKOFF_PATTERN = r"^([01]\d|2[0-3]):[0-5]\d$"
LibraryKind = Literal["book", "film"]
LibraryShelf = Literal["biography", "club", "season"]
# A birth or death date holds what is known: a day (`1987-07-25`) or only the year (`1909`).
PARTIAL_DATE_PATTERN = r"^\d{4}(-\d{2}-\d{2})?$"


class Row(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, frozen=True)


class Season(Row):
    id: int
    label: str
    start_year: int


class Venue(Row):
    id: int
    name: str
    # The lowest ID among the rows of the same ground under several names (T11).
    group_id: int
    # The one name shown for the whole group, by the owner's list; it may be the name of no game.
    group_name: str
    # From the wiki's page of the place (T146), the same in all the group's rows; null = not known.
    city: str | None
    country: str | None
    opened: int | None = Field(ge=1800, le=2100)  # the year
    seats: int | None = Field(ge=1)


class Team(Row):
    id: int
    name: str
    country: str | None
    wiki_group: str | None
    # The lowest ID among the club's rows over its renames (T11); its own ID when alone.
    group_id: int
    # The name shown for the whole group: the opponent name of Maccabi's latest game against it.
    group_name: str


class Competition(Row):
    id: int
    name: str
    current_name: str | None
    is_league: bool
    is_cup: bool
    is_international: bool
    is_official: bool
    # A league below the top tier (volleyball `ליגה א`, `ליגה ב`, `ליגה ארצית`): winning it is a
    # promotion, not a championship (T32). False for every wiki row; only `corrections/own_rows.py`
    # sets it.
    is_second_tier: bool
    # Place on the season shelf (D83, ``corrections/shelf_order.py``); null when on no shelf.
    shelf_rank: int | None
    # The lowest ID among the rows of the same competition under several names (T11).
    group_id: int


class Achievement(Row):
    """One season-page title entry (the wiki's `הישגים`): a stage reached, or a title won.

    No ``id``: the key is ``(season_id, competition_id, edition)``. ``edition`` is the
    wiki's year of a competition played twice in a season (``1966/67``), else null.
    ``result`` is the wiki's text (``זכיה`` for a title, else the stage); null when empty
    or ``לא ידוע``. ``won`` is derived (``shelf.is_won``), never stored (D58).
    """

    season_id: int
    competition_id: int
    edition: str | None
    result: str | None
    wiki_page_id: int
    wiki_page_name: str


class Game(Row):
    id: int
    season_id: int
    played_on: date
    kickoff: str | None = Field(pattern=KICKOFF_PATTERN)
    competition_id: int
    fixture: str | None
    opponent_id: int
    home_away: HomeAway | None  # null when the wiki leaves it blank (D100)
    venue_id: int | None
    crowd: int | None
    score_maccabi: int | None
    score_opponent: int | None
    penalties: Penalties | None
    awarded: Awarded | None
    awarded_maccabi: int | None
    awarded_opponent: int | None
    # The wiki marks the game that won a title (its title-game categories); a fact, not derived.
    won_title: bool
    wiki_page_id: int
    wiki_page_name: str


SideName = Literal["maccabi", "opponent"]
PeriodKind = Literal["half", "quarter", "overtime", "set", "golden_set"]
EventName = Literal["goal", "assist", "yellow", "second_yellow", "red", "sub_in", "sub_out"]
EventHow = Literal["penalty", "own_goal", "header", "free_kick"]
VideoSite = Literal["youtube", "facebook", "soundcloud"]


class Person(Row):
    """A person (D36) or, for an opponent, a name-only stub (D37). Per sport for now."""

    id: int
    name: str
    is_stub: bool
    stub_sport: Sport | None


class Lineup(Row):
    """One player (or, in basketball and volleyball, one stat row) of one game.

    ``line`` is unique within the game (both sides), not the person: two people can share a
    name. ``starter`` is null for a side whose starters the wiki does not flag.
    """

    game_id: int
    line: int
    side: SideName
    person_id: int
    number: int | None
    starter: bool | None
    captain: bool
    goalkeeper: bool | None
    played: bool | None


class FootballEvent(Row):
    game_id: int
    line: int
    event: EventName
    how: EventHow | None
    minute: int | None


class BasketballLine(Row):
    """The wiki's stat line: 2-pointers apart from 3-pointers, total rebounds."""

    game_id: int
    line: int
    minutes: int | None
    points: int | None
    two_made: int | None
    two_att: int | None
    three_made: int | None
    three_att: int | None
    ft_made: int | None
    ft_att: int | None
    rebounds: int | None
    assists: int | None
    steals: int | None
    blocks: int | None
    turnovers: int | None
    fouls: int | None


class VolleyballLine(Row):
    game_id: int
    line: int
    points: int | None


class Period(Row):
    game_id: int
    kind: PeriodKind
    number: int  # counts within its kind
    maccabi: int
    opponent: int


class Official(Row):
    """The schema's ``game_officials``: here only head coaches (T15)."""

    game_id: int
    person_id: int
    role: Literal["head_coach"]
    side: SideName


class Profile(Row):
    """What a Maccabi player's profile page says: his main position and the three flags the
    season page shows as icons (T30), and the facts of the player page (T29). One row per person
    with a matching profile page; a fact the page does not give is null."""

    person_id: int
    position: Position | None
    home_player: bool
    naturalized: bool
    foreign: bool
    foreign_name: str | None
    birth_date: str | None = Field(pattern=PARTIAL_DATE_PATTERN)
    death_date: str | None = Field(pattern=PARTIAL_DATE_PATTERN)
    birth_city: str | None
    birth_country: str | None
    height_cm: int | None
    foot: Foot | None  # football only
    main_number: int | None  # football only (T44)
    wiki_page_id: int
    wiki_page_name: str


class SquadListEntry(Row):
    """One name of the wiki's hand-kept current squad of a sport (T44), in the list's order."""

    order: int
    name: str
    person_id: int | None  # none: the name matches nobody we know


class SeasonCaptain(Row):
    """A captain the season page's text names (basketball, volleyball). Lineup captains are
    derived from the lineups (`domain/squad.py`), never stored."""

    season_id: int
    person_id: int


class SeasonStaff(Row):
    """One member of the season page's `צוות מקצועי` (volleyball), in the page's order. A name
    only: no person until a page needs one. A head coach is dropped by the API, not here."""

    season_id: int
    line: int
    name: str
    role: str | None


class SeasonArticle(Row):
    """An outside article the season page links to (T80), in the page's order. ``source`` is the
    site its title names, none when it names none."""

    season_id: int
    line: int
    title: str
    source: str | None
    url: str


class SongRun(Row):
    """A piece of song text with one look. ``link`` is a wiki page title (the API turns it into a
    link when we hold the page, T32); ``url`` an outside http(s) link; ``source`` a footnote's
    place (1-based) in the song's ``sources``, its text then empty; ``chord`` (words only) stands
    over the run's first word."""

    text: str
    bold: bool
    url: str | None
    link: str | None
    source: int | None
    chord: str | None


class SongLine(Row):
    runs: list[SongRun]
    notes: list[int]  # numbers of the song's `line_notes` that start in this line


class SongNote(Row):
    number: int
    runs: list[SongRun]


class SongVideo(Row):
    site: VideoSite
    youtube_id: str | None
    url: str


class SongExtra(Row):
    """A part after the song's template: a box or a chapter, with its title."""

    title: str
    paragraphs: list[list[SongRun]]
    videos: list[SongVideo]
    image: str | None  # a wiki file name


class LibraryBlock(Row):
    """One piece of a library item's text (T194): a paragraph, or a quote with who said it."""

    kind: Literal["paragraph", "quote"]
    runs: list[SongRun]
    speaker: str | None  # a quote's


class LibraryItem(Row):
    """One book or film of the library (T194). The sport is the folder. ``about`` is the wiki page
    title of the person a biography is about, ``season`` the label of the season it reviews."""

    id: int
    wiki_page_id: int
    wiki_page_name: str
    kind: LibraryKind
    shelf: LibraryShelf
    name: str
    writers: str | None  # as written, one text
    directors: str | None
    publisher: str | None
    year: int | None
    length: int | None = Field(ge=1)  # a book's pages, a film's minutes
    image: str | None  # the cover's wiki file name
    about: str | None
    season: str | None
    description: list[LibraryBlock]


class SongChordShape(Row):
    name: str
    frets: str  # six of `x` and `0`-`9`, low E string first


class SongChords(Row):
    shapes: list[SongChordShape]
    tabs: list[str]


class SongGame(Row):
    """The premiere game as the song's template names it (from the page title)."""

    opponent: str
    played_on: date
    competition: str
    page_title: str


class Song(Row):
    """One song page (T49). The sport is the folder. ``title`` is the template's `שם השיר`
    (the player's name on a player song), else the page's name."""

    id: int
    wiki_page_id: int
    wiki_page_name: str
    name: str
    title: str
    kind: SongKind
    season: str | None
    win_season: str | None
    premiere_game: SongGame | None
    organisation: str | None
    performer: list[SongRun]
    original_name: str | None
    original_performer: str | None
    original_url: str | None
    stanzas: list[list[SongLine]]
    chords: SongChords | None
    videos: list[SongVideo]  # the first is the main one
    about: list[list[SongRun]]
    line_notes: list[SongNote]
    sources: list[list[SongRun]]
    source_link: list[SongRun]
    extras: list[SongExtra]


class SeasonTableRow(Row):
    """One team of a season table (T78), as the wiki gives it. A number the wiki does not give
    (blank, `-`, a team that withdrew) is null; `drawn` is football's, the sets are volleyball's;
    `scored` and `conceded` are goals, baskets or small points. The difference is derived."""

    name: str
    team_id: int | None  # a club we met (`Team.id`), else null: plain text; null for Maccabi
    played: int | None
    won: int | None
    drawn: int | None
    lost: int | None
    scored: int | None
    conceded: int | None
    sets_won: int | None
    sets_lost: int | None
    points: int | None


class SeasonTableGroup(Row):
    """A heading the wiki puts among the rows: a playoff (`פלייאוף עליון`) or the play-in."""

    first_row: int  # the row it starts at, from 0
    kind: Literal["playoff", "play_in"]
    name: str


class SeasonTable(Row):
    """One league table of a season, whole (T78); the API cuts it to seven rows. The rows are in
    the wiki's order: that is the place, never sorted again (a point penalty or a head-to-head
    decides it). `order` is the table's place among the season's tables (league first)."""

    season_id: int
    competition_id: int
    stage: str | None
    order: int
    first_place: int  # the place of the first row (26 in a table of the wiki's last seven rows)
    rows: list[SeasonTableRow]
    groups: list[SeasonTableGroup]
    relegated: int  # the last teams that go down (in a league) or do not go on (elsewhere)
    test_teams: int  # the teams above them that play the test games
    notes: list[str]
    wiki_page_id: int
    wiki_page_name: str


ItemKind = Literal["ticket", "poster", "program", "scarf", "season_card"]
ITEM_KINDS: tuple[ItemKind, ...] = ("ticket", "poster", "program", "scarf", "season_card")


class ItemFile(Row):
    """One file page of the wiki that makes up an item."""

    wiki_page_id: int
    wiki_page_name: str


class Item(Row):
    """One collectible (T57): a ticket, poster, scarf or season card is one file; a programme is a
    booklet, all the file pages of its pages. The same picture uploaded twice is one item with two
    files. The sport is the folder. No ID until the item pages (T69).

    ``game_ids``: the games it is known to belong to (the tag on the file, or for a football ticket
    the one game on the date in its name). ``season_ids``: the seasons of those games; with no known
    game, the season of the date in its name (``domain/item_season.py``). Never empty.

    A season card (T180) has no game: its season is in its name, and a season may have several.

    ``file_date``: the date in its first file's name, null when it has none. For an item with no
    game, the only date known; a known game's own date wins over it.
    """

    kind: ItemKind
    season_ids: list[int]
    game_ids: list[int]
    file_date: date | None
    files: list[ItemFile]


class PlayerAlbum(Row):
    """What the wiki's album categories hold for one person (T51): the files in his sticker and
    card category and in his photo category. A number is never 0: no row for a person with
    neither, and 0 means none. Two categories of one person and kind give the larger number."""

    person_id: int
    stickers: int = Field(ge=0)
    photos: int = Field(ge=0)
