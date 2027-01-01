"""Response models of the site-wide answers: health, errors, the sports, the menu, the page list."""

from typing import Literal

from pydantic import Field

from maccabipedia.api.schemas.common import Model, SeasonRef
from maccabipedia.domain.enums import Sport


class Health(Model):
    status: Literal["ok"]
    data_version: str  # opaque: compare for equality only (the static store: manifest hash)
    openapi_sha256: str  # SHA-256 of this app's spec, as `mp-api openapi` writes it


class ErrorResponse(Model):
    detail: str


class SportSummary(Model):
    sport: Sport
    season_count: int
    game_count: int


class MenuSport(Model):
    sport: Sport
    seasons: list[SeasonRef] = Field(description="The 4 newest seasons, newest first.")


class Menu(Model):
    """Each sport's newest seasons, which the 404 page links: one small answer, not three lists."""

    sports: list[MenuSport] = Field(description="Every sport, in the order of `/api/sports`.")


class SportPages(Model):
    sport: Sport
    seasons: list[str] = Field(description="Slugs of the seasons that have a page, oldest first.")
    games: list[int] = Field(description="IDs of the sport's games, in date order.")
    opponents: list[int] = Field(
        description="IDs (group IDs) of the clubs that have an opponent page, in order."
    )
    venues: list[int] = Field(
        description="IDs (group IDs) of the places that have a venue page, in order."
    )
    competitions: list[int] = Field(
        description="IDs (group IDs) of the competitions that have a page, in order."
    )


class PageList(Model):
    """Every page that exists (T18): the site answers 404 for any other address without asking
    the page. Game IDs are global, so `games` of another sport never answers for this one."""

    sports: list[SportPages]
    players: list[int] = Field(description="IDs of the people who have a player page.")
    coaches: list[int] = Field(description="IDs of the people who have a coach page.")
    songs: list[int] = Field(description="IDs of the songs.")
    library: list[int] = Field(description="IDs of the library's items.")
