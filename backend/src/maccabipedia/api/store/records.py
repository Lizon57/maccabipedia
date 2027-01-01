"""The rows a store hands to `ReadModel`: each table as its files hold it, nothing derived."""

from collections.abc import Mapping
from dataclasses import dataclass

from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import (
    Achievement,
    BasketballLine,
    Competition,
    FootballEvent,
    Game,
    Item,
    LibraryItem,
    Lineup,
    Official,
    Period,
    Person,
    PlayerAlbum,
    Profile,
    Season,
    SeasonArticle,
    SeasonCaptain,
    SeasonStaff,
    SeasonTable,
    Song,
    SquadListEntry,
    Team,
    Venue,
    VolleyballLine,
)


@dataclass(frozen=True)
class SportRecords:
    """One sport's tables; empty for a table the sport does not have."""

    teams: list[Team]
    competitions: list[Competition]
    games: list[Game]
    achievements: list[Achievement]
    profiles: list[Profile]
    current_squad: list[SquadListEntry]
    season_captains: list[SeasonCaptain]
    season_staff: list[SeasonStaff]
    season_articles: list[SeasonArticle]
    season_tables: list[SeasonTable]
    songs: list[Song]
    items: list[Item]
    albums: list[PlayerAlbum]
    library: list[LibraryItem]
    lineups: list[Lineup]
    officials: list[Official]
    events: list[FootballEvent]
    basketball_lines: list[BasketballLine]
    volleyball_lines: list[VolleyballLine]
    periods: list[Period]


@dataclass(frozen=True)
class Records:
    data_version: str  # an opaque marker of these rows
    seasons: list[Season]
    venues: list[Venue]
    people: list[Person]
    sports: Mapping[Sport, SportRecords]
