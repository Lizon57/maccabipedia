"""The venues of a sport (T146): the rows of each place -> the `VenueList` answer.

Pure (D65, D134). One row per place (a `group_id`), under the one name it is shown by.
"""

from collections.abc import Iterable, Sequence
from dataclasses import dataclass

from maccabipedia.api.parts.assemble import PLACE_ORDER, PLACES
from maccabipedia.api.parts.facts import SportFacts
from maccabipedia.api.parts.games_row import games_row
from maccabipedia.api.schemas.venue import VenueList, VenueRow
from maccabipedia.domain.enums import HomeAway
from maccabipedia.domain.models import Game, Venue


@dataclass(frozen=True)
class VenueRows:
    """What one place's row reads."""

    facts: SportFacts
    group_id: int
    venues: Sequence[Venue]  # the place's rows (its names), any order
    official_games: Sequence[Game]  # by (played_on, id)
    home_seasons: int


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
        home_games=sum(game.home_away is HomeAway.HOME for game in rows.official_games),
    )


def build_list(facts: SportFacts, places: Iterable[VenueRows]) -> VenueList:
    found = [_row(rows) for rows in places]
    return VenueList(
        sport=facts.sport,
        venues=sorted(found, key=lambda row: (-row.record.games, row.name, row.id)),
    )
