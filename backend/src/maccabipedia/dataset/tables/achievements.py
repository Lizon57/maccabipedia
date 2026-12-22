"""The ``<sport>/achievements.json`` tables: the season page's title entries (D83)."""

from collections.abc import Sequence
from dataclasses import dataclass

from maccabipedia.dataset.ids import IdRegistry, competition_key, season_key
from maccabipedia.dataset.tables.common import SPORT_ORDER, Lookup, RawFile, Row, text
from maccabipedia.dataset.tables.competitions import CompetitionDraft, lookup_draft
from maccabipedia.dataset.tables.games import GAMES_TABLES
from maccabipedia.dataset.tables.player_rows import PLAYERS_TABLES
from maccabipedia.domain import shelf
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Achievement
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
    season = row.get("Season")  # a number for a single-year season ("1957")
    if isinstance(season, bool) or not isinstance(season, str | int):
        found.append(f"Season is missing or not text: {season!r}")
    elif str(season) != raw_file.season:
        found.append(f"Season {str(season)!r} is in the {raw_file.season!r} file")
    competition = text(row.get("Competition"))
    if competition is None:
        found.append("Competition is missing")
    result: str | None = None
    try:
        result = shelf.clean_result(row.get("Achievement"))
    except ValueError as error:
        found.append(f"Achievement: {error}")
    page_id = row.get("_pageID")
    page_name = text(row.get("_pageName"))
    if isinstance(page_id, str) and page_id.strip().isdigit():
        page_id = int(page_id)
    if isinstance(page_id, bool) or not isinstance(page_id, int):
        found.append(f"_pageID is not an integer: {page_id!r}")
    if page_name is None:
        found.append("_pageName is missing")
    if found:
        problems.extend(f"{where}: {text_}" for text_ in found)
        return None
    assert competition is not None and isinstance(page_id, int) and page_name is not None
    assert raw_file.season is not None
    return AchievementDraft(raw_file.season, competition, result, page_id, page_name)


def check(
    sport: Sport,
    entries: Sequence[AchievementDraft],
    game_seasons: set[str],
    competition_lookup: Lookup,
    drafts: dict[str, CompetitionDraft],
    problems: list[str],
) -> None:
    """Resolve each entry's competition (adding a draft when it has no games) and check D83.

    The competition's official flag decides whether an entry may be shown, so an entry with no
    unique lookup row (flag unknown) stops the build; it is never guessed as unofficial.
    """
    seen: set[tuple[str, str]] = set()
    for entry in entries:
        where = f"{sport.value} {entry.season_label} {entry.competition_name!r}"
        key = match_key(entry.competition_name)
        if entry.season_label not in game_seasons:
            problems.append(f"{where}: the season has no games in {sport.value}")
        if (entry.season_label, key) in seen:
            problems.append(f"{where}: the competition is listed twice in the season")
        seen.add((entry.season_label, key))
        draft = drafts.get(key)
        if draft is None:
            row = competition_lookup.unique(key)
            if row is not None:
                draft = drafts[key] = lookup_draft(row, entry.competition_name, problems)
        if draft is None or not draft.looked_up:
            problems.append(
                f"{where}: no unique lookup row, so its official flag is unknown "
                "(add a lookup row on the wiki, or an alias)"
            )
        elif draft.flags[3] and shelf.shelf_rank(sport, draft.name) is None:
            problems.append(f"{where}: official, but not in SHELF_ORDER (rank it in shelf.py)")
    for draft in drafts.values():
        ranked = shelf.shelf_rank(sport, draft.name) is not None
        if draft.looked_up and not draft.flags[3] and ranked:
            problems.append(f"{sport.value} {draft.name!r}: in SHELF_ORDER, but not official")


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
                result=a.result,
                wiki_page_id=a.page_id,
                wiki_page_name=a.page_name,
            )
            for a in entries
        ),
        key=lambda r: (r.season_id, r.competition_id),
    )
