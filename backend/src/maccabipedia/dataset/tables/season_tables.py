"""The season tables (T78): the league tables the wiki keeps as template pages `תבנית:טבלת ...`.

They are not in Cargo. Each page calls one of three renderers (`RENDERERS`, one per sport) with the
table as text: rows split by `,`, fields by `^`, and the title, the competition and the season as
parameters. Measured on the whole wiki (the survey of T78): rows are not uniform (a field too many,
a field too few, a last field that is the difference, `0\\` for 0, a team that withdrew has its name
only or `-` everywhere), so a row's shape is checked by the sport and anything else is refused.

The whole table is kept; only the API cuts it to seven rows (`domain/league_table.py`).
"""

import re
from collections import Counter
from collections.abc import Callable, Collection, Mapping, Sequence
from dataclasses import dataclass, field
from typing import Literal

from maccabipedia.cargo.config import SEASON_TABLES_TABLE
from maccabipedia.dataset.ids import IdRegistry, competition_key, season_key, team_key
from maccabipedia.dataset.tables import groups
from maccabipedia.dataset.tables.common import Lookup, Row, page_id_of
from maccabipedia.dataset.tables.competitions import CompetitionDraft
from maccabipedia.dataset.tables.same_club import SAME_CLUB
from maccabipedia.dataset.tables.teams import TeamDraft
from maccabipedia.domain import shelf
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import SeasonTable, SeasonTableGroup, SeasonTableRow
from maccabipedia.text.names import MACCABI_NAME, canonical_text, match_key
from maccabipedia.text.wikitext import plain_text, strip_comments, templates

__all__ = ["SEASON_TABLES_TABLE"]

# The renderer a table page calls, and the sport it means.
RENDERERS: dict[str, Sport] = {
    "טבלת ליגת כדורגל": Sport.FOOTBALL,
    "טבלת כדורסל": Sport.BASKETBALL,
    "טבלת ליגת כדורעף": Sport.VOLLEYBALL,
}
# The values of a row after the name, in the renderer's order (`SeasonTableRow` fields).
FIELDS: dict[Sport, tuple[str, ...]] = {
    Sport.FOOTBALL: ("played", "won", "drawn", "lost", "scored", "conceded", "points"),
    Sport.BASKETBALL: ("played", "won", "lost", "scored", "conceded", "points"),
    Sport.VOLLEYBALL: (
        "played",
        "won",
        "lost",
        "scored",
        "conceded",
        "sets_won",
        "sets_lost",
        "points",
    ),
}
# The parameter that says how many teams go down / play the test games, per sport.
RELEGATED = {
    Sport.FOOTBALL: "מספר יורדות",
    Sport.BASKETBALL: "מספר יורדות",
    Sport.VOLLEYBALL: "קבוצות שיורדות",
}
TEST_TEAMS = {
    Sport.FOOTBALL: "מספר קבוצות למבחנים",
    Sport.BASKETBALL: "מספר קבוצות למבחנים",
    Sport.VOLLEYBALL: "קבוצות למבחנים",
}

# Football table pages that name no season (the wiki shows them on no season page), by page ID,
# measured on the whole wiki (T78): 2683 is 1935, the one league of 1934/35. The other four are old
# copies of tables we show under their own season and 2776 is another draft of 1980/81: skipped,
# named in the build's output. A new page with no season is skipped with a warning.
NO_SEASON_PAGES = {2683: "1934/35"}
OLD_COPIES = {
    2677: "1931/32",
    2681: "1933/34",
    2685: "1935/36",
    2703: "1943/44",
    2776: "1980/81",
}

PLAYOFF_PLAY_IN = "פליי-אין"
GROUP_STAGE = "שלב הבתים"
LEAGUE_WORDS = ("הליגה", "ליגה")  # what is left of `טבלת הליגה`: the plain league table

# A table points field that is a point difference (`+77`, `-9`, `21-`): not table points.
_SIGNED = re.compile(r"[+\-−]\d+|\d+[+\-−]")
_NUMBER = re.compile(r"[+\-−]?\d+")
_DASHES = ("-", "–", "−")
_LEADING_BULLETS = re.compile(r"^[\s*]+")
_TITLE_SEPARATOR = re.compile(r"\s*[-–]\s+|\s+[-–]\s*")

Warn = Callable[[str], None]
PlayoffKind = Literal["playoff", "play_in"]


@dataclass(frozen=True)
class RowDraft:
    name: str
    values: Mapping[str, int | None]


@dataclass(frozen=True)
class ParsedPage:
    """What one table page says, as the page wrote it (no ID yet)."""

    page_id: int
    page_name: str
    sport: Sport
    season: str | None
    competition: str | None
    title: str | None
    stage_number: int | None
    rows: tuple[RowDraft, ...]
    playoffs: tuple[tuple[str, int], ...]
    relegated: int
    test_teams: int
    first_place: int
    notes: tuple[str, ...]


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


@dataclass
class TableParts:
    tables: dict[Sport, list[TableDraft]] = field(
        default_factory=lambda: {sport: [] for sport in Sport}
    )
    warnings: list[str] = field(default_factory=list)


# ---- reading one page -------------------------------------------------------------------------


def number(text: str, warn: Warn) -> int | None:
    """A cell as a number: blank and `-` are unknown; `0\\` (a typo seen on the wiki) is 0 with a
    warning; anything else that is not a number is unknown with a warning."""
    cell = text.strip()
    if cell in ("", *_DASHES):
        return None
    if cell == "0\\":
        warn("a cell is `0\\`, read as 0")
        return 0
    if _NUMBER.fullmatch(cell):
        return int(cell.replace("−", "-"))
    warn(f"a cell is not a number: {cell!r}, left unknown")
    return None


def _is_signed(text: str) -> bool:
    return _SIGNED.fullmatch(text.strip()) is not None


def _count(text: str | None, label: str, warn: Warn) -> int:
    """A count parameter (relegated, test teams): blank is 0."""
    value = (text or "").strip()
    if not value:
        return 0
    if value.isdecimal():
        return int(value)
    warn(f"{label} is not a number: {value!r}, read as 0")
    return 0


def parse_rows(sport: Sport, text: str, warn: Warn) -> list[RowDraft] | None:
    """The rows of the `טבלה` parameter; ``None`` when a row has a shape the sport does not know.

    A row is its name and the sport's values (`FIELDS`), one more value is dropped (an extra
    column that appears on a few pages), a name alone is a team that withdrew. Basketball has two
    more shapes: a last value that is a signed number (`+77`, `21-`) is the point difference, not
    the table points, so the points of the whole table are unknown; and a row with one value less
    has no table points (`played, won, lost, for, against`), or, when that last value is signed,
    is the 1993/94 layout (`won, lost, for, against, difference`, no games played).
    """
    names = FIELDS[sport]
    split = [[cell.strip() for cell in row.split("^")] for row in text.split(",") if row.strip()]
    if not split:
        return []
    for cells in split:
        total = len(cells) - 1
        allowed = {0, len(names), len(names) + 1}
        if sport is Sport.BASKETBALL:
            allowed.add(len(names) - 1)
        if total not in allowed:
            warn(f"a row has {total} values: {cells[0]!r}")
            return None
    short_layout = sport is Sport.BASKETBALL and any(
        len(cells) - 1 == len(names) - 1 and _is_signed(cells[-1]) for cells in split
    )
    points_unknown = sport is Sport.BASKETBALL and any(
        len(cells) - 1 >= len(names) and _is_signed(cells[len(names)]) for cells in split
    )
    rows: list[RowDraft] = []
    for cells in split:
        name, raw = canonical_text(cells[0]), cells[1:]
        values: dict[str, int | None] = dict.fromkeys(names)
        if len(raw) == len(names) - 1 and short_layout:
            keys = ("won", "lost", "scored", "conceded")
            parsed = {key: number(cell, warn) for key, cell in zip(keys, raw[:4], strict=False)}
            values.update(parsed)
        elif raw:
            for key, cell in zip(names, raw, strict=False):
                if key != "points" or not points_unknown:
                    values[key] = number(cell, warn)
        rows.append(RowDraft(name, values))
    return rows


def parse_playoffs(text: str | None, warn: Warn) -> tuple[tuple[str, int], ...]:
    """`עליון^0, תחתון^8`: the group's name (may be blank) and the row it starts at (from 0)."""
    found: list[tuple[str, int]] = []
    for item in (text or "").split(","):
        if not item.strip():
            continue
        name, _, start = item.partition("^")
        if not start.strip().isdecimal():
            warn(f"a playoff has no starting row: {item.strip()!r}, left out")
            continue
        found.append((canonical_text(name), int(start.strip())))
    return tuple(found)


def parse_notes(text: str | None) -> tuple[str, ...]:
    """The notes under the table, one per line, `*` item or `^` part; links and tags become text."""
    notes: list[str] = []
    for line in (text or "").replace("\r", "").split("\n"):
        for part in _LEADING_BULLETS.sub("", line).split("^"):
            note = canonical_text(plain_text(_LEADING_BULLETS.sub("", part)))
            if note:
                notes.append(note)
    return tuple(notes)


def stage_of(title: str | None, competition: str | None) -> str | None:
    """The title without the competition's name, brackets and `טבלת`: `טופ 16`, `בית ד'`,
    `שלב מוקדמות שני, בית ה'`. `בתים` is `שלב הבתים`; what is only the league (`הליגה`) or nothing
    is ``None``."""
    if not title:
        return None
    text = canonical_text(title)
    text = re.sub(r"^טבלת\s+", "", text)
    if competition:
        text = text.replace(canonical_text(competition), " ", 1)
    text = text.replace("(", " ").replace(")", " ")
    text = _TITLE_SEPARATOR.sub(", ", f" {text} ")
    text = re.sub(r"\s+", " ", text).strip(" ,-–")
    text = text.replace(" ,", ",")
    if text in ("", *LEAGUE_WORDS):
        return None
    return GROUP_STAGE if text == "בתים" else text


def parse_page(page_id: int, page_name: str, wikitext: str, warn: Warn) -> ParsedPage | None:
    """One template page as a table; ``None`` for a page that is no table (a comment that says
    there was no league, or a renderer itself) or whose rows have a shape we do not know."""
    text = strip_comments(wikitext)
    if "#default=" in text:  # the European football pages wrap the call in a `{{#switch}}`
        text = text[text.index("#default=") + len("#default=") :]
    for call in templates(text):
        sport = RENDERERS.get(call.name)
        if sport is None:
            continue
        named = call.named
        table = named.get("טבלה", "").strip()
        if not table:
            return None
        rows = parse_rows(sport, table, warn)
        if rows is None:
            return None
        stage_number = named.get("מספר שלב", "").strip()
        first = named.get("מיקום ראשון", "").strip()
        return ParsedPage(
            page_id=page_id,
            page_name=page_name,
            sport=sport,
            season=canonical_text(named["עונה"]) if named.get("עונה", "").strip() else None,
            competition=canonical_text(named["מפעל"]) if named.get("מפעל", "").strip() else None,
            title=canonical_text(named["כותרת"]) if named.get("כותרת", "").strip() else None,
            stage_number=int(stage_number) if stage_number.isdecimal() else None,
            rows=tuple(rows),
            playoffs=parse_playoffs(named.get("פלייאופים"), warn),
            relegated=_count(named.get(RELEGATED[sport]), "the number going down", warn),
            test_teams=_count(named.get(TEST_TEAMS[sport]), "the number of test teams", warn),
            first_place=int(first) if first.isdecimal() and int(first) > 0 else 1,
            notes=parse_notes(named.get("הערות")),
        )
    return None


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


def collect(
    raw_rows: Sequence[Row],
    seasons: Mapping[Sport, Collection[str]],
    competitions: Mapping[Sport, Mapping[str, CompetitionDraft]],
    competition_seasons: Mapping[Sport, Mapping[str, Collection[str]]],
    teams: Mapping[Sport, Mapping[str, TeamDraft]],
    opponent_lookups: Mapping[Sport, Lookup],
    opponents_met: Mapping[Sport, Mapping[str, Collection[str]]],
    problems: list[str],
) -> TableParts:
    """Every table of the season tables' raw file that belongs to a season page we build.

    ``seasons``: each sport's season labels with a page; ``competition_seasons``: competition
    key -> the seasons it has games or a title in; ``opponents_met``: season label -> the keys of
    the opponents played. Refused: Maccabi not exactly once, a competition
    the season does not have, a row shape we do not know. Skipped and named: a table of a season
    with no page, a page with no season. Warned: sums that do not add up, an unreadable number, two
    tables of one season, competition and stage.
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
        if label not in seasons[sport]:
            parts.warnings.append(f"{where}: skipped, no {sport.value} season page for {label}")
            continue
        _add(
            parts,
            parsed,
            label,
            where,
            competitions,
            competition_seasons,
            teams,
            opponent_lookups,
            opponents_met,
            problems,
        )
    _duplicates(parts)
    return parts


def _add(
    parts: TableParts,
    parsed: ParsedPage,
    label: str,
    where: str,
    competitions: Mapping[Sport, Mapping[str, CompetitionDraft]],
    competition_seasons: Mapping[Sport, Mapping[str, Collection[str]]],
    teams: Mapping[Sport, Mapping[str, TeamDraft]],
    opponent_lookups: Mapping[Sport, Lookup],
    opponents_met: Mapping[Sport, Mapping[str, Collection[str]]],
    problems: list[str],
) -> None:
    sport = parsed.sport
    names = [row.name for row in parsed.rows]
    if sum(match_key(name) == match_key(MACCABI_NAME) for name in names) != 1:
        problems.append(f"{where}: Maccabi is not in the table exactly once")
        return
    if parsed.competition is None:
        key = _league_of(competitions[sport], competition_seasons[sport], label)
        if key is None:
            problems.append(f"{where}: no competition, and {label} has no one league")
            return
    else:
        key = match_key(parsed.competition)
    if key not in competitions[sport] or label not in competition_seasons[sport].get(key, ()):
        problems.append(
            f"{where}: {sport.value} {label} has no games or title in {parsed.competition!r}"
        )
        return
    stage = stage_of(parsed.title, parsed.competition)
    draft = competitions[sport][key]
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
                    teams[sport],
                    opponent_lookups[sport],
                    SAME_CLUB[sport],
                    opponents_met[sport].get(label, ()),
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
        outputs[f"{sport.value}/season_tables.json"] = result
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
