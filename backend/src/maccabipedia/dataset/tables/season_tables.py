"""The season tables (T78): the league tables the wiki keeps as template pages `תבנית:טבלת ...`.

They are not in Cargo. `season_table_page.py` reads a page; here each one is matched to our season,
competition and clubs, and made into the rows of `season_tables.json`. The whole table is kept;
only the API cuts it to seven rows (`domain/league_table.py`).
"""

from collections import Counter
from collections.abc import Collection, Mapping, Sequence
from dataclasses import dataclass, field
from typing import Literal

from maccabipedia.cargo.config import SEASON_TABLES_TABLE
from maccabipedia.corrections.no_season_pages import NO_SEASON_PAGES
from maccabipedia.corrections.old_copies import OLD_COPIES
from maccabipedia.corrections.same_club import SAME_CLUB
from maccabipedia.dataset.ids import IdRegistry, competition_key, season_key, team_key
from maccabipedia.dataset.tables import groups
from maccabipedia.dataset.tables.common import Lookup, Row, page_id_of
from maccabipedia.dataset.tables.competitions import CompetitionDraft
from maccabipedia.dataset.tables.season_table_page import (
    ParsedPage,
    RowDraft,
    Warn,
    parse_page,
    stage_of,
)
from maccabipedia.dataset.tables.teams import TeamDraft
from maccabipedia.domain import shelf
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import SeasonTable, SeasonTableGroup, SeasonTableRow
from maccabipedia.tables import SEASON_TABLES, file_name
from maccabipedia.text.names import MACCABI_NAME, match_key

__all__ = ["SEASON_TABLES_TABLE"]

PLAYOFF_PLAY_IN = "פליי-אין"

PlayoffKind = Literal["playoff", "play_in"]


@dataclass(frozen=True)
class TableDraft:
    """A table of a known season and competition, its teams matched to clubs (keys, no IDs)."""

    sport: Sport
    season_label: str
    competition_key: str
    stage: str | None
    sort_key: tuple[bool, int, int, int]
    first_place: int
    rows: tuple[RowDraft, ...]
    team_keys: tuple[str | None, ...]
    groups: tuple[tuple[int, PlayoffKind, str], ...]
    relegated: int
    test_teams: int
    notes: tuple[str, ...]
    page_id: int
    page_name: str


@dataclass(frozen=True)
class TableLookups:
    """What a table page is matched against, per sport."""

    seasons: Mapping[Sport, Collection[str]]  # the season labels with a page
    competitions: Mapping[Sport, Mapping[str, CompetitionDraft]]
    # competition key -> the seasons it has games or a title in
    competition_seasons: Mapping[Sport, Mapping[str, Collection[str]]]
    teams: Mapping[Sport, Mapping[str, TeamDraft]]
    opponents: Mapping[Sport, Lookup]  # the opponents lookup
    met: Mapping[Sport, Mapping[str, Collection[str]]]  # season label -> the opponents' keys


@dataclass
class TableParts:
    tables: dict[Sport, list[TableDraft]] = field(
        default_factory=lambda: {sport: [] for sport in Sport}
    )
    warnings: list[str] = field(default_factory=list)


def _group_names(parsed: ParsedPage, warn: Warn) -> tuple[tuple[int, PlayoffKind, str], ...]:
    """The playoffs as headings: `פלייאוף עליון`, a blank name is `פלייאוף`, and `פליי-אין` (the
    play-in) stands alone."""
    found: list[tuple[int, PlayoffKind, str]] = []
    for name, start in parsed.playoffs:
        if start >= len(parsed.rows):
            warn(f"a playoff starts at row {start}, the table has {len(parsed.rows)}: left out")
        elif name == PLAYOFF_PLAY_IN:
            found.append((start, "play_in", PLAYOFF_PLAY_IN))
        else:
            found.append((start, "playoff", f"פלייאוף {name}" if name else "פלייאוף"))
    return tuple(sorted(found, key=lambda item: item[0]))


# ---- from pages to tables ---------------------------------------------------------------------


def _stage_rank(parsed: ParsedPage, stage: str | None) -> int:
    """Where a table stands among the tables of one competition: the wiki's stage number, else the
    words (groups and `ראשון` before `טופ 16` and `שני` before the final)."""
    if parsed.stage_number is not None:
        return parsed.stage_number
    text = stage or ""
    if "גמר" in text:
        return 3
    if "טופ" in text or "שני" in text:
        return 2
    return 1 if text else 0


def _check_sums(parsed: ParsedPage, where: str, warnings: list[str]) -> None:
    """The wiki's own tables do not always add up (technical results, typos): one warning a table,
    the numbers stay as the wiki has them."""
    drawn = parsed.sport is Sport.FOOTBALL
    off: list[str] = []
    for row in parsed.rows:
        v = row.values
        parts = [v["won"], v["lost"], *([v["drawn"]] if drawn else [])]
        if v["played"] is None or any(part is None for part in parts):
            continue
        if sum(part or 0 for part in parts) != v["played"]:
            off.append(row.name)
    if off:
        shown = ", ".join(repr(name) for name in off[:3])
        warnings.append(
            f"{where}: {len(off)} team(s) do not add up (played is not the sum): {shown}"
        )


def _is_league(draft: CompetitionDraft) -> bool:
    """The site's rule (`rules.competition_kind`): an international competition is not a league."""
    return draft.flags[0] and not draft.flags[2]


def _league_of(
    drafts: Mapping[str, CompetitionDraft], seasons: Mapping[str, Collection[str]], label: str
) -> str | None:
    """The one official league that has games or a title in the season, else ``None``."""
    leagues = [
        key
        for key, draft in drafts.items()
        if _is_league(draft) and draft.flags[3] and label in seasons.get(key, ())
    ]
    return leagues[0] if len(leagues) == 1 else None


def _team_keys(
    names: Sequence[str],
    drafts: Mapping[str, TeamDraft],
    lookup: Lookup,
    same_club: Mapping[str, Sequence[str]],
    met: Collection[str],
) -> list[str | None]:
    """The club each name stands for: a team we met under that name, else one of the same club (the
    opponents lookup says the names are one club), else one `SAME_CLUB` lists, else ``None``
    (plain text). Maccabi: ``None``.

    ``met``: the keys of the season's opponents."""
    by_label: dict[str, str] = {}
    for key in sorted(drafts):
        by_label.setdefault(drafts[key].group_label, key)
    found: list[str | None] = []
    for name in names:
        key = match_key(name)
        if key == match_key(MACCABI_NAME):
            found.append(None)
        elif key in drafts:
            found.append(key)
        else:
            label, _ = groups.club_label(lookup.index.get(key, []), name)
            found.append(by_label.get(label))
    listed = {match_key(spelling): ours for spelling, ours in same_club.items()}
    taken = {drafts[key].group_label for key in found if key is not None}
    for index, name in enumerate(names):
        if found[index] is None and match_key(name) in listed:
            club = _listed_club(listed[match_key(name)], drafts, met)
            if club is not None and drafts[club].group_label not in taken:
                found[index] = club
                taken.add(drafts[club].group_label)
    return found


def _listed_club(
    ours: Sequence[str], drafts: Mapping[str, TeamDraft], met: Collection[str]
) -> str | None:
    """Of the names `SAME_CLUB` gives a spelling, the one met this season; none or several met:
    only a list of one name says which."""
    keys = [match_key(name) for name in ours]
    played = [key for key in keys if key in met]
    if len(played) != 1:
        played = keys if len(keys) == 1 else []
    return played[0] if played and played[0] in drafts else None


def collect(raw_rows: Sequence[Row], lookups: TableLookups, problems: list[str]) -> TableParts:
    """Every table of the season tables' raw file that belongs to a season page we build.

    Refused: Maccabi not exactly once, a competition the season does not have, a row shape we
    do not know. Skipped and named: a table of a season with no page, a page with no season.
    Warned: sums that do not add up, an unreadable number, two tables of one season, competition
    and stage.
    """
    parts = TableParts()
    for row in sorted(raw_rows, key=lambda r: page_id_of(r) or 0):
        page_id, name, text = page_id_of(row), row.get("_pageName"), row.get("wikitext")
        if page_id is None or not isinstance(name, str) or not isinstance(text, str):
            problems.append(f"season tables: a row without a page ID, name or text: {row}")
            continue
        where = f"{page_id}: season table {name!r}"
        local: list[str] = []
        parsed = parse_page(page_id, name, text, local.append)
        if parsed is None:
            if local:
                problems.append(f"{where}: {local[0]}")
            continue
        parts.warnings.extend(f"{where}: {message}" for message in local)
        if page_id in OLD_COPIES:
            parts.warnings.append(f"{where}: skipped, an old copy of {OLD_COPIES[page_id]}")
            continue
        label = parsed.season or NO_SEASON_PAGES.get(page_id)
        if label is None or "{{" in label:
            if label is None:
                parts.warnings.append(f"{where}: skipped, the page names no season")
            continue
        sport = parsed.sport
        if label not in lookups.seasons[sport]:
            parts.warnings.append(f"{where}: skipped, no {sport.value} season page for {label}")
            continue
        _add(parts, parsed, label, where, lookups, problems)
    _duplicates(parts)
    return parts


def _add(
    parts: TableParts,
    parsed: ParsedPage,
    label: str,
    where: str,
    lookups: TableLookups,
    problems: list[str],
) -> None:
    sport = parsed.sport
    competitions = lookups.competitions[sport]
    competition_seasons = lookups.competition_seasons[sport]
    names = [row.name for row in parsed.rows]
    if sum(match_key(name) == match_key(MACCABI_NAME) for name in names) != 1:
        problems.append(f"{where}: Maccabi is not in the table exactly once")
        return
    if parsed.competition is None:
        key = _league_of(competitions, competition_seasons, label)
        if key is None:
            problems.append(f"{where}: no competition, and {label} has no one league")
            return
    else:
        key = match_key(parsed.competition)
    if key not in competitions or label not in competition_seasons.get(key, ()):
        problems.append(
            f"{where}: {sport.value} {label} has no games or title in {parsed.competition!r}"
        )
        return
    stage = stage_of(parsed.title, parsed.competition)
    draft = competitions[key]
    local: list[str] = []
    playoffs = _group_names(parsed, local.append)
    relegated, tests = parsed.relegated, parsed.test_teams
    if relegated + tests >= len(parsed.rows) and relegated + tests:
        local.append(
            f"{relegated} going down and {tests} to the test games of {len(parsed.rows)} teams: "
            "ignored"
        )
        relegated = tests = 0
    parts.warnings.extend(f"{where}: {message}" for message in local)
    _check_sums(parsed, where, parts.warnings)
    rank = shelf.shelf_rank(sport, draft.name)
    parts.tables[sport].append(
        TableDraft(
            sport=sport,
            season_label=label,
            competition_key=key,
            stage=stage,
            sort_key=(
                not _is_league(draft),
                rank if rank is not None else 1000,
                _stage_rank(parsed, stage),
                parsed.page_id,
            ),
            first_place=parsed.first_place,
            rows=parsed.rows,
            team_keys=tuple(
                _team_keys(
                    names,
                    lookups.teams[sport],
                    lookups.opponents[sport],
                    SAME_CLUB[sport],
                    lookups.met[sport].get(label, ()),
                )
            ),
            groups=playoffs,
            relegated=relegated,
            test_teams=tests,
            notes=parsed.notes,
            page_id=parsed.page_id,
            page_name=parsed.page_name,
        )
    )


def _duplicates(parts: TableParts) -> None:
    for sport, tables in parts.tables.items():
        seen = Counter((t.season_label, t.competition_key, t.stage) for t in tables)
        for (label, key, stage), count in sorted(seen.items(), key=str):
            if count > 1:
                parts.warnings.append(
                    f"season tables: {sport.value} {label} has {count} tables of {key!r}, "
                    f"stage {stage!r}"
                )


def unmatched_names(parts: TableParts) -> tuple[int, int]:
    """How many different team names, and rows, have no club we met (shown as plain text)."""
    names: set[tuple[Sport, str]] = set()
    rows = 0
    for sport, tables in parts.tables.items():
        for table in tables:
            for row, team in zip(table.rows, table.team_keys, strict=True):
                if team is None and match_key(row.name) != match_key(MACCABI_NAME):
                    names.add((sport, match_key(row.name)))
                    rows += 1
    return len(names), rows


def rows(
    parts: TableParts,
    registry: IdRegistry,
) -> dict[str, Sequence[SeasonTable]]:
    """``<sport>/season_tables.json`` of every sport: by season, then the table's `order`
    (the league first, then the competition's place on the shelf, then its stage)."""
    outputs: dict[str, Sequence[SeasonTable]] = {}
    for sport in Sport:
        by_season: dict[str, list[TableDraft]] = {}
        for table in parts.tables[sport]:
            by_season.setdefault(table.season_label, []).append(table)
        result: list[SeasonTable] = []
        for label in sorted(by_season, key=lambda label: registry.id_of(season_key(label))):
            ordered = sorted(by_season[label], key=lambda table: table.sort_key)
            for order, table in enumerate(ordered, start=1):
                result.append(_table_row(sport, table, order, registry))
        outputs[file_name(SEASON_TABLES, sport)] = result
    return outputs


def _table_row(sport: Sport, table: TableDraft, order: int, registry: IdRegistry) -> SeasonTable:
    team_ids = [
        None if team is None else registry.id_of(team_key(sport, team)) for team in table.team_keys
    ]
    return SeasonTable(
        season_id=registry.id_of(season_key(table.season_label)),
        competition_id=registry.id_of(competition_key(sport, table.competition_key)),
        stage=table.stage,
        order=order,
        first_place=table.first_place,
        rows=[
            SeasonTableRow(
                name=row.name,
                team_id=team_id,
                played=row.values.get("played"),
                won=row.values.get("won"),
                drawn=row.values.get("drawn"),
                lost=row.values.get("lost"),
                scored=row.values.get("scored"),
                conceded=row.values.get("conceded"),
                sets_won=row.values.get("sets_won"),
                sets_lost=row.values.get("sets_lost"),
                points=row.values.get("points"),
            )
            for row, team_id in zip(table.rows, team_ids, strict=True)
        ],
        groups=[
            SeasonTableGroup(first_row=start, kind=kind, name=name)
            for start, kind, name in table.groups
        ],
        relegated=table.relegated,
        test_teams=table.test_teams,
        notes=list(table.notes),
        wiki_page_id=table.page_id,
        wiki_page_name=table.page_name,
    )
