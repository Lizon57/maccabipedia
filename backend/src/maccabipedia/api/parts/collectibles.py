"""How many collectibles a season or a club has (T57): the numbers on the tiles.

Pure. An item counts once in every season it belongs to and once for every club whose game it is
tagged with (the club under all its names, a friendly's club too), however many files or games it
has. A club is counted whether it has a page or not; a page reads only its own number.
"""

from collections import Counter
from collections.abc import Iterable, Mapping

from maccabipedia.api.parts.facts import Refs
from maccabipedia.api.schemas.common import Collectibles
from maccabipedia.domain.models import Game, Item

NONE = Collectibles(poster=0, ticket=0, program=0, scarf=0)


def _answer(counts: Counter[str]) -> Collectibles:
    return Collectibles(
        poster=counts["poster"],
        ticket=counts["ticket"],
        program=counts["program"],
        scarf=counts["scarf"],
    )


def by_season(items: Iterable[Item]) -> dict[int, Collectibles]:
    """Per season ID, for the seasons that have any item."""
    counts: dict[int, Counter[str]] = {}
    for item in items:
        for season_id in set(item.season_ids):
            counts.setdefault(season_id, Counter())[item.kind] += 1
    return {season_id: _answer(each) for season_id, each in counts.items()}


def by_club(
    items: Iterable[Item], games: Mapping[int, Game], refs: Refs
) -> dict[int, Collectibles]:
    """Per club (group ID), for the clubs that have any item: through the item's known games
    only; an item with no game belongs to no club."""
    counts: dict[int, Counter[str]] = {}
    for item in items:
        clubs = {
            refs.teams[games[game_id].opponent_id].group_id
            for game_id in item.game_ids
            if game_id in games
        }
        for group_id in clubs:
            counts.setdefault(group_id, Counter())[item.kind] += 1
    return {group_id: _answer(each) for group_id, each in counts.items()}
