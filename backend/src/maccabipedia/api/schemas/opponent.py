"""Response models of the opponent page (T19), one club, its record and its official games, and of
the list of every club (T58)."""

from pydantic import Field

from maccabipedia.api.schemas.common import (
    Collectibles,
    GamesRow,
    ListedGame,
    Model,
)
from maccabipedia.api.schemas.record import RecordView
from maccabipedia.domain.enums import Sport


class _Named(Model):
    name: str | None = Field(
        description="Null = every name, always first; then one view per name, latest game "
        "first. A club with one name has only the null view."
    )


# `_Named` last: pydantic takes the fields of the later base first, so `name` stays first.
class OpponentView(RecordView, _Named):
    """The numbers of the club under all its names (`name` null), or under one of them."""


class OpponentPage(Model):
    sport: Sport
    id: int = Field(description="The club's group ID.")
    name: str = Field(description="The group's name: the name of Maccabi's latest game.")
    country: str | None = Field(
        description="From the row that has the latest name, else any row of the group."
    )
    collectibles: Collectibles = Field(
        description="The club's tickets, posters, programmes and scarves (T57), under all its "
        "names, friendlies included: only items tagged with one of its games; 0 when none."
    )
    views: list[OpponentView]
    games: list[ListedGame] = Field(
        description="The 10 newest official games of each view, joined, newest first; "
        "`views[0].record.games` is the club's total, and "
        "`GET /api/sports/{sport}/opponents/{id}/games` answers with all of them."
    )


class OpponentRow(GamesRow):
    """A club in the list: its page's numbers and what the list is filtered by. Official games;
    `GET /api/sports/{sport}/opponents/{id}` answers for its `id`."""


class OpponentList(Model):
    sport: Sport
    opponents: list[OpponentRow] = Field(description="Most games first, then by name.")
