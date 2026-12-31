"""Response models of one thing's games, which the opponent page (T19) and the venue page
(T148) share: the record by competition and place, the games to remember and the leaders."""

from pydantic import Field

from maccabipedia.api.schemas.common import GameSummary, Model, PlaceName, Record
from maccabipedia.api.schemas.leaders import Leaders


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


class RecordView(Model):
    """The numbers of one set of official games."""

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
