"""Response models of the list of a sport's venues (T146)."""

from pydantic import Field

from maccabipedia.api.schemas.common import GamesRow, Model, PlaceName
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
