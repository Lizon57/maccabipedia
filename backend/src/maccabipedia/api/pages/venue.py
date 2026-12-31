"""The venues of a sport (T146) and a venue's page (T148): the rows of a place -> `VenueList`
and `VenuePage`.

Pure (D65, D134). One row and one page per place (a `group_id`), under the one name it is shown by.
"""

from collections.abc import Iterable, Sequence
from dataclasses import dataclass

from maccabipedia.api.parts import games_list
from maccabipedia.api.parts.assemble import PLACE_ORDER, PLACES
from maccabipedia.api.parts.facts import SportFacts
from maccabipedia.api.parts.games_row import games_row
from maccabipedia.api.parts.record_view import MEMORY_AFTER, full_list, record_view
from maccabipedia.api.schemas.common import GameList
from maccabipedia.api.schemas.leaders import LeaderFull, LeaderKindName
from maccabipedia.api.schemas.venue import VenueList, VenuePage, VenueRow
from maccabipedia.domain.enums import HomeAway
from maccabipedia.domain.leaders import LeaderStatName
from maccabipedia.domain.models import Game, Venue


@dataclass(frozen=True)
class VenueRows:
    """What one place's row and page read."""

    facts: SportFacts
    group_id: int
    venues: Sequence[Venue]  # the place's rows (its names), any order
    official_games: Sequence[Game]  # by (played_on, id)
    home_seasons: int


def _home_games(rows: VenueRows) -> int:
    return sum(game.home_away is HomeAway.HOME for game in rows.official_games)


def _row(rows: VenueRows) -> VenueRow:
    place = rows.venues[0]  # the rows of a group agree on everything but the name
    kinds = {PLACES[game.home_away] for game in rows.official_games if game.home_away is not None}
    base = games_row(
        rows.facts,
        rows.official_games,
        row_id=rows.group_id,
        name=place.group_name,
        names=[venue.name for venue in rows.venues],
        country=place.country,
    )
    return VenueRow(
        **dict(base),
        city=place.city,
        opened=place.opened,
        seats=place.seats,
        places=[each for each in PLACE_ORDER if each in kinds],
        home_seasons=rows.home_seasons,
        home_games=_home_games(rows),
    )


def build_list(facts: SportFacts, places: Iterable[VenueRows]) -> VenueList:
    found = [_row(rows) for rows in places]
    return VenueList(
        sport=facts.sport,
        venues=sorted(found, key=lambda row: (-row.record.games, row.name, row.id)),
    )


def build_venue(rows: VenueRows) -> VenuePage:
    """The page of one place."""
    place = rows.venues[0]
    return VenuePage(
        sport=rows.facts.sport,
        id=rows.group_id,
        name=place.group_name,
        city=place.city,
        country=place.country,
        opened=place.opened,
        seats=place.seats,
        home_games=_home_games(rows),
        view=record_view(rows.facts, rows.official_games, leaders_after=MEMORY_AFTER),
        games=games_list.first_games(rows.facts, [rows.official_games]),
    )


def build_games(rows: VenueRows) -> GameList:
    """Every game there, of which the page sends only the newest."""
    return GameList(games=games_list.listed(rows.facts, rows.official_games))


def build_leader_list(
    rows: VenueRows, kind: LeaderKindName, stat: LeaderStatName
) -> LeaderFull | None:
    """``None`` for a list the page does not have, so for every list of a place of few games."""
    if len(rows.official_games) <= MEMORY_AFTER:
        return None
    return full_list(rows.facts, rows.official_games, kind, stat)
