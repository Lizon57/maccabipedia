"""Response models: the API contract (OpenAPI, and the TS types T05 generates from it)."""

from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict

from maccabipedia.dataset.enums import Sport

# A season slug: "1976-77" for a two-year season, "1937" for a single-year one (Q1).
SEASON_SLUG_PATTERN = r"^\d{4}(-\d{2})?$"

HomeAwayName = Literal["home", "away", "neutral", "radius"]
ResultName = Literal["win", "draw", "loss"]
AwardedName = Literal["win", "loss"]
PenaltiesName = Literal["won", "lost"]


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class Health(_Model):
    status: Literal["ok"]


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


class VenueRef(_Model):
    id: int
    name: str


class Score(_Model):
    maccabi: int
    opponent: int


class Record(_Model):
    games: int
    wins: int
    draws: int
    losses: int
    no_result: int
    scored: int
    conceded: int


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


class SeasonGames(_Model):
    sport: Sport
    season: SeasonRef
    record: Record
    games: list[GameSummary]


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
