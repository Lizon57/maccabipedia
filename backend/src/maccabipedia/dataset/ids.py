"""The ID registry (D57): one ID space for every record of every sport.

``data/ids.json`` maps a key (``game:wiki:8979``, ``team:football:<match_key>`` ...) to its
ID. Existing keys never change ID; new keys get the next IDs in sorted key order, so the
result does not depend on the order the raw files are read.
"""

import json
from collections.abc import Iterable
from pathlib import Path

from maccabipedia.domain.enums import Sport


def game_key(wiki_page_id: int) -> str:
    return f"game:wiki:{wiki_page_id}"


def season_key(label: str) -> str:
    return f"season:{label}"


def venue_key(match_key: str) -> str:
    return f"venue:{match_key}"


def team_key(sport: Sport, match_key: str) -> str:
    return f"team:{sport.value}:{match_key}"


def competition_key(sport: Sport, match_key: str) -> str:
    return f"competition:{sport.value}:{match_key}"


class IdRegistry:
    def __init__(self, ids: dict[str, int] | None = None) -> None:
        self._ids: dict[str, int] = dict(ids or {})
        if len(set(self._ids.values())) != len(self._ids):
            raise ValueError("ids.json holds the same ID for two keys")
        self._next = max(self._ids.values(), default=0) + 1
        self.added: dict[str, int] = {}  # the keys `assign` gave a new ID, in ID order

    @classmethod
    def load(cls, path: Path) -> IdRegistry:
        """Read the registry; a missing file is an empty registry."""
        if not path.exists():
            return cls()
        data = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(data, dict):
            raise ValueError(f"{path}: expected a JSON object")
        return cls({str(key): int(value) for key, value in data.items()})

    def assign(self, keys: Iterable[str]) -> None:
        """Give the next IDs to the keys not seen before, in sorted key order."""
        for key in sorted(set(keys) - self._ids.keys()):
            self._ids[key] = self.added[key] = self._next
            self._next += 1

    def id_of(self, key: str) -> int:
        """The ID of a key; ``assign`` must have been called with it."""
        return self._ids[key]

    def __len__(self) -> int:
        return len(self._ids)

    def __contains__(self, key: object) -> bool:
        return key in self._ids

    def dumps(self) -> str:
        """The file content: rows in ID order, UTF-8 text, LF, indent 2, final newline."""
        ordered = dict(sorted(self._ids.items(), key=lambda item: item[1]))
        return json.dumps(ordered, ensure_ascii=False, indent=2) + "\n"


def person_key(sport: Sport, match_key: str) -> str:
    """A Maccabi player or a coach of Maccabi (D36); per sport until T11 merges people."""
    return f"person:{sport.value}:{match_key}"


def stub_key(sport: Sport, match_key: str) -> str:
    """A name-only opponent player or coach, never matched to a person (D37)."""
    return f"stub:{sport.value}:{match_key}"


def library_key(wiki_page_id: int) -> str:
    return f"library:wiki:{wiki_page_id}"


def song_key(wiki_page_id: int) -> str:
    return f"song:wiki:{wiki_page_id}"
