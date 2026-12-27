"""Response models two or more pages use: the references, a score and a game's summary.

The API contract is these files together (OpenAPI, and the TS types T05 generates from it). A model
used by one page lives in that page's file; every class name is unique across the package, because
FastAPI prefixes both of two that share a name.
"""

from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

# A season slug: "1976-77" for a two-year season, "1937" for a single-year one (Q1).
SEASON_SLUG_PATTERN = r"^\d{4}(-\d{2})?$"

HomeAwayName = Literal["home", "away", "neutral", "radius"]
ResultName = Literal["win", "draw", "loss"]
AwardedName = Literal["win", "loss"]
PenaltiesName = Literal["won", "lost"]
TitleName = Literal["championship", "promotion", "trophy"]
CompetitionKindName = Literal["league", "cup", "international", "other"]
PositionName = Literal[
    "goalkeeper",
    "defender",
    "midfielder",
    "attacker",
    "guard",
    "forward",
    "center",
    "libero",
    "outside_hitter",
    "setter",
    "middle_blocker",
    "opposite",
]


class Model(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class Collectibles(Model):
    """How many collectibles (T57), per kind: a ticket, poster or scarf is one file, a programme is
    one booklet. 0 means none known: the page shows "(בקרוב)", never 0."""

    poster: int
    ticket: int
    program: int
    scarf: int


class SeasonRef(Model):
    id: int
    label: str
    slug: str
    start_year: int


class TeamRef(Model):
    id: int
    name: str


class CompetitionRef(Model):
    id: int
    name: str
    official: bool = Field(description="The wiki's `Competitions.Official` flag.")
    kind: CompetitionKindName = Field(
        description="From the competition's flags; `other` when it has none."
    )


class VenueRef(Model):
    id: int
    name: str


class PersonRef(Model):
    id: int
    name: str
    placeholder: bool = Field(
        description="The wiki's stand-in for an unknown player (`לא-ידוע-…`): show `לא ידוע`."
    )
    has_page: bool = Field(
        description="A Maccabi player who took part in at least one official game: "
        "`GET /api/players/{id}` answers for him (T29). False for everyone else."
    )


class Score(Model):
    maccabi: int
    opponent: int


class GameSummary(Model):
    id: int
    played_on: date
    kickoff: str | None
    competition: CompetitionRef
    fixture: str | None
    opponent: TeamRef
    home_away: HomeAwayName | None = Field(description="Null when the wiki leaves it blank.")
    venue: VenueRef | None
    score: Score | None
    result: ResultName | None
    awarded: AwardedName | None
    penalties: PenaltiesName | None
    title: TitleName | None = Field(
        description="The title this game won, as the wiki marks it (also when drawn or lost); "
        "null for any other game."
    )


class Record(Model):
    """A record over **official** games only, as the wiki counts it (D82): a season's, or Maccabi's
    against one club."""

    games: int = Field(description="Official games.")
    wins: int
    draws: int
    losses: int
    no_result: int = Field(description="Official games with no shown score.")
    scored: int = Field(description="Goals / points / sets scored, official games.")
    conceded: int = Field(description="Goals / points / sets conceded, official games.")
    clean_sheets: int = Field(
        description="Official games whose shown score has 0 for the opponent (awarded wins count)."
    )
