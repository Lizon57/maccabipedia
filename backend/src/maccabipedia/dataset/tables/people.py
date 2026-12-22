"""The shared ``people.json`` table (D36, D37).

A Maccabi player or coach is a person; an opponent's player or coach is a name-only stub,
never matched to a person. Both are per sport for now (a cross-sport person is a later merge,
T11). The wiki's disambiguator stays in the name (`טל בן חיים (החלוץ)`).
"""

from maccabipedia.dataset.ids import IdRegistry, person_key, stub_key
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Person
from maccabipedia.text.names import match_key


def key_of(sport: Sport, side: str, name: str) -> str:
    key = match_key(name)
    return person_key(sport, key) if side == "maccabi" else stub_key(sport, key)


class People:
    """Every name met, keyed like the ID registry; the first spelling met is kept."""

    def __init__(self) -> None:
        self._names: dict[str, tuple[str, bool, Sport | None]] = {}

    def note(self, sport: Sport, side: str, name: str) -> str:
        key = key_of(sport, side, name)
        if key not in self._names:
            is_stub = side != "maccabi"
            self._names[key] = (name, is_stub, sport if is_stub else None)
        return key

    def keys(self) -> list[str]:
        return list(self._names)

    def rows(self, registry: IdRegistry) -> list[Person]:
        return sorted(
            (
                Person(id=registry.id_of(key), name=name, is_stub=is_stub, stub_sport=stub_sport)
                for key, (name, is_stub, stub_sport) in self._names.items()
            ),
            key=lambda person: person.id,
        )
