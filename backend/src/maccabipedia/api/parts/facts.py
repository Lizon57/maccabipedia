"""The lookups (`Refs`) and what every page of one sport reads (`SportFacts`)."""

from collections.abc import Collection, Mapping, Sequence
from dataclasses import dataclass

from maccabipedia.domain.appearances import Found
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.known import BoxscoreRows
from maccabipedia.domain.models import (
    Achievement,
    Competition,
    Game,
    Official,
    Period,
    Person,
    Profile,
    Season,
    Team,
    Venue,
)


@dataclass(frozen=True)
class Refs:
    """Lookups any store fills (dicts today, a join later)."""

    seasons: Mapping[int, Season]
    teams: Mapping[int, Team]  # this sport's
    competitions: Mapping[int, Competition]  # this sport's
    venues: Mapping[int, Venue]


@dataclass(frozen=True)
class SportFacts:
    """A sport's rows and what is worked out from all of them: built once, shared by every
    request, never changed."""

    sport: Sport
    refs: Refs
    games: Sequence[Game]  # the whole sport, by (played_on, id)
    boxes: Mapping[int, BoxscoreRows]  # game id -> player rows, of the games that have any
    found: Found  # the appearances of every official game of `boxes`
    officials: Mapping[int, Sequence[Official]]  # game id -> head coaches (no lineup needed)
    periods: Mapping[int, Sequence[Period]]  # game id -> quarters or sets (no lineup needed)
    profiles: Mapping[int, Profile]  # person id -> profile
    people: Mapping[int, Person]  # of every sport
    pages: Collection[int]  # the people who have a player page
    clubs: Collection[int]  # the clubs that have an opponent page (group IDs)
    seasons: Sequence[Season]  # the listed seasons, oldest first
    achievements: Sequence[Achievement]  # every title entry of the sport
