"""`NameIndex`: every player with a page and every listed season, by name. Built once by the read
model, for the song links."""

from collections import defaultdict
from collections.abc import Collection, Iterable, Sequence
from dataclasses import dataclass
from typing import Literal

from maccabipedia.api.parts.facts import SportFacts
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.season_slug import season_slug
from maccabipedia.text.names import match_key

type Kind = Literal["player", "season"]


@dataclass(frozen=True)
class Entry:
    """One address. A person is one entry whatever the sports of his page (`/players/{id}`); a
    season is of one sport."""

    kind: Kind
    sports: tuple[Sport, ...]
    id: int | None  # player
    slug: str | None  # season
    name: str  # as shown


class NameIndex:
    def __init__(self, entries: Iterable[Entry]) -> None:
        by_key: dict[str, list[Entry]] = defaultdict(list)
        for entry in entries:
            by_key[match_key(entry.name)].append(entry)
        self._by_key = dict(by_key)  # plain: shared by requests

    def one(
        self, text: str, kinds: Collection[Kind] | None = None, sport: Sport | None = None
    ) -> Entry | None:
        """The only holder of exactly this name; None when nobody or more than one has it."""
        found = [e for e in self._by_key.get(match_key(text), []) if _wanted(e, kinds, sport)]
        return found[0] if len(found) == 1 else None


def _wanted(entry: Entry, kinds: Collection[Kind] | None, sport: Sport | None) -> bool:
    return (kinds is None or entry.kind in kinds) and (sport is None or sport in entry.sports)


def build_name_index(sports: Sequence[SportFacts]) -> NameIndex:
    entries: list[Entry] = []
    players: dict[int, list[SportFacts]] = defaultdict(list)
    for facts in sports:
        for person_id in facts.pages.players:
            players[person_id].append(facts)
        entries += [
            Entry("season", (facts.sport,), None, season_slug(season.label), season.label)
            for season in facts.seasons
        ]
    entries += [
        Entry(
            "player",
            tuple(facts.sport for facts in of_his),
            person_id,
            None,
            of_his[0].people[person_id].name,
        )
        for person_id, of_his in players.items()
    ]
    return NameIndex(entries)
