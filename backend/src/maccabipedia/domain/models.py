"""Pydantic rows of the static JSON (D56). One model each, used for every sport's table.

Field order is the order written to the files (the sample record in the T01 task file).
Rows are strict and reject unknown fields, so a sport, a weekday or a sport-only column
cannot slip in. Load files with ``model_validate_json`` / ``TypeAdapter.validate_json``
(strict mode accepts JSON integers for the enums there).

No field has a default: a file written before a field existed must fail to parse, because
the API start checks only hashes and shape (T43). A change that keeps the shape but changes
what a field means raises ``validate.FORMAT_VERSION``.
"""

from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from maccabipedia.domain.enums import Awarded, Foot, HomeAway, Penalties, Position, Sport

KICKOFF_PATTERN = r"^([01]\d|2[0-3]):[0-5]\d$"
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


class Team(Row):
    id: int
    name: str
    country: str | None
    wiki_group: str | None


class Competition(Row):
    id: int
    name: str
    current_name: str | None
    is_league: bool
    is_cup: bool
    is_international: bool
    is_official: bool
    # Place on the season shelf (D83, ``shelf.SHELF_ORDER``); null when on no shelf.
    shelf_rank: int | None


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
    wiki_page_id: int
    wiki_page_name: str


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
