"""Pydantic rows of the static JSON (D56). One model each, used for every sport's table.

Field order is the order written to the files (the sample record in the T01 task file).
Rows are strict and reject unknown fields, so a sport, a weekday or a sport-only column
cannot slip in. Load files with ``model_validate_json`` / ``TypeAdapter.validate_json``
(strict mode accepts JSON integers for the enums there).
"""

from datetime import date

from pydantic import BaseModel, ConfigDict, Field

from maccabipedia.dataset.enums import Awarded, HomeAway, Penalties

KICKOFF_PATTERN = r"^([01]\d|2[0-3]):[0-5]\d$"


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
    shelf_rank: int | None = None


class Achievement(Row):
    """One season-page title entry (the wiki's `הישגים`): a stage reached, or a title won.

    No ``id``: the key is ``(season_id, competition_id)``. ``result`` is the wiki's text
    (``זכיה`` for a title, else the stage); null when empty or ``לא ידוע``. ``won`` is
    derived (``shelf.is_won``), never stored (D58).
    """

    season_id: int
    competition_id: int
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
    home_away: HomeAway
    venue_id: int | None
    crowd: int | None
    score_maccabi: int | None
    score_opponent: int | None
    penalties: Penalties | None
    awarded: Awarded | None
    awarded_maccabi: int | None
    awarded_opponent: int | None
    wiki_page_id: int
    wiki_page_name: str
