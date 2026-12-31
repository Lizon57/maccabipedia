"""Config -> raw Cargo files (as Cargo returned them) + ``manifest.json``.

Every season the wiki's games and titles tables list, each file counted against the wiki
(docs: T12, T32), and the ``api.php`` sources of ``sources.py``. A later run asks the wiki which
pages changed: a season's file is fetched again when it holds one of them (or its count differs),
every other file is asked for on every run.
"""

import hashlib
import json
import os
from collections.abc import Mapping
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from functools import partial
from pathlib import Path
from typing import Any

from maccabipedia.cargo import config, guards, sources
from maccabipedia.cargo.client import CargoClient, CargoError, wiki_timestamp
from maccabipedia.cargo.sources import Job
from maccabipedia.domain.season_slug import is_season_label, season_slug

MANIFEST_VERSION = 1
# Beside the manifest, not in it: a quiet export must leave the manifest's bytes (its hash is in
# `static/`) as they are.
LAST_EXPORT = "last_export.json"  # {"changes_from": ...}
# Cargo writes its rows in a queue after an edit, so the next run asks from a little earlier.
CARGO_DELAY = timedelta(hours=1)
NO_CHANGES_FROM = timedelta(days=1)  # before `exported_at`, for a manifest without `changes_from`


@dataclass
class SportSeasons:
    """What the wiki holds for one sport: season label -> row count, per table."""

    games: dict[str, int] = field(default_factory=dict)
    titles: dict[str, int] = field(default_factory=dict)


def discover(client: CargoClient) -> dict[str, SportSeasons]:
    """Ask each games and titles table for its seasons and counts; refuse odd labels."""
    found: dict[str, SportSeasons] = {}
    for sport in config.SPORTS:
        found[sport.sport] = SportSeasons(
            client.season_counts(sport.games_table),
            client.season_counts(sport.achievements_table),
        )
        labels = {*found[sport.sport].games, *found[sport.sport].titles}
        bad = sorted(label for label in labels if not is_season_label(label))
        if bad:
            raise CargoError(f"{sport.sport}: season labels of an unknown shape: {bad}")
    return found


def jobs(plan: Mapping[str, SportSeasons]) -> list[Job]:
    """The files to fetch: every season the plan lists.

    A season gets a games and a players file only when it has games, and a titles file only
    when it has titles. After each sport's Cargo files come its own sources, then, after every
    sport, the shared ones (``sources.SOURCES`` in manifest order).
    """
    result: list[Job] = []
    for sport in config.SPORTS:
        games = dict(sorted(plan[sport.sport].games.items()))
        titles = dict(sorted(plan[sport.sport].titles.items()))
        for season, rows in games.items():
            path = f"{sport.games_dir}/{season_slug(season)}.json"
            where = f"Season='{season}'"
            result.append(Job(sport.games_table, sport.sport, season, path, where, None, rows))
        for season, rows in titles.items():
            path = f"{sport.achievements_dir}/{season_slug(season)}.json"
            where = f"Season='{season}'"
            result.append(
                Job(sport.achievements_table, sport.sport, season, path, where, None, rows)
            )
        for season in games:
            games_path = f"{sport.games_dir}/{season_slug(season)}.json"
            path = f"{sport.players_dir}/{season_slug(season)}.json"
            result.append(
                Job(sport.players_table, sport.sport, season, path, None, ids_from=games_path)
            )
        for table, path in zip(sport.lookup_tables, sport.lookup_files, strict=True):
            result.append(Job(table, sport.sport, None, path, None))
        result.append(Job(sport.profiles_table, sport.sport, None, sport.profiles_file, None))
        if sport.staff_table:
            result.append(Job(sport.staff_table, sport.sport, None, sport.staff_file, None))
        for source in sources.SOURCES:
            if not source.shared:
                result.extend(source.jobs(sport, list(games)))
    result.extend(sources.shared_jobs())
    return result


def _dump(value: object) -> bytes:
    return (json.dumps(value, ensure_ascii=False, indent=1) + "\n").encode("utf-8")


def _write_atomic(path: Path, content: bytes) -> None:
    """Write beside the target, then rename: a killed run never leaves half a file."""
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(path.name + ".tmp")
    temporary.write_bytes(content)
    os.replace(temporary, path)


def _query_text(job: Job, fields: list[str]) -> str:
    if job.source is not None:
        return job.source.query(job)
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
    """The player rows of every game in the job's games file, in chunks, in `_pageID` order; each
    chunk is compared with the wiki's count."""
    games = json.loads((root / str(job.ids_from)).read_text(encoding="utf-8"))
    page_ids = sorted({int(game["_pageID"]) for game in games})
    rows: list[dict[str, Any]] = []
    for start in range(0, len(page_ids), config.PLAYERS_CHUNK):
        chunk = page_ids[start : start + config.PLAYERS_CHUNK]
        where = f"_pageID IN ({','.join(str(page_id) for page_id in chunk)})"
        rows.extend(
            sources.verified(
                f"{job.path} (pages {chunk[0]}-{chunk[-1]})",
                partial(client.export, job.table, fields, where),
                partial(client.count, job.table, where),
                None,
            )
        )
    return rows


def _fetch(client: CargoClient, job: Job, fields: list[str], root: Path) -> list[dict[str, Any]]:
    if job.source is not None:
        return job.source.fetch(client, job)
    if job.ids_from:
        return _export_players(client, job, fields, root)
    return sources.verified(
        job.path,
        lambda: client.export(job.table, fields, job.where),
        lambda: client.count(job.table, job.where),
        job.expected_rows,
    )


def _is_reusable(root: Path, job: Job, entry: dict[str, Any] | None) -> bool:
    """A listed file that is on disk, still has the listed hash and is not out of date.

    Out of date: its row count differs from the count discovery just found (the wiki gained
    or lost a row since). A players file whose games file was fetched is not listed any
    more (``run`` drops its entry then), so it is never reused.
    """
    target = root / job.path
    if entry is None or not target.exists():
        return False
    if job.expected_rows is not None and entry["rows"] != job.expected_rows:
        return False
    return bool(hashlib.sha256(target.read_bytes()).hexdigest() == entry["sha256"])


def _fields_of(client: CargoClient, job: Job) -> list[str]:
    if job.source is not None:
        return list(job.source.fields)
    return [*client.fields(job.table), *config.SYSTEM_FIELDS]


def _entry(job: Job, fields: list[str], rows: int, content: bytes) -> dict[str, Any]:
    return {
        "path": job.path,
        "table": job.table,
        "sport": job.sport,
        "season": job.season,
        "fields": fields,
        "query": _query_text(job, fields),
        "rows": rows,
        "sha256": hashlib.sha256(content).hexdigest(),
    }


def _is_exact(job: Job) -> bool:
    """A file that may lose nothing: games and titles (counted by discovery) and a source marked
    ``exact`` (season tables). The others, items included, may lose 10% (a deleted scan is
    routine)."""
    return job.expected_rows is not None or (job.source is not None and job.source.exact)


def _fetch_file(
    client: CargoClient,
    job: Job,
    fields: list[str],
    root: Path,
    known: dict[str, dict[str, Any]],
    accept_fall: bool,
) -> bool:
    """Fetch a file, guard it, list it in ``known`` and write it only when its bytes changed.
    Returns whether it wrote."""
    rows = _fetch(client, job, fields, root)
    guards.guard_file(  # before it is written
        root, job, known.get(job.path), len(rows), accept_fall, exact=_is_exact(job)
    )
    content = _dump(rows)
    known[job.path] = _entry(job, fields, len(rows), content)
    target = root / job.path
    if target.exists() and target.read_bytes() == content:
        return False
    _write_atomic(target, content)
    return True


def _holds(path: Path, page_ids: set[int]) -> bool:
    """Whether a raw file has a row of one of these pages (a file that cannot be read is fetched
    anyway, by its hash)."""
    try:
        rows = json.loads(path.read_text(encoding="utf-8"))
    except OSError, ValueError:
        return False
    return any(int(row["_pageID"]) in page_ids for row in rows)


def _changed_pages(client: CargoClient, since: str) -> set[int]:
    """The pages changed since then; refuses a time the wiki's list no longer reaches."""
    moment = datetime.fromisoformat(since)
    oldest = client.oldest_change()
    if moment < oldest:
        raise CargoError(
            f"the last export asks for changes since {since}, but the wiki lists them only since "
            f"{wiki_timestamp(oldest)}: export with --refresh"
        )
    return client.changed_pages(moment)


def run_only(
    data_dir: Path, only: str, client: CargoClient | None = None, accept_fall: bool = False
) -> None:
    """``mp-data export --only <source>`` (``sources.only_names()``): fetch just that source's
    files (no discovery) and put their entries in the manifest, after the others, in the order a
    full run writes them. Every other entry, and the manifest's `exported_at`, stay as they are.
    Needs a manifest (a full export first). A file may not have fewer rows than the last one
    unless ``accept_fall``; it is written, and the manifest saved, only when its bytes changed:
    a later file that fails leaves the earlier ones listed with their right hash."""
    client = client or CargoClient()
    root = data_dir / "raw" / "cargo"
    manifest_path = root / "manifest.json"
    if not manifest_path.exists():
        raise CargoError(f"{manifest_path}: missing; run a full export first")
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    if only not in sources.only_names():
        raise CargoError(f"--only {only!r}: not one of {', '.join(sources.only_names())}")
    chosen = [
        job for source in sources.SOURCES if source.only == only for job in source.jobs(None, ())
    ]
    known = {entry["path"]: entry for entry in manifest["files"]}
    tail = sources.shared_jobs()  # the order a full run lists them
    tail_paths = {job.path for job in tail}
    for job in chosen:
        before = known.get(job.path)
        written = _fetch_file(client, job, _fields_of(client, job), root, known, accept_fall)
        if written or known[job.path] != before:
            manifest["files"] = [e for e in manifest["files"] if e["path"] not in tail_paths] + [
                known[tail_job.path] for tail_job in tail if tail_job.path in known
            ]
            _write_atomic(manifest_path, _dump(manifest))
            print(f"{job.path}: {known[job.path]['rows']} rows", flush=True)
        else:
            print(f"{job.path}: unchanged", flush=True)
    print(f"{client.request_count} requests", flush=True)


def run(
    data_dir: Path, refresh: bool, client: CargoClient | None = None, accept_fall: bool = False
) -> None:
    """Fetch what is missing or changed (everything with ``refresh``); keep the manifest.

    A season's file (games, titles, players) is reused when the old manifest lists it, the hash
    and the wiki's row count still match and none of its pages changed since ``changes_from``.
    Every other file is asked for on every run: an edit shows in no row count. A file is written
    only when its bytes changed. The manifest is saved after each file that changes it, so a
    killed run resumes; it keeps the old entries of files not reached yet. It is written, and its
    ``exported_at`` moved, only when a file changed, was added or dropped. Only a completed run
    moves ``changes_from`` (``last_export.json``), to the wiki's clock at its start.

    It may write into the repo's ``data/``.

    Two guards against a short answer from the wiki (T72), both off with ``accept_fall``: the
    seasons discovery lists against the old manifest's, before any file or the manifest changes
    (games and titles: any loss); then each file against the one it replaces, before it is written.
    """
    client = client or CargoClient()
    root = data_dir / "raw" / "cargo"
    manifest_path = root / "manifest.json"
    last_path = root / LAST_EXPORT
    old_files: dict[str, dict[str, Any]] = {}
    since: str | None = None  # none for a first export: there is nothing to compare with
    exported_at = datetime.now(UTC).isoformat(timespec="seconds")
    if manifest_path.exists():
        old = json.loads(manifest_path.read_text(encoding="utf-8"))
        old_files = {entry["path"]: entry for entry in old["files"]}
        # A killed run keeps the old `exported_at`: without `last_export.json` it says what to ask.
        exported_at = old["exported_at"]
        if last_path.exists():
            since = json.loads(last_path.read_text(encoding="utf-8"))["changes_from"]
        else:
            since = wiki_timestamp(datetime.fromisoformat(exported_at) - NO_CHANGES_FROM)

    started = wiki_timestamp(client.wiki_time() - CARGO_DELAY)
    plan = discover(client)
    guards.check_plan(old_files, plan, accept_fall)
    changed = _changed_pages(client, since) if since and not refresh else set()
    all_jobs = jobs(plan)
    known: dict[str, dict[str, Any]] = dict(old_files)  # path -> entry, updated as files finish

    job_paths = {job.path for job in all_jobs}
    gone = [path for path in old_files if path not in job_paths]  # seasons the wiki lost
    players_of = {j.ids_from: j.path for j in all_jobs if j.ids_from}  # games file -> players
    touched = {
        job.path
        for job in all_jobs
        if changed and job.season is not None and not job.ids_from
        if _holds(root / job.path, changed)
    }
    touched |= {players_of[path] for path in touched if path in players_of}
    if since and not refresh:
        print(
            f"{len(changed)} pages changed since {since}: {len(touched)} season files hold them",
            flush=True,
        )

    def save(*, completed: bool = False) -> None:
        # The jobs' entries in job order: finished ones, and old ones not reached yet. The files
        # of seasons the wiki lost stay listed until the run completes: a killed run with
        # `--accept-fall` must still be stopped by the first guard when rerun without it.
        entries = [known[job.path] for job in all_jobs if job.path in known]
        if not completed:
            entries.extend(old_files[path] for path in gone)
        stamp = exported_at
        if completed and entries != list(old_files.values()):
            stamp = datetime.now(UTC).isoformat(timespec="seconds")
        content = _dump(
            {
                "manifest_version": MANIFEST_VERSION,
                "exporter": config.USER_AGENT,
                "exported_at": stamp,
                "files": entries,
            }
        )
        if not manifest_path.exists() or manifest_path.read_bytes() != content:
            _write_atomic(manifest_path, content)

    fields_cache: dict[str, list[str]] = {}
    rewritten = 0
    for number, job in enumerate(all_jobs, start=1):
        if (
            job.season is not None
            and not refresh
            and job.path not in touched
            and _is_reusable(root, job, known.get(job.path))
        ):
            continue
        if job.table not in fields_cache:
            fields_cache[job.table] = _fields_of(client, job)
        before = known.get(job.path)
        written = _fetch_file(client, job, fields_cache[job.table], root, known, accept_fall)
        if job.path in players_of:  # its players file is out of date: unlist it before saving
            known.pop(players_of[job.path], None)
        if written or known[job.path] != before:
            save()
        if written:
            rewritten += 1
            print(
                f"[{number}/{len(all_jobs)}] {job.path}: {known[job.path]['rows']} rows",
                flush=True,
            )

    # The completed run drops the lost seasons (an accepted fall), or the next run would stop on
    # the same fall again, and moves `changes_from`, fetched or not.
    save(completed=True)
    _write_atomic(last_path, _dump({"changes_from": started}))
    print(f"{rewritten} files rewritten, {client.request_count} requests", flush=True)
