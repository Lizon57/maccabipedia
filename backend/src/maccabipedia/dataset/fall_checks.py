"""What fell against the data being replaced: a build that lost rows without a word stops here."""

from pathlib import Path

from maccabipedia.dataset import output
from maccabipedia.dataset.refusals import Refusal
from maccabipedia.dataset.report import BuildError, BuildReport
from maccabipedia.falls import ANY_LOSS, HALF, NINETY, compare
from maccabipedia.tables import GAMES, LINEUPS, TABLES


def _season_counts(static: Path) -> dict[str, int] | None:
    """The folder's season page counts, or None when it is missing or unreadable."""
    try:
        return output.season_counts(static) if static.exists() else None
    except OSError, ValueError, KeyError, TypeError:
        return None


SMALL_KIND = 10  # items: under this many in a kind, only losing all of it is a fall


def _item_falls(static: Path, new: Path, report: BuildReport) -> list[str]:
    """Each sport's items per kind against the data being replaced (T57): a kind of 10 or more
    keeps 90%, a smaller one falls only when all of it is gone (a scan deleted on the wiki is
    routine; a whole kind gone is a short answer)."""
    before, now = output.item_counts(static), output.item_counts(new)
    big = {name: rows for name, rows in before.items() if rows >= SMALL_KIND}
    small = {name: rows for name, rows in before.items() if rows < SMALL_KIND}
    lines: list[str] = []
    for old, keep in ((big, NINETY), (small, 1)):
        falls, notes = compare(old, now, keep, "items")
        lines.extend(falls)
        report.notes.extend(f"smaller than the last build: {line}" for line in notes)
    return sorted(lines)


def album_falls(static: Path, new: Path, report: BuildReport) -> list[str]:
    """Each kind of album against the data being replaced (T51), over the three sports: the people
    who have a number and the files they add up to must keep 90%. A category prefix renamed on the
    wiki, or a short answer, would empty a kind without a word."""
    falls, notes = compare(output.album_counts(static), output.album_counts(new), NINETY, "albums")
    report.notes.extend(f"smaller than the last build: {line}" for line in notes)
    return falls


def data_falls(static: Path, new: Path, report: BuildReport) -> list[str]:
    """Games and lineups per sport and season against the data being replaced (T72): a game lost
    in any season, or a season's lineups under 90%; a raw manifest that lists a season's games
    but not its players would build without a word otherwise. Also a season table that had files
    and has none (the API would not start), each sport's items under 90% (T57) and the album
    numbers (T51)."""
    old, unreadable = output.old_row_counts(static)
    if unreadable:
        report.warnings.append(unreadable)
    if old is None:
        report.notes.append("no earlier build: nothing to compare the games and lineups with")
        return []
    lines: list[str] = []
    for folder, unit, keep in (
        (GAMES.name, "games", ANY_LOSS),
        (LINEUPS.name, "lineups", NINETY),
    ):
        before, now = (
            {
                f"{name.split('/')[0]} {Path(name).stem}": rows
                for name, rows in counts.items()
                if name.split("/")[1:2] == [folder] and name.endswith(".json")
            }
            for counts in (old, report.row_counts)
        )
        falls, notes = compare(before, now, keep, unit)
        lines.extend(falls)
        report.notes.extend(f"smaller than the last build: {line}" for line in notes)
    for table in TABLES:
        for sport in table.sports if table.per_season else ():
            prefix = f"{sport.value}/{table.name}/"
            had = sum(name.startswith(prefix) for name in old)
            if had and not any(name.startswith(prefix) for name in report.row_counts):
                lines.append(f"{sport.value} {table.name}: no file at all (was {had})")
    return [*lines, *_item_falls(static, new, report), *album_falls(static, new, report)]


def check_falls(
    static: Path, new: Path, report: BuildReport, dry_run: bool, accept_fall: bool
) -> None:
    """Everything that fell against the data being replaced, in one error: seasons with a
    captain / staff / table at half (a renamed template parameter on the wiki would empty them
    without a word, T36), games and lineups per season (T72)."""
    now, before = output.season_counts(new), _season_counts(static)
    report.season_lines = output.season_lines(now, before)
    season_falls = compare(before or {}, now, HALF, "seasons")[0]
    lost = data_falls(static, new, report)
    falls = [
        *(f"season pages fell by more than half: {fall}" for fall in season_falls),
        *(f"fell: {fall}" for fall in lost),
    ]
    if not falls:
        return
    if dry_run:
        for fall in season_falls:
            report.warnings.append(f"season pages fell: {fall}")
            report.refusals.append(Refusal("warning", "season_pages", "", None, "", fall))
        for fall in lost:
            report.warnings.append(f"fell: {fall}")
            report.refusals.append(Refusal("warning", "falls", "", None, "", fall))
    elif not accept_fall:
        raise BuildError(
            [
                *falls,
                "a renamed template parameter on the wiki, or a short answer from it, would do "
                "this: check the wiki first; if the fall is real, build again with --accept-fall",
            ]
        )
    else:
        report.notes.extend(f"--accept-fall lets this through: {fall}" for fall in falls)
