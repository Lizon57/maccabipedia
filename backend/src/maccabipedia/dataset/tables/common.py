"""What the table modules share: the raw-file record, the lookup index and small readers."""

from collections import defaultdict
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from typing import Any, NamedTuple

from maccabipedia.cargo.config import SPORTS, SportConfig
from maccabipedia.domain.enums import Sport
from maccabipedia.text.names import canonical_text, decode_entities, match_key

Row = Mapping[str, Any]
SPORT_ORDER = list(Sport)
# The wiki tables and files of each sport: `cargo/config.py` is the one list.
WIKI_TABLES: dict[Sport, SportConfig] = {Sport(config.sport): config for config in SPORTS}


def unescape_value(value: Any) -> Any:
    """Decode the HTML entities of every string inside a raw value, once (D45)."""
    if isinstance(value, str):
        return decode_entities(value)
    if isinstance(value, list):
        return [unescape_value(item) for item in value]
    if isinstance(value, dict):
        return {key: unescape_value(item) for key, item in value.items()}
    return value


def unescape_row(row: Row) -> dict[str, Any]:
    """One raw row with every string decoded; raises ``ValueError`` when one is refused."""
    return {key: unescape_value(value) for key, value in row.items()}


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


class Lookups(NamedTuple):
    """One sport's three lookup tables."""

    opponents: Lookup
    venues: Lookup
    competitions: Lookup


def numeric_text(value: object) -> str | None:
    """A raw value read as text: Cargo sends text made of digits only (a season ``1937``, an
    hour ``2000``) as a number. Text stays as it is; anything else (``None``, a bool, a list)
    is not text and gives ``None``."""
    if isinstance(value, bool):
        return None
    if isinstance(value, int):
        return str(value)
    return value if isinstance(value, str) else None


def page_id_of(row: Row) -> int | None:
    """A raw row's ``_pageID``: a number, or digits as text; ``None`` for anything else."""
    page_id = row.get("_pageID")
    if isinstance(page_id, bool):
        return None
    if isinstance(page_id, int):
        return page_id
    if isinstance(page_id, str) and page_id.strip().isdecimal():
        return int(page_id)
    return None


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
