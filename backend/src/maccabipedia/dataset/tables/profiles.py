"""The ``<sport>/profiles.json`` tables (T30): what a Maccabi player's profile page says.

Matching is by name, Maccabi people only (``person:`` keys, coaches too) and within the sport:
the profile's page name without its namespace, through ``match_key``. A profile that matches
nobody gets no row, a person with no profile has none; both are only counted (one warning per
sport). Two pages for one key stop the build. A page stored twice (21 on the wiki) must say the
same in both rows.
"""

from collections import defaultdict
from collections.abc import Collection, Mapping, Sequence
from dataclasses import dataclass

from maccabipedia.dataset.ids import IdRegistry, person_key
from maccabipedia.dataset.tables.common import RawFile, Row, numeric_text, page_id_of
from maccabipedia.domain import squad
from maccabipedia.domain.enums import Position, Sport
from maccabipedia.domain.models import Profile
from maccabipedia.text.names import canonical_text, match_key

PROFILES_TABLES: dict[Sport, str] = {
    Sport.FOOTBALL: "Profiles",
    Sport.BASKETBALL: "Basketball_Players",
    Sport.VOLLEYBALL: "Volleyball_Players",
}
# The wiki's namespace of a sport's profile pages (football's are in the main namespace).
PAGE_PREFIX: dict[Sport, str] = {Sport.BASKETBALL: "כדורסל:", Sport.VOLLEYBALL: "כדורעף:"}
# The wiki's column of each flag.
FLAG_COLUMNS = (
    ("home_player", "HomePlayer"),
    ("naturalized", "RootedPlayer"),
    ("foreign", "ForeignPlayer"),
)


@dataclass(frozen=True)
class ProfileDraft:
    person_key: str
    position: Position | None
    home_player: bool
    naturalized: bool
    foreign: bool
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


def _stored(draft: ProfileDraft) -> tuple[object, ...]:
    return (draft.position, draft.home_player, draft.naturalized, draft.foreign)


def collect(
    raw_files: Sequence[RawFile],
    people: Mapping[Sport, Collection[str]],
    problems: list[str],
) -> ProfileParts:
    """One draft per profile page that matches a Maccabi person of the same sport.

    ``people`` are the ``person:<sport>:<key>`` keys met in that sport's lineups and officials.
    """
    parts = ProfileParts({sport: [] for sport in Sport}, [])
    for sport in Sport:
        rows = [
            row
            for raw_file in raw_files
            if raw_file.sport == sport
            and raw_file.season is None
            and raw_file.table == PROFILES_TABLES[sport]
            for row in raw_file.rows
        ]
        by_page: dict[int, list[Row]] = defaultdict(list)
        for row in rows:
            page_id = page_id_of(row)
            if page_id is None:
                problems.append(
                    f"{sport.value} profile row with no _pageID: {row.get('_pageName')}"
                )
                continue
            by_page[page_id].append(row)
        known = set(people[sport])
        by_key: dict[str, ProfileDraft] = {}
        unmatched = 0
        for page_id in sorted(by_page):
            drafts = []
            for row in by_page[page_id]:
                name = canonical_text(str(row.get("_pageName", "")))
                where = f"{sport.value} profile {page_id} {name!r}"
                drafts.append(
                    ProfileDraft(
                        person_key=person_key(sport, match_key(page_title(sport, name))),
                        position=_position(sport, row, where, parts.warnings),
                        page_id=page_id,
                        page_name=name,
                        **{
                            field: _flag(row, column, where, problems)
                            for field, column in FLAG_COLUMNS
                        },
                    )
                )
            first = drafts[0]
            if any(_stored(draft) != _stored(first) for draft in drafts[1:]):
                problems.append(
                    f"{sport.value} profile {page_id} {first.page_name!r}: its {len(drafts)} "
                    "rows say different things"
                )
                continue
            if first.person_key not in known:
                unmatched += 1
                continue
            if first.person_key in by_key:
                other = by_key[first.person_key]
                problems.append(
                    f"{sport.value} profiles {other.page_id} and {page_id} "
                    f"({other.page_name!r}, {first.page_name!r}) are one person"
                )
                continue
            by_key[first.person_key] = first
        parts.drafts[sport] = list(by_key.values())
        parts.warnings.append(
            f"{sport.value}: {len(by_key)} of {len(known)} Maccabi people have a profile; "
            f"{unmatched} profile pages match nobody"
        )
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
                wiki_page_id=draft.page_id,
                wiki_page_name=draft.page_name,
            )
            for draft in drafts
        ),
        key=lambda profile: profile.person_id,
    )
