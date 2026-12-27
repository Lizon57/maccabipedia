"""Response models of the leaders (T42, T60), shared by the season page and the
opponent page."""

from typing import Literal

from pydantic import Field

from maccabipedia.api.schemas.common import Model, PersonRef

LeaderKindName = Literal["all", "league", "cup", "international"]
LeaderStatName = Literal[
    "appearances",
    "goals",
    "assists",
    "yellow",
    "points",
    "rebounds",
    "blocks",
    "steals",
    "turnovers",
    "fouls",
]


class LeaderRow(Model):
    person_id: int = Field(description="A person of `Leaders.people`.")
    value: int = Field(description="Above 0.")


class LeaderList(Model):
    stat: LeaderStatName
    recorded: int = Field(
        description="In how many of the kind's games the stat was recorded; 0: unknown, `rows` "
        "is empty."
    )
    ranked: bool = Field(
        description="False on a season page when the stat is recorded in under 80% of the kind's "
        "games: no one is named, `rows` is empty and `count` 0 (not enough data, not none). "
        "Always true on the opponent page and when `recorded` is 0."
    )
    count: int = Field(description="Everyone above 0 in the list; 0 when it is unrecorded.")
    rows: list[LeaderRow] = Field(
        description="Everyone above 0, best first, a tie by name; placeholders are left out. The "
        "list may be cut (the opponent page sends the first 30); `count` is still everyone."
    )


class LeaderKind(Model):
    kind: LeaderKindName = Field(
        description="`all`: every official game (a kind of competition the tabs do not name "
        "counts here only)."
    )
    games: int = Field(description="Official games of the kind, awarded ones included.")
    lists: list[LeaderList] = Field(description="Every list of the sport, in the page's order.")


class Leaders(Model):
    people: list[PersonRef] = Field(description="Each person of the rows, once.")
    kinds: list[LeaderKind] = Field(
        description="`all` first, then league, cup, international: those with official games."
    )


class LeaderFull(Model):
    """One list of the leaders, everyone in it (T97): what the opponent page asks for when a card
    of more rows than it sent is opened."""

    people: list[PersonRef] = Field(description="Each person of the rows, once.")
    list: LeaderList
