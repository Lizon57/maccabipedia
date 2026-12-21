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
        for table, path in zip(sport.lookup_tables, sport.lookup_files, strict=True):
            result.append(Job(table, sport.sport, None, path, None))
    return result


def _dump(value: object) -> bytes:
    return (json.dumps(value, ensure_ascii=False, indent=1) + "\n").encode("utf-8")


def _query_text(job: Job, fields: list[str]) -> str:
    text = f"tables={job.table}; fields={','.join(fields)}; order by={config.ORDER_BY}"
    return f"{text}; where={job.where}" if job.where else text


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
