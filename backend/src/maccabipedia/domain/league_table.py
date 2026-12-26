"""The season table's window and headings, in one place (T78, owner: always at most 7 rows).

A season table is kept whole (`SeasonTable`); the page shows seven rows of it at most: Maccabi
with three above and three below, the first seven when Maccabi is in the top three, the last seven
near the bottom, the whole table when it has seven or fewer. There is no "full table" anywhere.

Headings stand among the rows: the wiki's playoffs, the teams that go down (in a league) or did not
go on (elsewhere), the test games, and "went on" above the rest of a table whose last teams did not.
When the seven rows start inside a group, its heading is moved to the top, so the first row is
never without its heading.
"""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from typing import Literal

from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Achievement, Competition, SeasonTable
from maccabipedia.text.names import MACCABI_NAME

WINDOW = 7  # the most rows the page ever shows
AROUND = 3  # rows shown above and below Maccabi

HeadingKind = Literal["playoff", "play_in", "advanced", "not_advanced", "relegated", "test"]
ColumnName = Literal["played", "won", "drawn", "lost", "sets", "scored", "difference", "points"]


@dataclass(frozen=True)
class Heading:
    row: int  # index in the whole table, or in the window once cut
    kind: HeadingKind
    name: str | None  # the wiki's own words (a playoff); None: the page says it by `kind`


@dataclass(frozen=True)
class Cut:
    """The rows of a table that are shown, and the headings among them (`row` from 0 in them)."""

    start: int
    stop: int
    maccabi: int  # index of Maccabi's row in the whole table
    headings: tuple[Heading, ...]


def maccabi_index(table: SeasonTable) -> int:
    """Where Maccabi is in the table; the build and the check say it is there exactly once."""
    return next(index for index, row in enumerate(table.rows) if row.name == MACCABI_NAME)


def window(total: int, maccabi: int) -> tuple[int, int]:
    """The shown rows as ``(start, stop)``: seven at most, Maccabi in them, three each side where
    the table allows it."""
    if total <= WINDOW:
        return 0, total
    start = min(max(maccabi - AROUND, 0), total - WINDOW)
    return start, start + WINDOW


def headings(table: SeasonTable, is_league: bool, finished: bool) -> list[Heading]:
    """Every heading of the whole table, by the row it starts at.

    The last ``relegated`` rows: "went down" in a league, "did not go on" elsewhere; the
    ``test_teams`` above them play the test games. Elsewhere, when the table finished and has no
    playoffs, the rest is headed "went on". A season still running has no "went on": nobody went
    down yet, the page says where the line is.
    """
    total = len(table.rows)
    found = [Heading(group.first_row, group.kind, group.name) for group in table.groups]
    if table.relegated:
        if not is_league and finished and not table.groups:
            found.append(Heading(0, "advanced", None))
        found.append(
            Heading(total - table.relegated, "relegated" if is_league else "not_advanced", None)
        )
    if table.test_teams and is_league:
        found.append(Heading(total - table.relegated - table.test_teams, "test", None))
    return sorted(found, key=lambda heading: heading.row)


def cut(table: SeasonTable, is_league: bool, finished: bool) -> Cut:
    """The window of the table and its headings, the running group's heading on top."""
    maccabi = maccabi_index(table)
    start, stop = window(len(table.rows), maccabi)
    every = headings(table, is_league, finished)
    inside = [Heading(h.row - start, h.kind, h.name) for h in every if start <= h.row < stop]
    if start > 0 and not any(h.row == start for h in every):
        running = [h for h in every if h.row < start]
        if running:  # the group the first shown row is in
            inside.insert(0, Heading(0, running[-1].kind, running[-1].name))
    return Cut(start, stop, maccabi, tuple(inside))


def is_finished(
    season_id: int,
    newest_season_id: int,
    competition: Competition,
    achievements: Sequence[Achievement],
    competitions: Mapping[int, Competition],
) -> bool:
    """A table is unfinished only in the sport's newest listed season, while the titles data holds
    no result of its competition. There is no clock: the words change with the export that brings
    the result."""
    if season_id != newest_season_id:
        return True
    return any(
        row.result is not None and competitions[row.competition_id].group_id == competition.group_id
        for row in achievements
    )


def columns(table: SeasonTable, sport: Sport) -> list[ColumnName]:
    """The columns some team of the whole table has a number for, in the page's order. The
    difference is worked out from the two scores, never taken as points; volleyball has none."""
    rows = table.rows
    both = any(r.scored is not None and r.conceded is not None for r in rows)
    known: list[tuple[ColumnName, bool]] = [
        ("played", any(r.played is not None for r in rows)),
        ("won", any(r.won is not None for r in rows)),
        ("drawn", any(r.drawn is not None for r in rows)),
        ("lost", any(r.lost is not None for r in rows)),
        ("sets", any(r.sets_won is not None and r.sets_lost is not None for r in rows)),
        ("scored", both),
        ("difference", both and sport is not Sport.VOLLEYBALL),
        ("points", any(r.points is not None for r in rows)),
    ]
    return [name for name, present in known if present]
