"""Response models of the season numbers (T79): what a season looked like, per kind of
competition. Official games only (D82)."""

from typing import Literal

from pydantic import Field

from maccabipedia.api.schemas.common import Model
from maccabipedia.api.schemas.leaders import LeaderKindName

NumberName = Literal[
    "score",
    "clean_sheets",
    "yellow",
    "red",
    "assists",
    "rebounds",
    "blocks",
    "steals",
    "turnovers",
    "fouls",
    "points",
]


class SeasonNumber(Model):
    name: NumberName = Field(
        description="`score`: goals (football), points (basketball), sets (volleyball); "
        "`points`: volleyball's small points; the rest are named as they read."
    )
    recorded: int = Field(
        description="In how many of the kind's games it is recorded; the result numbers "
        "(`score`, `clean_sheets`) count the games with a shown score."
    )
    total: int | None = Field(
        description="Every stored value added up; null when recorded in under half of the "
        "kind's games (not enough data)."
    )
    average: float | None = Field(
        description="Per recorded game; null when `total` is, and for `clean_sheets`, which is "
        "shown as a share of the games."
    )
    against: int | None = Field(description="The opponent's total: pairs only (`score`, `points`).")
    against_average: float | None = Field(description="Per recorded game; pairs only.")


class NumbersKind(Model):
    kind: LeaderKindName = Field(
        description="`all`: every official game (a kind of competition the tabs do not name "
        "counts here only)."
    )
    games: int = Field(description="Official games of the kind, awarded ones included.")
    wins: int
    draws: int | None = Field(
        description="Null when the sport shows none: volleyball never, basketball unless the "
        "season has a draw in some kind."
    )
    losses: int
    no_result: int = Field(description="Games with no shown score: in `games`, in no result.")
    numbers: list[SeasonNumber] = Field(
        description="`score` first, then the sport's other numbers that the season records."
    )


class SeasonNumbers(Model):
    kinds: list[NumbersKind] = Field(
        description="`all` first, then league, cup, international: those with official games."
    )
    unrecorded: list[NumberName] = Field(
        description="Recorded in no official game of the season: left out of every kind."
    )
    sparse: list[NumberName] = Field(
        description="Recorded in some games but in half of the games of no kind: left out of "
        "every kind."
    )
