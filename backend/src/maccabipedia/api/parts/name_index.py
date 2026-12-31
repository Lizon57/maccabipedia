"""`NameIndex`: every player and club with a page, every listed season and every song, by name.
Built once by the read model; game search (T13), site search (T138) and the song links read it."""

from collections import defaultdict
from collections.abc import Collection, Iterable, Mapping, Sequence
from dataclasses import dataclass
from typing import Literal

from maccabipedia.api.parts.facts import SportFacts
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Song
from maccabipedia.domain.season_slug import season_slug
from maccabipedia.text.names import match_key, search_text

type Kind = Literal["player", "club", "season", "song"]


@dataclass(frozen=True)
class Entry:
    """One address. A person is one entry whatever the sports of his page (`/players/{id}`); a
    club, a season and a song are of one sport."""

    kind: Kind
    sports: tuple[Sport, ...]
    id: int | None  # player, club (group ID) and song
    slug: str | None  # season
    name: str  # as shown
    keys: frozenset[str]  # `match_key` of the names that are its own: what `one` compares
    search: str  # what `find` looks in: those and, as in the lists, the less usual ones


def _entry(
    kind: Kind,
    sports: tuple[Sport, ...],
    name: str,
    names: Iterable[str | None] = (),
    also: Iterable[str | None] = (),
    entry_id: int | None = None,
    slug: str | None = None,
) -> Entry:
    own = [name, *names]
    keys = frozenset(match_key(one) for one in own if one)
    return Entry(kind, sports, entry_id, slug, name, keys, search_text(*own, *also))


class NameIndex:
    def __init__(self, entries: Iterable[Entry]) -> None:
        self._entries = sorted(
            entries,
            key=lambda e: (e.kind, match_key(e.name), e.id or 0, e.slug or "", e.sports),
        )
        by_key: dict[str, list[Entry]] = defaultdict(list)
        for entry in self._entries:
            for key in entry.keys:
                by_key[key].append(entry)
        self._by_key = dict(by_key)  # plain: shared by requests

    def find(
        self, text: str, kinds: Collection[Kind] | None = None, sport: Sport | None = None
    ) -> list[Entry]:
        """The entries whose key text contains ``text`` (two people of one name are both there),
        by kind, name and ID; an empty text finds nothing."""
        key = match_key(text)
        if not key:
            return []
        return [e for e in self._entries if key in e.search and _wanted(e, kinds, sport)]

    def one(
        self, text: str, kinds: Collection[Kind] | None = None, sport: Sport | None = None
    ) -> Entry | None:
        """The only holder of exactly this name; None when nobody or more than one has it."""
        found = [e for e in self._by_key.get(match_key(text), []) if _wanted(e, kinds, sport)]
        return found[0] if len(found) == 1 else None


def _wanted(entry: Entry, kinds: Collection[Kind] | None, sport: Sport | None) -> bool:
    return (kinds is None or entry.kind in kinds) and (sport is None or sport in entry.sports)


def build_name_index(
    sports: Sequence[SportFacts], songs: Mapping[Sport, Sequence[Song]]
) -> NameIndex:
    entries: list[Entry] = []
    players: dict[int, list[SportFacts]] = defaultdict(list)
    for facts in sports:
        for person_id in facts.pages.players:
            players[person_id].append(facts)
        clubs: dict[int, list[str]] = {group_id: [] for group_id in facts.pages.clubs}
        shown: dict[int, str] = {}
        for team in facts.refs.teams.values():
            if team.group_id in clubs:
                clubs[team.group_id].append(team.name)
                shown[team.group_id] = team.group_name
        entries += [
            _entry("club", (facts.sport,), shown[group_id], names, entry_id=group_id)
            for group_id, names in clubs.items()
        ]
        entries += [
            _entry("season", (facts.sport,), season.label, slug=season_slug(season.label))
            for season in facts.seasons
        ]
    for person_id, of_his in players.items():
        profiles = [facts.profiles.get(person_id) for facts in of_his]
        entries.append(
            _entry(
                "player",
                tuple(facts.sport for facts in of_his),
                of_his[0].people[person_id].name,
                also=[profile.foreign_name for profile in profiles if profile],
                entry_id=person_id,
            )
        )
    entries += [
        _entry(
            "song",
            (sport,),
            song.name,
            (song.title, song.original_name),
            also=(song.original_performer,),
            entry_id=song.id,
        )
        for sport, rows in songs.items()
        for song in rows
    ]
    return NameIndex(entries)
