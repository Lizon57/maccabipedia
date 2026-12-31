"""A `SportFacts` of hand-made rows: what a test does not give is empty."""

from typing import Any

from maccabipedia.api.parts.facts import Refs, SportFacts
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.existence import SportPageSets
from maccabipedia.domain.models import Venue


def venue_of(venue_id: int, name: str) -> Venue:
    """A place with one name and nothing known about it."""
    return Venue(
        id=venue_id,
        name=name,
        group_id=venue_id,
        group_name=name,
        city=None,
        country=None,
        opened=None,
        seats=None,
    )


def facts_of(sport: Sport = Sport.FOOTBALL, **given: Any) -> SportFacts:
    """``players`` and ``coaches``: who has a player or a coach page."""
    players = given.pop("players", frozenset())
    coaches = given.pop("coaches", frozenset())
    empty: dict[str, Any] = {
        "refs": Refs(seasons={}, teams={}, competitions={}, venues={}),
        "games": (),
        "boxes": {},
        "found": {},
        "officials": {},
        "periods": {},
        "profiles": {},
        "people": {},
        "pages": SportPageSets(
            players=players,
            coaches=coaches,
            clubs=frozenset(),
            venues=frozenset(),
            competitions=frozenset(),
        ),
        "seasons": (),
        "achievements": (),
    }
    return SportFacts(sport=sport, **{**empty, **given})
