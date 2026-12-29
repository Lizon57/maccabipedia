"""Response models of the opponent page (T19), one club, its record and its official games, and of
the list of every club (T58)."""

from datetime import date
from typing import Literal

from pydantic import Field

from maccabipedia.api.schemas.common import (
    Collectibles,
    CompetitionKindName,
    GameSummary,
    Model,
    Record,
    SeasonRef,
)
from maccabipedia.api.schemas.leaders import Leaders
from maccabipedia.domain.enums import Sport

PlaceName = Literal["home", "away", "neutral"]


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
    """The games worth remembering, as game IDs; each is null when the view has none."""

    biggest_win: int | None = Field(
        description="By margin, then Maccabi's score, then the latest. No awarded game, no "
        "unknown score; a win on penalties has no margin. Null with no such win."
    )
    biggest_loss: int | None = Field(
        description="By margin, then the opponent's score, then the latest; same exclusions."
    )
    first: int
    last: int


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


class OpponentGame(GameSummary):
    season: SeasonRef
    competition_group_id: int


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
    games: list[OpponentGame] = Field(description="Official games, newest first.")


class OpponentRow(Model):
    """A club in the list: its page's numbers and what the list is filtered by. Official games."""

    id: int = Field(description="`GET /api/sports/{sport}/opponents/{id}` answers for it.")
    name: str
    search: str = Field(
        description="Every name it had as keys for matching, joined by a space, the latest first."
    )
    country: str | None
    record: Record
    kinds: list[CompetitionKindName] = Field(
        description="The kinds of competition of its games, in a fixed order."
    )
    decades: list[int] = Field(
        description="The decades (`1990`) in which a season of its games began, oldest first."
    )
    first_year: int = Field(description="The year of the first game.")
    last_game: date
    this_season: bool = Field(description="Met in the sport's newest listed season.")


class OpponentList(Model):
    sport: Sport
    opponents: list[OpponentRow] = Field(description="Most games first, then by name.")
