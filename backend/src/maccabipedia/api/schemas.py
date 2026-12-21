"""Response models: the API contract (OpenAPI, and the TS types T05 generates from it)."""

from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from maccabipedia.dataset.enums import Sport

# A season slug: "1976-77" for a two-year season, "1937" for a single-year one (Q1).
SEASON_SLUG_PATTERN = r"^\d{4}(-\d{2})?$"

HomeAwayName = Literal["home", "away", "neutral", "radius"]
ResultName = Literal["win", "draw", "loss"]
AwardedName = Literal["win", "loss"]
PenaltiesName = Literal["won", "lost"]
TitleName = Literal["championship", "trophy"]


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class Health(_Model):
    status: Literal["ok"]
    data_version: str  # opaque: compare for equality only (the static store: manifest hash)
    openapi_sha256: str  # SHA-256 of this app's spec, as `mp-api openapi` writes it


class ErrorResponse(_Model):
    detail: str


class SportSummary(_Model):
    sport: Sport
    season_count: int
    game_count: int


class SeasonRef(_Model):
    id: int
    label: str
    slug: str
    start_year: int


class TeamRef(_Model):
    id: int
    name: str


class CompetitionRef(_Model):
    id: int
    name: str
    official: bool = Field(description="The wiki's `Competitions.Official` flag.")


class VenueRef(_Model):
    id: int
    name: str


class Score(_Model):
    maccabi: int
    opponent: int


class Record(_Model):
    """A season's record over its **official** games only, as the wiki counts it (D82)."""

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


class SeasonSummary(_Model):
    season: SeasonRef
    record: Record


class GameSummary(_Model):
    id: int
    played_on: date
    kickoff: str | None
    competition: CompetitionRef
    fixture: str | None
    opponent: TeamRef
    home_away: HomeAwayName
    venue: VenueRef | None
    score: Score | None
    result: ResultName | None
    awarded: AwardedName | None
    penalties: PenaltiesName | None


class Achievement(_Model):
    """One entry of the season's shelf (the wiki's `הישגים`), official competitions only."""

    competition: CompetitionRef
    stage: str | None = Field(
        description="The stage reached, as the wiki writes it; null when a title was won "
        "or the stage is unknown."
    )
    title: TitleName | None = Field(description="Null when the competition was not won.")


class SeasonGames(_Model):
    sport: Sport
    season: SeasonRef
    record: Record
    achievements: list[Achievement] = Field(
        description="Official competitions only, in the agreed importance order."
    )
    games: list[GameSummary] = Field(description="All games, official or not.")


class GameLink(_Model):
    id: int
    played_on: date
    season: SeasonRef
    opponent: TeamRef


class GameDetail(GameSummary):
    sport: Sport
    season: SeasonRef
    crowd: int | None
    played_score: Score | None
    wiki_page_id: int
    wiki_page_name: str
    previous: GameLink | None
    next: GameLink | None
