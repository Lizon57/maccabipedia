"""A `SportFacts` of hand-made rows: what a test does not give is empty."""

from typing import Any

from maccabipedia.api.parts.facts import Refs, SportFacts
from maccabipedia.domain.enums import Sport


def facts_of(sport: Sport = Sport.FOOTBALL, **given: Any) -> SportFacts:
    empty: dict[str, Any] = {
        "refs": Refs(seasons={}, teams={}, competitions={}, venues={}),
        "games": (),
        "boxes": {},
        "found": {},
        "officials": {},
        "periods": {},
        "profiles": {},
        "people": {},
        "pages": frozenset(),
        "clubs": frozenset(),
        "seasons": (),
        "achievements": (),
    }
    return SportFacts(sport=sport, **{**empty, **given})
