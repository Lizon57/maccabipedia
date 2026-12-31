"""The ``<sport>/profiles.json`` tables (T30): what a Maccabi player's profile page says, and for
one with none (a coach) what his staff page says (T135).

Matching is by name, Maccabi people only (``person:`` keys, coaches too) and within the sport:
the profile's page name without its namespace, through ``match_key``. A profile that matches
nobody gets no row, a person with no profile has none; both are only counted (one warning per
sport). Two pages for one key stop the build. A page stored twice (21 on the wiki) must say the
same in both rows, except a personal detail (T29): one that differs becomes null, with a
warning. The details are read as the wiki gives them; a value that cannot be read (a date of
another precision or shape, a height that is no number, an unknown foot code) stops the build.
"""

from collections import defaultdict
from collections.abc import Collection, Mapping, Sequence
from dataclasses import dataclass, replace
from datetime import date
from typing import Any

from maccabipedia.dataset.ids import IdRegistry, person_key
from maccabipedia.dataset.tables.common import WIKI_TABLES, RawFile, Row, numeric_text, page_id_of
from maccabipedia.domain import squad
from maccabipedia.domain.enums import Foot, Position, Sport
from maccabipedia.domain.models import Profile
from maccabipedia.text.names import canonical_text, match_key

# The wiki's namespace of a sport's profile pages (football's are in the main namespace).
PAGE_PREFIX: dict[Sport, str] = {Sport.BASKETBALL: "כדורסל:", Sport.VOLLEYBALL: "כדורעף:"}
# The wiki's column of each flag.
FLAG_COLUMNS = (
    ("home_player", "HomePlayer"),
    ("naturalized", "RootedPlayer"),
    ("foreign", "ForeignPlayer"),
)


# The wiki's `DoB__precision` / `DoD__precision`: 1 a day, 3 only the year (the day is a stand-in).
DAY, YEAR = 1, 3
# The personal details of a draft: a page stored twice that differs in one of them loses it.
DETAILS = (
    "foreign_name",
    "birth_date",
    "death_date",
    "birth_city",
    "birth_country",
    "height_cm",
    "foot",
    "main_number",
)
MIN_HEIGHT_CM, MAX_HEIGHT_CM = 100, 250


@dataclass(frozen=True)
class ProfileDraft:
    person_key: str
    position: Position | None
    home_player: bool
    naturalized: bool
    foreign: bool
    foreign_name: str | None
    birth_date: str | None
    death_date: str | None
    birth_city: str | None
    birth_country: str | None
    height_cm: int | None
    foot: Foot | None
    main_number: int | None
    page_id: int
    page_name: str


@dataclass
class ProfileParts:
    drafts: dict[Sport, list[ProfileDraft]]
    warnings: list[str]


def page_title(sport: Sport, page_name: str) -> str:
    """The page's name without its namespace."""
    prefix = PAGE_PREFIX.get(sport, "")
    return page_name[len(prefix) :] if prefix and page_name.startswith(prefix) else page_name


def _flag(row: Row, column: str, where: str, problems: list[str]) -> bool:
    value = row.get(column)
    if value is None or (value in (0, 1) and not isinstance(value, bool)):
        return value == 1
    problems.append(f"{where}: {column} is not empty, 0 or 1: {value!r}")
    return False


def _position(sport: Sport, row: Row, where: str, warnings: list[str]) -> Position | None:
    text = numeric_text(row.get("MainPosition"))
    if text is None or not text.strip():
        return None
    try:
        return squad.position_of_code(sport, int(text))
    except ValueError:
        warnings.append(f"{sport.value} {where}: unknown MainPosition {text!r}, taken as none")
        return None


def _text(row: Row, column: str) -> str | None:
    """A detail's text, canonical; empty is none."""
    value = numeric_text(row.get(column))
    return canonical_text(value) or None if value is not None else None


def _partial_date(row: Row, column: str, where: str, problems: list[str]) -> str | None:
    """`1987-07-25` for a known day, `1909` when only the year is (precision 3); else problem."""
    value, precision = row.get(column), row.get(f"{column}__precision")
    if value is None and precision is None:
        return None
    try:
        if (
            not isinstance(value, str)
            or precision not in (DAY, YEAR)
            or isinstance(precision, bool)
        ):
            raise ValueError
        day = date.fromisoformat(value)
    except ValueError:
        problems.append(f"{where}: {column} {value!r} with precision {precision!r} is not readable")
        return None
    return value if precision == DAY else f"{day.year:04d}"


def _height(row: Row, where: str, problems: list[str]) -> int | None:
    text = numeric_text(row.get("Height"))
    if text is None or not text.strip():
        return None
    if text.strip().isdecimal() and MIN_HEIGHT_CM <= int(text) <= MAX_HEIGHT_CM:
        return int(text)
    problems.append(f"{where}: Height {row.get('Height')!r} is not a height in cm")
    return None


def _foot(sport: Sport, row: Row, where: str, problems: list[str]) -> Foot | None:
    """Football's `PreferFoot` (the other sports have no such column)."""
    if sport is not Sport.FOOTBALL or row.get("PreferFoot") is None:
        return None
    try:
        return Foot(row["PreferFoot"])
    except ValueError:
        problems.append(f"{where}: PreferFoot {row['PreferFoot']!r} is not 1, 2 or 3")
        return None


def _main_number(sport: Sport, row: Row, where: str, problems: list[str]) -> int | None:
    """Football's `MainNumber` (the other sports have no such column); 0 is unknown."""
    text = numeric_text(row.get("MainNumber")) if sport is Sport.FOOTBALL else None
    if text is None or not text.strip() or text.strip() == "0":
        return None
    if text.strip().isdecimal() and int(text) <= squad.MAX_SHIRT_NUMBER:
        return int(text)
    problems.append(f"{where}: MainNumber {row.get('MainNumber')!r} is not a shirt number")
    return None


def cleared(detail: str) -> dict[str, Any]:
    """The `replace` argument that sets one personal detail to none."""
    return {detail: None}


def _stored(draft: ProfileDraft) -> tuple[object, ...]:
    return (draft.position, draft.home_player, draft.naturalized, draft.foreign)


def page_keys(raw_files: Sequence[RawFile]) -> dict[Sport, set[str]]:
    """The person key every profile page of a sport would match."""
    return {
        sport: {
            person_key(
                sport, match_key(page_title(sport, canonical_text(str(row.get("_pageName", "")))))
            )
            for raw_file in raw_files
            if raw_file.sport == sport
            and raw_file.season is None
            and raw_file.table == WIKI_TABLES[sport].profiles_table
            for row in raw_file.rows
        }
        for sport in Sport
    }


def _rows_of(raw_files: Sequence[RawFile], sport: Sport, table: str | None) -> list[Row]:
    return [
        row
        for raw_file in raw_files
        if raw_file.sport == sport and raw_file.season is None and raw_file.table == table
        for row in raw_file.rows
    ]


def _page_drafts(
    sport: Sport, rows: Sequence[Row], kind: str, problems: list[str], warnings: list[str]
) -> list[ProfileDraft]:
    """One draft per page of these rows (a profile's or a staff member's), in page ID order. A
    column a table does not have reads as none."""
    by_page: dict[int, list[Row]] = defaultdict(list)
    for row in rows:
        page_id = page_id_of(row)
        if page_id is None:
            problems.append(f"{sport.value} {kind} row with no _pageID: {row.get('_pageName')}")
            continue
        by_page[page_id].append(row)
    found: list[ProfileDraft] = []
    for page_id in sorted(by_page):
        drafts = []
        for row in by_page[page_id]:
            name = canonical_text(str(row.get("_pageName", "")))
            where = f"{sport.value} {kind} {page_id} {name!r}"
            drafts.append(
                ProfileDraft(
                    person_key=person_key(sport, match_key(page_title(sport, name))),
                    position=_position(sport, row, where, warnings),
                    foreign_name=_text(row, "FullForeignName"),
                    birth_date=_partial_date(row, "DoB", where, problems),
                    death_date=_partial_date(row, "DoD", where, problems),
                    birth_city=_text(row, "BornPlaceCity"),
                    birth_country=_text(row, "BornPlaceCountry"),
                    height_cm=_height(row, where, problems),
                    foot=_foot(sport, row, where, problems),
                    main_number=_main_number(sport, row, where, problems),
                    page_id=page_id,
                    page_name=name,
                    **{
                        field: _flag(row, column, where, problems) for field, column in FLAG_COLUMNS
                    },
                )
            )
        first = drafts[0]
        if any(_stored(draft) != _stored(first) for draft in drafts[1:]):
            problems.append(
                f"{sport.value} {kind} {page_id} {first.page_name!r}: its {len(drafts)} "
                "rows say different things"
            )
            continue
        for detail in DETAILS:
            if any(getattr(draft, detail) != getattr(first, detail) for draft in drafts[1:]):
                warnings.append(
                    f"{sport.value} {kind} {page_id} {first.page_name!r}: its {len(drafts)} "
                    f"rows differ in {detail}, taken as none"
                )
                first = replace(first, **cleared(detail))
        found.append(first)
    return found


def _by_person(
    sport: Sport,
    drafts: Sequence[ProfileDraft],
    known: Collection[str],
    kind: str,
    problems: list[str],
) -> tuple[dict[str, ProfileDraft], int]:
    """The drafts of Maccabi people by person key, and how many pages match nobody."""
    by_key: dict[str, ProfileDraft] = {}
    unmatched = 0
    for draft in drafts:
        if draft.person_key not in known:
            unmatched += 1
        elif draft.person_key in by_key:
            other = by_key[draft.person_key]
            problems.append(
                f"{sport.value} {kind} {other.page_id} and {draft.page_id} "
                f"({other.page_name!r}, {draft.page_name!r}) are one person"
            )
        else:
            by_key[draft.person_key] = draft
    return by_key, unmatched


def collect(
    raw_files: Sequence[RawFile],
    people: Mapping[Sport, Collection[str]],
    problems: list[str],
) -> ProfileParts:
    """One draft per profile page that matches a Maccabi person of the same sport, and one per
    staff page (T135) of a person with no profile: a profile wins whole.

    ``people`` are the ``person:<sport>:<key>`` keys met in that sport's lineups and officials.
    """
    parts = ProfileParts({sport: [] for sport in Sport}, [])
    for sport in Sport:
        known = set(people[sport])
        rows = _rows_of(raw_files, sport, WIKI_TABLES[sport].profiles_table)
        drafts = _page_drafts(sport, rows, "profile", problems, parts.warnings)
        by_key, unmatched = _by_person(sport, drafts, known, "profiles", problems)
        parts.warnings.append(
            f"{sport.value}: {len(by_key)} of {len(known)} Maccabi people have a profile; "
            f"{unmatched} profile pages match nobody"
        )
        rows = _rows_of(raw_files, sport, WIKI_TABLES[sport].staff_table)
        drafts = _page_drafts(sport, rows, "staff page", problems, parts.warnings)
        staff, unmatched = _by_person(sport, drafts, known, "staff pages", problems)
        added = {key: draft for key, draft in staff.items() if key not in by_key}
        if rows:
            parts.warnings.append(
                f"{sport.value}: {len(added)} people with no profile have a staff page; "
                f"{unmatched} staff pages match nobody"
            )
        parts.drafts[sport] = [*by_key.values(), *added.values()]
    return parts


def rows(drafts: Sequence[ProfileDraft], registry: IdRegistry) -> list[Profile]:
    return sorted(
        (
            Profile(
                person_id=registry.id_of(draft.person_key),
                position=draft.position,
                home_player=draft.home_player,
                naturalized=draft.naturalized,
                foreign=draft.foreign,
                foreign_name=draft.foreign_name,
                birth_date=draft.birth_date,
                death_date=draft.death_date,
                birth_city=draft.birth_city,
                birth_country=draft.birth_country,
                height_cm=draft.height_cm,
                foot=draft.foot,
                main_number=draft.main_number,
                wiki_page_id=draft.page_id,
                wiki_page_name=draft.page_name,
            )
            for draft in drafts
        ),
        key=lambda profile: profile.person_id,
    )
