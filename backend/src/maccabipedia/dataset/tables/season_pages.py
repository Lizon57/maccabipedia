"""The season pages' text (T30): the captains and the professional staff the page names.

Only basketball and volleyball pages are exported (football's have neither). The parts we read
are two template parameters: ``קפטן`` / ``קפטנים`` (names, commas) and ``צוות מקצועי``
(``name^role`` items, commas). Both are names only: a captain is matched to a person who is in
that season's lineups; staff stay names (no person until a page needs one).
"""

import re
from collections.abc import Collection, Mapping, Sequence
from dataclasses import dataclass

from maccabipedia.dataset.ids import IdRegistry, person_key
from maccabipedia.dataset.tables.common import RawFile, page_id_of
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import SeasonCaptain, SeasonStaff
from maccabipedia.text.names import canonical_text, is_placeholder_name, match_key

SEASON_PAGES_TABLE = "season_pages"
CAPTAIN_PARAMETERS = ("קפטן", "קפטנים")
STAFF_PARAMETER = "צוות מקצועי"
# The season page's title, with the sport's namespace (`כדורסל:עונת 2011/12`).
_TITLE = re.compile(r"(?:[^:]+:)?עונת (\d{4}(?:/\d{2})?)")


@dataclass(frozen=True)
class StaffDraft:
    line: int
    name: str
    role: str | None


@dataclass(frozen=True)
class SeasonText:
    """What one season page names."""

    season_label: str
    captains: tuple[str, ...]
    staff: tuple[StaffDraft, ...]


@dataclass
class SeasonTextParts:
    texts: dict[Sport, list[SeasonText]]
    captains: dict[Sport, list[tuple[str, str]]]  # (season label, person key), kept ones
    warnings: list[str]


ITEM_SEPARATOR = re.compile(r"[,\n]")  # a line break separates items like a comma


def _value_after(rest: str) -> str:
    """The value that starts at ``rest`` (the text after ``=``), line by line.

    It stops at a line that starts (after blanks) with ``|`` or ``}}``, unless a ``{{`` of the
    value itself is still open, and at a ``}}`` ending a line that closes the page's template
    (more ``}}`` than ``{{`` so far): that ``}}`` and what follows are not the value.
    """
    taken: list[str] = []
    depth = 0
    for index, line in enumerate(rest.split("\n")):
        if index and depth <= 0 and line.lstrip().startswith(("|", "}}")):
            break
        depth += line.count("{{") - line.count("}}")
        if depth < 0 and line.rstrip().endswith("}}"):
            taken.append(line.rstrip().removesuffix("}}"))
            break
        taken.append(line)
    return "\n".join(taken).strip()


def parameter(wikitext: str, names: Sequence[str]) -> str | None:
    """The first non-empty value of these template parameters, each starting a line, trimmed.

    A value may take several lines; ``_value_after`` says where it ends.

    A parameter that is empty (or written twice, the first time empty) does not hide a filled
    one. ``None`` when the page has none of them; ``""`` when all that it has are empty.
    """
    found: str | None = None
    for name in names:
        start = rf"^\|[ \t]*{re.escape(name)}[ \t]*="
        for match in re.finditer(start, wikitext, re.MULTILINE):
            value = _value_after(wikitext[match.end() :])
            if value:
                return value
            found = ""
    return found


def parse_captains(wikitext: str) -> list[str]:
    """The captains' names, in the page's order (``קפטנים=א, ב``); stand-ins left out."""
    value = parameter(wikitext, CAPTAIN_PARAMETERS) or ""
    names = [canonical_text(item) for item in ITEM_SEPARATOR.split(value)]
    return [name for name in names if name and not is_placeholder_name(name)]


def parse_staff(wikitext: str) -> list[tuple[str, str | None]]:
    """The staff as (name, role), in the page's order (``name^role, name^role``). An item with
    no ``^`` has no role; an item with no name is skipped."""
    value = parameter(wikitext, (STAFF_PARAMETER,)) or ""
    staff: list[tuple[str, str | None]] = []
    for item in ITEM_SEPARATOR.split(value):
        name, _, role = item.partition("^")
        name, role = canonical_text(name), canonical_text(role)
        if name:
            staff.append((name, role or None))
    return staff


def collect(
    raw_files: Sequence[RawFile],
    season_labels: Mapping[Sport, Collection[str]],
    lineup_people: Mapping[tuple[Sport, str], Collection[str]],
    problems: list[str],
) -> SeasonTextParts:
    """The texts of the seasons the build has, and the captains who are in that season's lineups.

    ``lineup_people``: (sport, season label) -> the Maccabi ``person:`` keys in its official or
    unofficial lineups. A captain the lineups do not have is a warning and left out.
    """
    parts = SeasonTextParts({sport: [] for sport in Sport}, {sport: [] for sport in Sport}, [])
    for sport in (Sport.BASKETBALL, Sport.VOLLEYBALL):
        rows = [
            row
            for raw_file in raw_files
            if raw_file.sport == sport and raw_file.table == SEASON_PAGES_TABLE
            for row in raw_file.rows
        ]
        seen: set[str] = set()
        for row in sorted(rows, key=lambda r: page_id_of(r) or 0):
            title = canonical_text(str(row.get("_pageName", "")))
            found = _TITLE.fullmatch(title)
            text = row.get("wikitext")
            if found is None or not isinstance(text, str):
                problems.append(
                    f"{sport.value} season page {row.get('_pageID')} {title!r}: not a season page"
                )
                continue
            label = found.group(1)
            if label in seen:
                problems.append(f"{sport.value} season {label} has two season pages")
                continue
            seen.add(label)
            if label not in season_labels[sport]:
                continue  # a season the wiki has no games for
            staff = tuple(StaffDraft(i, n, r) for i, (n, r) in enumerate(parse_staff(text), 1))
            captains = parse_captains(text)
            parts.texts[sport].append(SeasonText(label, tuple(captains), staff))
            here = set(lineup_people.get((sport, label), ()))
            for name in captains:
                key = person_key(sport, match_key(name))
                if key in here:
                    parts.captains[sport].append((label, key))
                else:
                    parts.warnings.append(
                        f"{sport.value} {label}: captain {name!r} is not in the season's "
                        "lineups, left out"
                    )
    return parts


def staff_rows(texts: Sequence[SeasonText], season_id: Mapping[str, int]) -> list[SeasonStaff]:
    found = [
        SeasonStaff(season_id=season_id[text.season_label], line=m.line, name=m.name, role=m.role)
        for text in texts
        for m in text.staff
    ]
    return sorted(found, key=lambda row: (row.season_id, row.line))


def captain_rows(
    captains: Sequence[tuple[str, str]], season_id: Mapping[str, int], registry: IdRegistry
) -> list[SeasonCaptain]:
    unique = {(season_id[label], registry.id_of(key)) for label, key in captains}
    return [SeasonCaptain(season_id=s, person_id=p) for s, p in sorted(unique)]
