"""The raw files of ``data/raw/cargo/``, read once through their manifest and checked against it."""

import hashlib
import json
from dataclasses import dataclass
from pathlib import Path

from maccabipedia.cargo import config as cargo_config
from maccabipedia.cargo import sources
from maccabipedia.dataset.refusals import Refusal
from maccabipedia.dataset.tables.common import RawFile, Row, page_id_of, unescape_row
from maccabipedia.domain.enums import Sport
from maccabipedia.static_files import CheckError

# What the raw manifest holds: a field nobody reads is refused.
_MANIFEST_KEYS = {"exported_at", "files"}
_ENTRY_KEYS = {"path", "table", "sport", "season", "rows", "sha256"}


def _sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


@dataclass
class RawData:
    """Everything the raw manifest lists, read once."""

    files: list[RawFile]  # the files that belong to a sport
    dropped: set[int]  # the `_pageID` of every row left out
    shared: dict[str, dict[str, list[Row]]]  # the shared sources: table -> file stem -> rows


def _known_tables() -> set[str]:
    """Every `table` the raw manifest may list: the sports' Cargo tables and the sources'."""
    return {*(table for sport in cargo_config.SPORTS for table in sport.tables), *sources.tables()}


def read_raw(data_dir: Path, refusals: list[Refusal]) -> RawData:
    """Read every file the raw manifest lists: check its hash and row count, decode its strings.

    A problem is appended to ``refusals`` (stage ``read``): a file with a wrong hash or count is
    still read, a row whose strings cannot be decoded is left out. A table that no sport and no
    source describes is refused, and so is a file of ``sources.SOURCES`` the manifest does not
    list, and a games file without its players file. A manifest with an unknown field raises
    ``CheckError``. The rows of the shared sources (the sports together: season tables T78,
    items T57, albums T51) are kept apart, so ``RawFile.sport`` is always a sport.
    """
    cargo = data_dir / "raw" / "cargo"
    manifest = json.loads((cargo / "manifest.json").read_bytes())
    unknown = manifest.keys() - _MANIFEST_KEYS
    unknown |= {key for entry in manifest["files"] for key in entry.keys() - _ENTRY_KEYS}
    if unknown:
        raise CheckError([f"the raw manifest has unknown fields: {sorted(unknown)}"])
    raw = RawData([], set(), {})
    known, shared = _known_tables(), sources.shared_tables()

    def refuse(table: str, page_id: int | None, page_name: str, value: str) -> None:
        refusals.append(Refusal("refusal", "read", table, page_id, page_name, value))

    for entry in manifest["files"]:
        path = cargo / entry["path"]
        data = path.read_bytes()
        table = entry["table"]
        if table not in known:
            refuse(table, None, "", f"{entry['path']}: table {table!r} is described by no source")
        if _sha256(data) != entry["sha256"]:
            refuse(table, None, "", f"{entry['path']}: sha256 differs from the raw manifest")
        raw_rows = json.loads(data)
        if len(raw_rows) != entry["rows"]:
            refuse(
                table,
                None,
                "",
                f"{entry['path']}: {len(raw_rows)} rows, manifest says {entry['rows']}",
            )
        rows: list[Row] = []
        for raw_row in raw_rows:
            try:
                rows.append(unescape_row(raw_row))  # every string is decoded here, once (D45)
            except ValueError as error:
                page_id = page_id_of(raw_row)
                if page_id is not None:
                    raw.dropped.add(page_id)
                name = raw_row.get("_pageName")
                refuse(
                    table,
                    page_id,
                    name if isinstance(name, str) else "",
                    f"{table} {raw_row.get('_pageID')}: {error}",
                )
        if table in shared and entry["sport"] is not None:
            refuse(table, None, "", f"{entry['path']}: a shared source's file has a sport")
        if entry["sport"] is None:
            if table in shared:
                by_file = raw.shared.setdefault(table, {})
                by_file.setdefault(Path(entry["path"]).stem, []).extend(rows)
            elif table in known:
                refuse(table, None, "", f"{entry['path']}: no sport, and not a shared source")
            continue
        raw.files.append(RawFile(table, Sport(entry["sport"]), entry["season"], rows))
    listed = {entry["path"]: entry["table"] for entry in manifest["files"]}
    for path, table in sources.required_files():
        if path not in listed:
            refuse(table, None, "", f"the raw manifest has no file {path}")
        elif listed[path] != table:
            refuse(table, None, "", f"{path}: listed as table {listed[path]!r}, not {table!r}")
    players_dirs = {sport.games_dir: sport.players_dir for sport in cargo_config.SPORTS}
    for path, table in listed.items():
        folder, _, name = path.rpartition("/")
        if folder in players_dirs and (players := f"{players_dirs[folder]}/{name}") not in listed:
            why = f"{path}: its players file {players} is not listed (export again)"
            refuse(table, None, "", why)
    return raw
