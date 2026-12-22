"""What the table modules share: the raw-file record, the lookup index and small readers."""

from collections import defaultdict
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from typing import Any

from maccabipedia.domain.enums import Sport
from maccabipedia.text.names import canonical_text, match_key

Row = Mapping[str, Any]
SPORT_ORDER = list(Sport)


@dataclass(frozen=True)
class RawFile:
    table: str
    sport: Sport
    season: str | None
    rows: list[Row]


class Lookup:
    """One sport's lookup table, indexed by ``match_key(OriginalName)``."""

    def __init__(self, rows: Sequence[Row]) -> None:
        self.index: dict[str, list[Row]] = defaultdict(list)
        for row in rows:
            original = row.get("OriginalName")
            if isinstance(original, str) and match_key(original):
                self.index[match_key(original)].append(row)

    def unique(self, key: str) -> Row | None:
        """The row for the key when exactly one row matches, else ``None``."""
        rows = self.index.get(key, [])
        return rows[0] if len(rows) == 1 else None


def text(value: object) -> str | None:
    if isinstance(value, str) and canonical_text(value):
        return canonical_text(value)
    return None


def flag(row: Row, column: str, problems: list[str]) -> bool:
    value = row.get(column)
    if value in (0, 1) and not isinstance(value, bool):
        return bool(value == 1)
    problems.append(f"lookup {row.get('_pageID')}: {column} is not 0 or 1: {value!r}")
    return False
