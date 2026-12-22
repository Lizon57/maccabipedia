"""Config -> raw Cargo files (as Cargo returned them) + ``manifest.json``."""

import hashlib
import json
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from maccabipedia.cargo import config
from maccabipedia.cargo.client import CargoClient

MANIFEST_VERSION = 1


@dataclass(frozen=True)
class Job:
    table: str
    sport: str
    season: str | None  # None for lookups
    path: str  # relative to data/raw/cargo, forward slashes
    where: str | None
    ids_from: str | None = None  # players: the games file (same root) whose `_pageID`s to ask for


def jobs() -> list[Job]:
    result: list[Job] = []
    for sport in config.SPORTS:
        for season in sport.seasons:
            path = f"{sport.games_dir}/{season.replace('/', '-')}.json"
            result.append(Job(sport.games_table, sport.sport, season, path, f"Season='{season}'"))
        for season in sport.seasons:
            path = f"{sport.achievements_dir}/{season.replace('/', '-')}.json"
            where = f"Season='{season}'"
            result.append(Job(sport.achievements_table, sport.sport, season, path, where))
        for season in sport.seasons:
            games_path = f"{sport.games_dir}/{season.replace('/', '-')}.json"
            path = f"{sport.players_dir}/{season.replace('/', '-')}.json"
            result.append(Job(sport.players_table, sport.sport, season, path, None, games_path))
        for table, path in zip(sport.lookup_tables, sport.lookup_files, strict=True):
            result.append(Job(table, sport.sport, None, path, None))
    return result


def _dump(value: object) -> bytes:
    return (json.dumps(value, ensure_ascii=False, indent=1) + "\n").encode("utf-8")


def _query_text(job: Job, fields: list[str]) -> str:
    text = f"tables={job.table}; fields={','.join(fields)}; order by={config.ORDER_BY}"
    if job.ids_from:
        return (
            f"{text}; where=_pageID IN (the game pages of {job.ids_from}, "
            f"{config.PLAYERS_CHUNK} per request)"
        )
    return f"{text}; where={job.where}" if job.where else text


def _export_players(
    client: CargoClient, job: Job, fields: list[str], root: Path
) -> list[dict[str, Any]]:
    """The player rows of every game in the job's games file, in chunks, in `_pageID` order."""
    games = json.loads((root / str(job.ids_from)).read_text(encoding="utf-8"))
    page_ids = sorted({int(game["_pageID"]) for game in games})
    rows: list[dict[str, Any]] = []
    for start in range(0, len(page_ids), config.PLAYERS_CHUNK):
        chunk = page_ids[start : start + config.PLAYERS_CHUNK]
        where = f"_pageID IN ({','.join(str(page_id) for page_id in chunk)})"
        rows.extend(client.export(job.table, fields, where))
    return rows


def run(data_dir: Path, refresh: bool, client: CargoClient | None = None) -> None:
    """Fetch missing raw files (all of them with ``refresh``) and write the manifest.

    A file is reused only when it exists and the old manifest lists it, so a second run
    makes no request. The manifest is rewritten only when something was fetched.
    """
    client = client or CargoClient()
    root = data_dir / "raw" / "cargo"
    manifest_path = root / "manifest.json"
    old_files: dict[str, dict[str, Any]] = {}
    if manifest_path.exists():
        old = json.loads(manifest_path.read_text(encoding="utf-8"))
        old_files = {entry["path"]: entry for entry in old["files"]}

    fields_cache: dict[str, list[str]] = {}
    entries: list[dict[str, Any]] = []
    fetched = 0
    for job in jobs():
        target = root / job.path
        previous = old_files.get(job.path)
        if not refresh and previous is not None and target.exists():
            entries.append(previous)
            continue
        if job.table not in fields_cache:
            fields_cache[job.table] = [*client.fields(job.table), *config.SYSTEM_FIELDS]
        fields = fields_cache[job.table]
        if job.ids_from:
            rows = _export_players(client, job, fields, root)
        else:
            rows = client.export(job.table, fields, job.where)
        content = _dump(rows)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(content)
        fetched += 1
        entries.append(
            {
                "path": job.path,
                "table": job.table,
                "sport": job.sport,
                "season": job.season,
                "fields": fields,
                "query": _query_text(job, fields),
                "rows": len(rows),
                "sha256": hashlib.sha256(content).hexdigest(),
            }
        )

    if fetched or not manifest_path.exists():
        manifest_path.parent.mkdir(parents=True, exist_ok=True)
        manifest_path.write_bytes(
            _dump(
                {
                    "manifest_version": MANIFEST_VERSION,
                    "exporter": config.USER_AGENT,
                    "exported_at": datetime.now(UTC).isoformat(timespec="seconds"),
                    "files": entries,
                }
            )
        )
