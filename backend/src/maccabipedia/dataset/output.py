"""Writing ``data/static/`` so that a build which fails changes nothing (T36, D109).

The order, and what a crash leaves behind (the next build repairs it, ``recover``):

1. write every file to ``static.new/`` and the registry to ``ids.json.new``, and check
   ``static.new/``: a crash leaves the old data whole and ``ids.json`` untouched; the next build
   deletes both new names;
2. ``static`` -> ``static.old``, then ``static.new`` -> ``static``: a crash between the two
   leaves no ``static/`` (the API refuses to start and says to run the build); the next build
   puts ``static.old/`` back first;
3. ``ids.json.new`` -> ``ids.json`` (one atomic replace, never a write into the live file): a
   crash before it leaves new data with the old registry, and the same raw files give the same
   IDs again (the registry only ever hands out IDs in sorted key order). A replace that fails
   puts the old folder back, so the build changes nothing;
4. delete ``static.old/``: a crash before it leaves one leftover, deleted by the next build.

A rename that fails is retried for ``RETRY_SECONDS`` (a virus scanner or an indexer may hold the
folder for a moment), then the old folder is put back and the error says what to close.
Windows refuses to rename a folder while any program has a file in it open, or a terminal stands
in it; an editor that only watches it is fine, and the API reads everything at start and holds
nothing after.
"""

import hashlib
import json
import os
import shutil
import time
from collections.abc import Callable, Mapping, Sequence
from pathlib import Path

from pydantic import BaseModel

from maccabipedia.domain.enums import Sport
from maccabipedia.tables import (
    ALBUMS,
    ITEMS,
    SEASON_ARTICLES,
    SEASON_CAPTAINS,
    SEASON_STAFF,
    SEASON_TABLES,
    Table,
    table_path,
)

STATIC = "static"
NEW = "static.new"
OLD = "static.old"
REGISTRY = "ids.json"
REGISTRY_NEW = "ids.json.new"
MANIFEST = "manifest.json"
RETRY_SECONDS = 2.0
RETRY_PAUSE = 0.1

# The season page tables whose counts the build compares with the last build (T36 bug 5).
COUNTED_PER_SEASON: dict[str, Table[BaseModel]] = {
    "captains": SEASON_CAPTAINS,
    "staff": SEASON_STAFF,
    "articles": SEASON_ARTICLES,
    "tables": SEASON_TABLES,  # T78: a renamed renderer would empty them without a word
}


class OutputError(OSError):
    """The folders could not be swapped; the message says what to do."""


def write_json(path: Path, value: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(value, ensure_ascii=False, indent=2) + "\n"
    with path.open("w", encoding="utf-8", newline="\n") as file:
        file.write(text)


def _retry(action: Callable[[], object]) -> None:
    """Run a rename or replace, retrying a refusal for ``RETRY_SECONDS`` (Windows)."""
    deadline = time.monotonic() + RETRY_SECONDS
    while True:
        try:
            action()
            return
        except PermissionError:
            if time.monotonic() >= deadline:
                raise
            time.sleep(RETRY_PAUSE)


def _rename(source: Path, target: Path) -> None:
    _retry(lambda: source.rename(target))


def _replace(source: Path, target: Path) -> None:
    _retry(lambda: os.replace(source, target))


def _move(source: Path, target: Path) -> None:
    """``_rename``, with an error that names the two folders involved."""
    try:
        _rename(source, target)
    except OSError as error:
        raise OutputError(
            f"cannot rename {source} to {target} ({error}): close any program that has a file "
            f"in {source} or {target} open, or a terminal standing in one of them, then build again"
        ) from error


def recover(data_dir: Path, warnings: list[str]) -> None:
    """Undo what a crashed build left (the table at the top). Run first by every build."""
    static, old = data_dir / STATIC, data_dir / OLD
    if old.exists() and not static.exists():
        try:
            _move(old, static)  # crashed between the two renames: the old data comes back
        except OutputError as error:
            raise OutputError(
                f"{error} (the last build did not finish: {old} holds the data)"
            ) from error
        warnings.append(f"{old} was put back as {static} (the last build did not finish)")
    discard_new(data_dir)
    if old.exists():
        remove_old(data_dir, warnings)


def discard_new(data_dir: Path, *, strict: bool = True) -> None:
    """Delete ``static.new/`` and ``ids.json.new`` (a build that failed, or one that crashed).
    With ``strict`` off what cannot be deleted is left for the next build, so the real error is
    not hidden."""
    for path in (data_dir / REGISTRY_NEW, data_dir / NEW):
        try:
            if path.is_dir():
                shutil.rmtree(path, ignore_errors=not strict)
            elif path.exists():
                path.unlink()
        except OSError as error:
            if strict:
                raise OutputError(
                    f"cannot delete {path} ({error}): close the program using it, then build again"
                ) from error


def remove_old(data_dir: Path, warnings: list[str]) -> None:
    """Delete ``static.old/``; failing is only a warning, the next build deletes it."""
    old = data_dir / OLD
    if not old.exists():  # a first build has no old data
        return
    try:
        shutil.rmtree(old)
    except OSError as error:
        warnings.append(f"cannot delete {old} ({error}): the next build deletes it")


def write_new(
    data_dir: Path,
    outputs: Mapping[str, Sequence[BaseModel]],
    raw_manifest_sha: str,
    format_version: int,
) -> dict[str, int]:
    """Write every file and the manifest to ``static.new/``; returns the row count per file."""
    new = data_dir / NEW
    row_counts: dict[str, int] = {}
    for relative, rows in sorted(outputs.items()):
        write_json(new / relative, [row.model_dump(mode="json") for row in rows])
        row_counts[relative] = len(rows)
    manifest = {
        "format_version": format_version,
        "raw_manifest_sha256": raw_manifest_sha,
        "row_counts": row_counts,
        # Every other static file's SHA-256: the manifest's own hash is the data version.
        "file_sha256": {
            relative: hashlib.sha256((new / relative).read_bytes()).hexdigest()
            for relative in sorted(outputs)
        },
    }
    write_json(new / MANIFEST, manifest)
    return row_counts


def write_registry(data_dir: Path, text: str) -> None:
    """Write the registry's new content to ``ids.json.new`` (never into the live file)."""
    with (data_dir / REGISTRY_NEW).open("w", encoding="utf-8", newline="\n") as file:
        file.write(text)
        file.flush()
        os.fsync(file.fileno())


def swap(data_dir: Path) -> None:
    """``static`` -> ``static.old``, ``static.new`` -> ``static``; the old folder is put back
    when the second rename fails."""
    static, new, old = data_dir / STATIC, data_dir / NEW, data_dir / OLD
    had_static = static.exists()
    if had_static:
        _move(static, old)  # nothing has changed yet when this fails
    try:
        _move(new, static)
    except OutputError as error:
        if had_static:
            try:
                _move(old, static)
            except OutputError as restore:
                raise OutputError(
                    f"{error}; and {old} could not be put back ({restore}); "
                    "the next build puts it back"
                ) from restore
        raise


def publish_registry(data_dir: Path) -> None:
    """``ids.json.new`` -> ``ids.json``, the last step of the swap. If it fails the swap is
    undone, so the build changes nothing."""
    live = data_dir / REGISTRY
    try:
        _replace(data_dir / REGISTRY_NEW, live)
    except OSError as error:
        try:
            _undo_swap(data_dir)
        except OutputError as undo:
            raise OutputError(
                f"cannot replace {live} ({error}), and the swap could not be undone ({undo}): "
                f"{data_dir / STATIC} may be missing or not match {live}; close the program "
                "using it and build again before using or committing the data"
            ) from error
        raise OutputError(
            f"cannot replace {live} ({error}): close the program using it or make it writable; "
            "nothing was changed"
        ) from error


def _undo_swap(data_dir: Path) -> None:
    static, new, old = data_dir / STATIC, data_dir / NEW, data_dir / OLD
    _move(static, new)
    if old.exists():
        _move(old, static)


def season_counts(static: Path) -> dict[str, int]:
    """Seasons with a captain / with staff per sport, read from the season page tables, e.g.
    ``{"basketball captains": 3, "volleyball staff": 2}``. A sport with neither file is left out."""
    counts: dict[str, int] = {}
    for name, table in COUNTED_PER_SEASON.items():
        for sport in table.sports:
            path = table_path(static, table, sport)
            if path.exists():
                rows = json.loads(path.read_text(encoding="utf-8"))
                counts[f"{sport.value} {name}"] = len({row["season_id"] for row in rows})
    return counts


def old_row_counts(static: Path) -> tuple[dict[str, int] | None, str | None]:
    """``row_counts`` of the data being replaced, and why there are none: no folder (a first
    build, nothing to compare) or a manifest that cannot be read (a warning)."""
    if not static.exists():
        return None, None
    try:
        counts = json.loads((static / MANIFEST).read_text(encoding="utf-8"))["row_counts"]
        return {str(name): int(rows) for name, rows in counts.items()}, None
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as error:
        return None, f"{static / MANIFEST} cannot be read ({error}): nothing to compare"


def item_counts(folder: Path) -> dict[str, int]:
    """``"<sport> <kind>"`` -> items, read from each sport's ``items.json`` in ``folder`` (T57);
    a missing or unreadable file counts nothing."""
    counts: dict[str, int] = {}
    for sport in Sport:
        try:
            rows = json.loads(table_path(folder, ITEMS, sport).read_text(encoding="utf-8"))
        except OSError, ValueError:
            continue
        if not isinstance(rows, list):
            continue
        for row in rows:
            kind = row.get("kind") if isinstance(row, dict) else None
            if isinstance(kind, str):
                key = f"{sport.value} {kind}"
                counts[key] = counts.get(key, 0) + 1
    return counts


def album_counts(folder: Path) -> dict[str, int]:
    """The album numbers over the three sports, read from each ``albums.json`` in ``folder``
    (T51): the people with stickers and with photos, and the files they add up to, e.g.
    ``{"stickers people": 384, "stickers files": 1530, ...}``. A missing or unreadable file counts
    nothing."""
    counts = {
        f"{kind} {what}": 0 for kind in ("stickers", "photos") for what in ("people", "files")
    }
    for sport in Sport:
        try:
            rows = json.loads(table_path(folder, ALBUMS, sport).read_text(encoding="utf-8"))
        except OSError, ValueError:
            continue
        if not isinstance(rows, list):
            continue
        for row in rows:
            if not isinstance(row, dict):
                continue
            for kind in ("stickers", "photos"):
                number = row.get(kind)
                if isinstance(number, int) and number > 0:
                    counts[f"{kind} people"] += 1
                    counts[f"{kind} files"] += number
    return counts


def season_lines(new: Mapping[str, int], old: Mapping[str, int] | None) -> list[str]:
    """The lines to print: every count of the new build, with the last build's in brackets."""
    return [
        f"{key}: {new.get(key, 0)} seasons" + ("" if old is None else f" (was {old.get(key, 0)})")
        for key in sorted(set(new) | set(old or {}))
    ]
