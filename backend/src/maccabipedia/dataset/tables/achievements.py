"""The ``<sport>/achievements.json`` tables: the season page's title entries (D83).

An entry belongs to the season of its season page (``_pageName``). When its ``Season`` column
names another year (a cup played twice on the page of ``1966/68``: ``1966/67``, ``1967/68``)
that column is its ``edition`` (D100).
"""

import re
from collections.abc import Collection, Sequence
from dataclasses import dataclass

from maccabipedia.dataset.ids import IdRegistry, competition_key, season_key
from maccabipedia.dataset.tables.common import (
    SPORT_ORDER,
    Lookup,
    RawFile,
    Row,
    numeric_text,
    page_id_of,
    text,
)
from maccabipedia.dataset.tables.competitions import CompetitionDraft, lookup_draft
from maccabipedia.dataset.tables.games import GAMES_TABLES
from maccabipedia.dataset.tables.player_rows import PLAYERS_TABLES
from maccabipedia.domain import shelf
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Achievement
from maccabipedia.domain.season_slug import is_multi_year
from maccabipedia.text.names import match_key

ACHIEVEMENTS_TABLES: dict[Sport, str] = {
    Sport.FOOTBALL: "Achievements",
    Sport.BASKETBALL: "Basketball_Achievements",
    Sport.VOLLEYBALL: "Volleyball_Achievements",
}


@dataclass(frozen=True)
class AchievementDraft:
    """One title entry, decoded: the competition is still a name."""

    season_label: str
    competition_name: str
    result: str | None
    page_id: int
    page_name: str
    edition: str | None = None  # the entry's own year label, when it is not its page's


# The season page's title, with the namespace of basketball and volleyball (`כדורסל:עונת 2011/12`).
_SEASON_PAGE = re.compile(r"(?:[^:]+:)?עונת (\d{4}(?:/\d{2})?)")


def where(sport: Sport, entry: AchievementDraft) -> str:
    """How a problem names an entry: the text its problems start with."""
    edition = f" ({entry.edition})" if entry.edition else ""
    return f"{sport.value} {entry.season_label}{edition} {entry.competition_name!r}"


def by_sport(
    raw_files: Sequence[RawFile], problems: list[str]
) -> dict[Sport, list[AchievementDraft]]:
    """Decode every title entry; every problem is collected, with the season page's ID."""
    decoded: dict[Sport, list[AchievementDraft]] = {sport: [] for sport in SPORT_ORDER}
    for raw_file in raw_files:
        if raw_file.season is None:
            continue
        sport = raw_file.sport
        if raw_file.table in (GAMES_TABLES[sport], PLAYERS_TABLES[sport.value]):
            continue
        if raw_file.table != ACHIEVEMENTS_TABLES[sport]:
            problems.append(f"{raw_file.table}: a seasonal table the build does not know")
            continue
        for row in raw_file.rows:
            draft = decode(row, raw_file, problems)
            if draft is not None:
                decoded[sport].append(draft)
    return decoded


def decode(row: Row, raw_file: RawFile, problems: list[str]) -> AchievementDraft | None:
    where = f"{raw_file.table} {row.get('_pageID')} {row.get('Competition')!r}"
    found: list[str] = []
    column = numeric_text(row.get("Season"))  # Cargo sends "1957" as a number
    if column is None:
        found.append(f"Season is missing or not text: {row.get('Season')!r}")
    elif column != raw_file.season:
        found.append(f"Season {column!r} is in the {raw_file.season!r} file")
    page_name = text(row.get("_pageName"))
    page_season = _SEASON_PAGE.fullmatch(page_name) if page_name is not None else None
    if page_season is None:
        found.append(f"_pageName is not a season page: {row.get('_pageName')!r}")
    competition = text(row.get("Competition"))
    if competition is None:
        found.append("Competition is missing")
    result: str | None = None
    try:
        result = shelf.clean_result(row.get("Achievement"))
    except ValueError as error:
        found.append(f"Achievement: {error}")
    page_id = page_id_of(row)
    if page_id is None:
        found.append(f"_pageID is not an integer: {row.get('_pageID')!r}")
    if found:
        problems.extend(f"{where}: {text_}" for text_ in found)
        return None
    assert competition is not None and isinstance(page_id, int) and page_name is not None
    assert column is not None and page_season is not None
    label = page_season.group(1)
    edition = column if column != label else None
    return AchievementDraft(label, competition, result, page_id, page_name, edition)


def check(
    sport: Sport,
    entries: Sequence[AchievementDraft],
    competition_lookup: Lookup,
    drafts: dict[str, CompetitionDraft],
    problems: list[str],
    refused: Collection[str] = frozenset(),
) -> list[AchievementDraft]:
    """Resolve each entry's competition (adding a draft when it has no games) and check D83.

    Returns the entries that survive. An entry with a problem (listed in ``problems``) is left
    out and adds no draft; so is an entry of a competition in ``refused`` (a bad lookup flag,
    listed by ``competitions.check_flags``), with no line of its own.

    The competition's official flag decides whether an entry may be shown, so an entry with no
    unique lookup row (flag unknown) is refused; it is never guessed as unofficial. A season
    with titles and no games is fine (the season is kept). A competition twice in a season
    needs an ``edition`` each, except on the page of a season over two years (``1966/68``).
    """
    seen: set[tuple[str, str, str | None]] = set()
    kept: list[AchievementDraft] = []
    for entry in entries:
        place = where(sport, entry)
        key = match_key(entry.competition_name)
        found: list[str] = []
        if entry.edition is not None and not is_multi_year(entry.season_label):
            found.append(
                f"{place}: Season {entry.edition!r} differs from its season page's "
                f"{entry.season_label!r}, which spans one season"
            )
        slot = (entry.season_label, key, entry.edition)
        if slot in seen and not (entry.edition is None and is_multi_year(entry.season_label)):
            found.append(f"{place}: the competition is listed twice in the season")
        seen.add(slot)
        if key in refused:  # its lookup row is refused and listed already
            problems.extend(found)
            continue
        draft = drafts.get(key)
        if draft is None:
            row = competition_lookup.unique(key)
            if row is not None:
                draft = lookup_draft(row, entry.competition_name)
        if draft is None or not draft.looked_up:
            found.append(
                f"{place}: no unique lookup row, so its official flag is unknown "
                "(add a lookup row on the wiki, or an alias)"
            )
        elif draft.flags[3] and shelf.shelf_rank(sport, draft.name) is None:
            found.append(f"{place}: official, but not in SHELF_ORDER (rank it in shelf.py)")
        if found:
            problems.extend(found)
            continue
        assert draft is not None
        drafts.setdefault(key, draft)
        kept.append(entry)
    for draft in drafts.values():
        ranked = shelf.shelf_rank(sport, draft.name) is not None
        if draft.looked_up and not draft.flags[3] and ranked:
            problems.append(f"{sport.value} {draft.name!r}: in SHELF_ORDER, but not official")
    return kept


def rows(
    sport: Sport, entries: Sequence[AchievementDraft], registry: IdRegistry
) -> list[Achievement]:
    return sorted(
        (
            Achievement(
                season_id=registry.id_of(season_key(a.season_label)),
                competition_id=registry.id_of(
                    competition_key(sport, match_key(a.competition_name))
                ),
                edition=a.edition,
                result=a.result,
                wiki_page_id=a.page_id,
                wiki_page_name=a.page_name,
            )
            for a in entries
        ),
        key=lambda r: (r.season_id, r.competition_id, r.edition or ""),
    )
