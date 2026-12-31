"""Response models of the list of a sport's venues (T146) and of a venue's page (T148)."""

from pydantic import Field

from maccabipedia.api.schemas.common import GamesRow, ListedGame, Model, PlaceName
from maccabipedia.api.schemas.record import RecordView
from maccabipedia.domain.enums import Sport


class VenueRow(GamesRow):
    """A place in the list, under its one shown name. Official games of this sport only."""

    city: str | None
    opened: int | None = Field(description="The year it opened.")
    seats: int | None
    places: list[PlaceName] = Field(
        description="What Maccabi played there: home, away, neutral games, in this order; empty "
        "when no game says."
    )
    home_seasons: int = Field(
        description="In how many seasons it was Maccabi's home for the whole season: 3 in 4 or "
        "more of the league home games whose place is known. The newest season is not counted."
    )
    home_games: int = Field(
        description="Official games there as the home team, in every competition and season."
    )


class VenueList(Model):
    sport: Sport
    venues: list[VenueRow] = Field(description="Most games first, then by name.")


class VenuePage(Model):
    """A place under its one shown name. Official games of this sport only."""

    sport: Sport
    id: int = Field(description="The place's group ID.")
    name: str
    city: str | None
    country: str | None
    opened: int | None = Field(description="The year it opened.")
    seats: int | None
    home_games: int = Field(description="Official games there as the home team.")
    view: RecordView = Field(description="`memory` and `leaders` are null with 5 games or fewer.")
    games: list[ListedGame] = Field(
        description="The 10 newest official games there, newest first; `view.record.games` is "
        "the total, and `GET /api/sports/{sport}/venues/{id}/games` answers with all of them."
    )
