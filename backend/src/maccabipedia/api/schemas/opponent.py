"""Response models of the opponent page (T19), one club, its record and its official games, and of
the list of every club (T58)."""

from pydantic import Field

from maccabipedia.api.schemas.common import (
    Collectibles,
    GamesRow,
    GameSummary,
    ListedGame,
    Model,
    PlaceName,
    Record,
)
from maccabipedia.api.schemas.leaders import Leaders
from maccabipedia.domain.enums import Sport


class CompetitionRecord(Model):
    id: int = Field(
        description="The competition's `group_id`: a league renamed over the years is one row."
    )
    name: str = Field(description="Its name in the view's latest game.")
    record: Record


class PlaceRecord(Model):
    place: PlaceName = Field(description="A radius game is counted as `neutral`.")
    record: Record


class MemoryGames(Model):
    """The games worth remembering; each is null when the view has none."""

    biggest_win: GameSummary | None = Field(
        description="By margin, then Maccabi's score, then the latest. No awarded game, no "
        "unknown score; a win on penalties has no margin. Null with no such win."
    )
    biggest_loss: GameSummary | None = Field(
        description="By margin, then the opponent's score, then the latest; same exclusions."
    )
    first: GameSummary
    last: GameSummary


class OpponentView(Model):
    """The numbers of the club under all its names (`name` null), or under one of them."""

    name: str | None = Field(
        description="Null = every name, always first; then one view per name, latest game "
        "first. A club with one name has only the null view."
    )
    record: Record
    competitions: list[CompetitionRecord] = Field(description="Most games first.")
    places: list[PlaceRecord] = Field(
        description="Home, away, neutral: only those with games. A game with no known place "
        "is in `record` only."
    )
    memory: MemoryGames | None = Field(description="Null with 5 games or fewer in the view.")
    leaders: Leaders | None = Field(
        description="Who played and scored most in the view's official games (T60), at most 30 "
        "rows a list (`LeaderList.count` is the true number); null when no list is recorded."
    )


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
