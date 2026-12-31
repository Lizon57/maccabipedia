"""Which seasons, players, coaches, clubs, venues and competitions have a page: decided here
only."""

from collections import defaultdict
from collections.abc import Collection, Iterable, Mapping, Sequence
from dataclasses import dataclass

from maccabipedia.domain import shelf, squad
from maccabipedia.domain.appearances import Found
from maccabipedia.domain.models import (
    Achievement,
    Competition,
    Game,
    Official,
    Person,
    Season,
    Team,
    Venue,
)
from maccabipedia.domain.season_slug import season_years
from maccabipedia.text.names import UNKNOWN, is_placeholder_name


@dataclass(frozen=True)
class SportPageSets:
    """Who has a page in one sport."""

    players: Collection[int]  # person IDs
    coaches: Collection[int]  # person IDs
    clubs: Collection[int]  # opponent pages (group IDs)
    venues: Collection[int]  # venue pages (group IDs)
    competitions: Collection[int]  # competition pages (group IDs)


def listed_seasons(
    seasons: Iterable[Season],
    games: Iterable[Game],
    achievements: Iterable[Achievement],
    competitions: Mapping[int, Competition],
) -> list[Season]:
    """The seasons that have a page: one with a game or a shown title (a season with no games
    but a shown title is kept, D100: zero record, no games), by their years."""
    shown = {row.season_id for row in shelf.season_shelf(achievements, competitions)}
    played = {game.season_id for game in games}
    return sorted(
        (season for season in seasons if season.id in played or season.id in shown),
        key=lambda season: season_years(season.label),
    )


def player_pages(found: Found, people: Mapping[int, Person]) -> frozenset[int]:
    """The people who have a player page: took part in an official game (`found` holds those),
    under a name that is a real one."""
    took_part = {
        person_id
        for of_game in found.values()
        for person_id, appearance in of_game.items()
        if appearance.took_part
    }
    return frozenset(p for p in took_part if not is_placeholder_name(people[p].name))


def coach_games(
    official_games: Iterable[Game],
    officials: Mapping[int, Sequence[Official]],
    people: Mapping[int, Person],
) -> dict[int, list[Game]]:
    """The people who have a coach page, each with the official games he was Maccabi's head coach
    in, in the order given: by person ID, under a name that is a real one."""
    found: dict[int, list[Game]] = defaultdict(list)
    for game in official_games:
        for person_id in dict.fromkeys(squad.maccabi_head_coaches(officials.get(game.id, ()))):
            if not is_placeholder_name(people[person_id].name):
                found[person_id].append(game)
    return dict(found)


def club_games(official_games: Iterable[Game], teams: Mapping[int, Team]) -> dict[int, list[Game]]:
    """The clubs that have a page, each with its games in the order given: by group ID, a group
    with an official game whose name is known (not `לא ידוע`). A member ID that is not its
    group's own is not a key: it has no page."""
    found: dict[int, list[Game]] = defaultdict(list)
    for game in official_games:
        team = teams[game.opponent_id]
        if team.group_name != UNKNOWN:
            found[team.group_id].append(game)
    return dict(found)


def venue_games(
    official_games: Iterable[Game], venues: Mapping[int, Venue]
) -> dict[int, list[Game]]:
    """The places the venues list has, which are those with a page, each with its games in the
    order given: by group ID, a place with an official game whose name is known."""
    found: dict[int, list[Game]] = defaultdict(list)
    for game in official_games:
        venue = None if game.venue_id is None else venues[game.venue_id]
        if venue is not None and venue.group_name != UNKNOWN:
            found[venue.group_id].append(game)
    return dict(found)


def competition_games(
    official_games: Iterable[Game], competitions: Mapping[int, Competition]
) -> dict[int, list[Game]]:
    """The competitions that have a page, each with its games in the order given: by group ID, a
    group of names with an official game. A title with no game at all gives no page."""
    found: dict[int, list[Game]] = defaultdict(list)
    for game in official_games:
        found[competitions[game.competition_id].group_id].append(game)
    return dict(found)
