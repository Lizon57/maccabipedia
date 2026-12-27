"""The two guards of the export against a short answer from the wiki (T72), both off with
``accept_fall``: the seasons discovery lists against the old manifest's, then each fetched file
against the one it replaces (T57 moved them here from ``snapshot.py``)."""

import json
from collections.abc import Mapping
from pathlib import Path
from typing import TYPE_CHECKING, Any

from maccabipedia.cargo import config
from maccabipedia.cargo.client import CargoError
from maccabipedia.falls import ANY_LOSS, NINETY, compare

if TYPE_CHECKING:  # the types only: `snapshot` imports this module
    from maccabipedia.cargo.snapshot import SportSeasons
    from maccabipedia.cargo.sources import Job


def plan_falls(
    old_files: Mapping[str, dict[str, Any]], plan: Mapping[str, SportSeasons]
) -> list[str]:
    """First guard: the seasons the wiki lists now against the last manifest's games and titles
    files; any loss, every sport at once (a short answer from a table being rebuilt)."""
    lines: list[str] = []
    for sport in config.SPORTS:
        for table, unit, now in (
            (sport.games_table, "games", plan[sport.sport].games),
            (sport.achievements_table, "titles", plan[sport.sport].titles),
        ):
            before = {
                f"{sport.sport} {entry['season']}": entry["rows"]
                for entry in old_files.values()
                if entry["table"] == table and entry["season"] is not None
            }
            new = {f"{sport.sport} {season}": rows for season, rows in now.items()}
            lines.extend(compare(before, new, ANY_LOSS, unit)[0])
    return lines


def check_plan(
    old_files: Mapping[str, dict[str, Any]], plan: Mapping[str, SportSeasons], accept_fall: bool
) -> None:
    if not old_files:
        print("no earlier manifest: nothing to compare the seasons with", flush=True)
        return
    lines = plan_falls(old_files, plan)
    if not lines:
        return
    if accept_fall:
        print("--accept-fall lets these through:", *lines, sep="\n  ", flush=True)
        return
    raise CargoError(
        "the wiki lists fewer games or titles than the last export:\n  "
        + "\n  ".join(lines)
        + "\nA table being rebuilt gives a short answer: check the wiki first, then export again "
        "with --accept-fall if the loss is real. No file was changed."
    )


def stored_rows(root: Path, job: Job, entry: dict[str, Any] | None) -> int | None:
    """The rows the file held before: the manifest's count, else (a players file is unlisted
    once its games were fetched again) the rows of the file on disk, else None."""
    if entry is not None:
        return int(entry["rows"])
    target = root / job.path
    if not target.exists():
        return None
    return len(json.loads(target.read_text(encoding="utf-8")))


def guard_file(
    root: Path,
    job: Job,
    entry: dict[str, Any] | None,
    rows: int,
    accept_fall: bool,
    *,
    exact: bool,
) -> None:
    """Second guard: a fetched file against the one it replaces, before it is written. A file
    that is ``exact`` (games, titles, season tables) may lose nothing; any other file may lose 10%
    (a deleted scan is routine). A smaller loss is a line. Stops the run with the old file in
    place; what was fetched before it is saved."""
    before = stored_rows(root, job, entry)
    if before is None:
        return
    falls, notes = compare(
        {job.path: before}, {job.path: rows}, ANY_LOSS if exact else NINETY, "rows"
    )
    for line in notes:
        print(f"smaller than before, written: {line}", flush=True)
    if not falls:
        return
    if accept_fall:
        print(f"--accept-fall lets this through: {falls[0]}", flush=True)
        return
    raise CargoError(
        f"{falls[0]}: the old file stays; check the wiki first (a table being rebuilt gives a "
        "short answer), then export again with --accept-fall if the loss is real"
    )
