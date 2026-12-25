"""Config -> raw Cargo files (as Cargo returned them) + ``manifest.json``.

Two scopes: ``slice`` (the seasons in ``config.py``, today's committed data) and ``all``
(every season the wiki's games and titles tables list, counted and checked; docs: T12).
"""

import hashlib
import json
import os
import re
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from datetime import UTC, datetime
from functools import partial
from pathlib import Path
from typing import Any

from maccabipedia.cargo import config
from maccabipedia.cargo.client import CargoClient, CargoError
from maccabipedia.domain.season_slug import season_slug

MANIFEST_VERSION = 1
SCOPES = ("slice", "all")
# `YYYY` or `YYYY/YY`: the only label shapes the build knows (any other stops the export).
SEASON_LABEL = re.compile(r"\d{4}(/\d{2})?")
# A fetched file is compared with the wiki's COUNT(*); the wiki is edited meanwhile, so a
# different count means fetching again, this many times in all.
FETCH_ATTEMPTS = 3
# The raw season-pages file (`api.php`): one row per page that exists.
SEASON_PAGE_FIELDS = ("_pageID", "_pageName", "wikitext")
# The raw title-games file (`api.php`): the pages of a category.
CATEGORY_FIELDS = ("_pageID", "_pageName")


@dataclass(frozen=True)
class Job:
    table: str
    sport: str
    season: str | None  # None for lookups
    path: str  # relative to data/raw/cargo, forward slashes
    where: str | None
    ids_from: str | None = None  # players: the games file (same root) whose `_pageID`s to ask for
    expected_rows: int | None = None  # the wiki's count found by discovery (scope `all`)
    titles: tuple[str, ...] = ()  # season pages: the page titles whose wikitext to fetch
    category: str | None = None  # title games: the category whose members to list
    songs_branch: int | None = None  # song pages: the Cargo `Songs.BranchId` to list, then fetch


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
        bad = sorted(label for label in labels if not SEASON_LABEL.fullmatch(label))
        if bad:
            raise CargoError(f"{sport.sport}: season labels of an unknown shape: {bad}")
    return found


def jobs(plan: Mapping[str, SportSeasons] | None = None) -> list[Job]:
    """The files to fetch: the configured slice, or (with a ``plan``) every season listed.

    With a plan a season gets a games and a players file only when it has games, and a
    titles file only when it has titles.
    """
    result: list[Job] = []
    for sport in config.SPORTS:
        if plan is None:
            games = dict.fromkeys(sport.seasons)
            titles = dict.fromkeys(sport.seasons)
        else:
            games = dict(sorted(plan[sport.sport].games.items()))
            titles = dict(sorted(plan[sport.sport].titles.items()))
        for season, rows in games.items():
            path = f"{sport.games_dir}/{season_slug(season)}.json"
            result.append(
                Job(sport.games_table, sport.sport, season, path, f"Season='{season}'", None, rows)
            )
        for season, rows in titles.items():
            path = f"{sport.achievements_dir}/{season_slug(season)}.json"
            where = f"Season='{season}'"
            result.append(
                Job(sport.achievements_table, sport.sport, season, path, where, None, rows)
            )
        for season in games:
            games_path = f"{sport.games_dir}/{season_slug(season)}.json"
            path = f"{sport.players_dir}/{season_slug(season)}.json"
            result.append(Job(sport.players_table, sport.sport, season, path, None, games_path))
        for table, path in zip(sport.lookup_tables, sport.lookup_files, strict=True):
            result.append(Job(table, sport.sport, None, path, None))
        result.append(Job(sport.profiles_table, sport.sport, None, sport.profiles_file, None))
        if sport.has_season_pages:
            page_titles = tuple(sport.season_page_title(season) for season in games)
            result.append(
                Job(
                    config.SEASON_PAGES_TABLE,
                    sport.sport,
                    None,
                    sport.season_pages_file,
                    None,
                    titles=page_titles,
                )
            )
        result.append(
            Job(
                config.SONGS_TABLE,
                sport.sport,
                None,
                sport.songs_file,
                None,
                songs_branch=sport.songs_branch,
            )
        )
        result.append(
            Job(
                config.TITLE_GAMES_TABLE,
                sport.sport,
                None,
                sport.title_games_file,
                None,
                category=sport.title_games_category,
            )
        )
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
    if job.songs_branch is not None:
        return (
            f"Cargo Songs BranchId={job.songs_branch}: the page IDs; api.php action=query "
            f"prop=revisions rvprop=content pageids, {config.SEASON_PAGES_CHUNK} per request"
        )
    if job.category:
        return f"api.php action=query list=categorymembers cmtitle={job.category}"
    if job.titles:  # the list itself is long: its count and hash say which pages were asked for
        digest = hashlib.sha256("\n".join(job.titles).encode("utf-8")).hexdigest()[:12]
        return (
            f"api.php action=query prop=revisions rvprop=content; {len(job.titles)} season page "
            f"titles ({digest}), {config.SEASON_PAGES_CHUNK} per request"
        )
    text = f"tables={job.table}; fields={','.join(fields)}; order by={config.ORDER_BY}"
    if job.ids_from:
        return (
            f"{text}; where=_pageID IN (the game pages of {job.ids_from}, "
            f"{config.PLAYERS_CHUNK} per request)"
        )
    return f"{text}; where={job.where}" if job.where else text


def _verified(
    what: str,
    fetch: Callable[[], list[dict[str, Any]]],
    count: Callable[[], int],
    known: int | None,
) -> list[dict[str, Any]]:
    """Rows from ``fetch`` whose number equals the wiki's COUNT(*); else fetch again.

    ``known`` is a count taken earlier; a mismatch drops it, so the next round asks the wiki
    again (the page may have been edited since).
    """
    expected = known
    mismatch = "no attempt made"
    for _ in range(FETCH_ATTEMPTS):
        rows = fetch()
        if expected is None:
            expected = count()
        if len(rows) == expected:
            return rows
        mismatch = f"{len(rows)} rows fetched, the wiki counts {expected}"
        expected = None
    raise CargoError(f"{what}: {mismatch} after {FETCH_ATTEMPTS} attempts")


def _export_players(
    client: CargoClient, job: Job, fields: list[str], root: Path, verify: bool = False
) -> list[dict[str, Any]]:
    """The player rows of every game in the job's games file, in chunks, in `_pageID` order."""
    games = json.loads((root / str(job.ids_from)).read_text(encoding="utf-8"))
    page_ids = sorted({int(game["_pageID"]) for game in games})
    rows: list[dict[str, Any]] = []
    for start in range(0, len(page_ids), config.PLAYERS_CHUNK):
        chunk = page_ids[start : start + config.PLAYERS_CHUNK]
        where = f"_pageID IN ({','.join(str(page_id) for page_id in chunk)})"
        if verify:
            rows.extend(
                _verified(
                    f"{job.path} (pages {chunk[0]}-{chunk[-1]})",
                    partial(client.export, job.table, fields, where),
                    partial(client.count, job.table, where),
                    None,
                )
            )
        else:
            rows.extend(client.export(job.table, fields, where))
    return rows


def _export_season_pages(client: CargoClient, job: Job) -> list[dict[str, Any]]:
    """The wikitext of every season page that exists, sorted by `_pageID`; a missing title has
    no row (a season whose page was never written)."""
    rows: list[dict[str, Any]] = []
    for start in range(0, len(job.titles), config.SEASON_PAGES_CHUNK):
        rows.extend(client.season_pages(job.titles[start : start + config.SEASON_PAGES_CHUNK]))
    found = {row["_pageName"] for row in rows}
    asked = set(job.titles)
    unknown = sorted(found - asked)
    if unknown:  # a redirect or a renamed title: the page is not the one asked for
        raise CargoError(f"{job.path}: pages that were not asked for: {unknown[:3]}")
    missing = len(asked - found)
    if missing:
        print(f"{job.path}: {missing} of {len(asked)} season pages do not exist", flush=True)
    return sorted(rows, key=lambda row: row["_pageID"])


def _export_songs(client: CargoClient, job: Job) -> list[dict[str, Any]]:
    """The wikitext of every song page of one sport, sorted by `_pageID`. The IDs come from Cargo's
    `Songs` table and their number must equal its `COUNT(*)`; every page must come back."""
    where = f"BranchId={job.songs_branch}"
    listed = _verified(
        f"{job.path} (page IDs)",
        lambda: client.export(config.SONGS_CARGO_TABLE, ["_pageID"], where),
        lambda: client.count(config.SONGS_CARGO_TABLE, where),
        None,
    )
    page_ids = sorted({int(row["_pageID"]) for row in listed})
    if len(page_ids) != len(listed):
        raise CargoError(f"{job.path}: a song page is listed twice")
    rows: list[dict[str, Any]] = []
    for start in range(0, len(page_ids), config.SEASON_PAGES_CHUNK):
        rows.extend(client.pages_by_id(page_ids[start : start + config.SEASON_PAGES_CHUNK]))
    missing = sorted(set(page_ids) - {int(row["_pageID"]) for row in rows})
    if missing:
        raise CargoError(
            f"{job.path}: {len(missing)} song page(s) did not come back, e.g. {missing[:3]}"
        )
    return sorted(rows, key=lambda row: row["_pageID"])


def _fetch(
    client: CargoClient, job: Job, fields: list[str], root: Path, verify: bool
) -> list[dict[str, Any]]:
    if job.songs_branch is not None:
        return _export_songs(client, job)
    if job.category:
        return client.category_members(job.category)
    if job.titles:
        return _export_season_pages(client, job)
    if job.ids_from:
        return _export_players(client, job, fields, root, verify)
    if not verify:
        return client.export(job.table, fields, job.where)
    return _verified(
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
    if (job.titles or job.category) and entry["query"] != _query_text(job, entry["fields"]):
        return False  # other seasons, or another category, than last time
    return bool(hashlib.sha256(target.read_bytes()).hexdigest() == entry["sha256"])


def run(
    data_dir: Path,
    refresh: bool,
    client: CargoClient | None = None,
    seasons: str = "slice",
) -> None:
    """Fetch missing raw files (all of them with ``refresh``) and write the manifest.

    A file is reused only when it exists, the old manifest lists it and the hash still
    matches, so a second run makes no request (and a killed ``seasons="all"`` run, restarted,
    fetches only what it had not finished). The manifest is saved after every fetched file
    (written, then renamed); it keeps the old entries of files not reached yet.

    ``seasons="all"`` takes every season the wiki lists and compares each file's rows with
    the wiki's ``COUNT(*)``; the caller keeps it away from the repo's ``data/``.
    """
    if seasons not in SCOPES:
        raise ValueError(f"seasons must be one of {SCOPES}, got {seasons!r}")
    verify = seasons == "all"
    client = client or CargoClient()
    root = data_dir / "raw" / "cargo"
    manifest_path = root / "manifest.json"
    old_files: dict[str, dict[str, Any]] = {}
    if manifest_path.exists():
        old = json.loads(manifest_path.read_text(encoding="utf-8"))
        old_files = {entry["path"]: entry for entry in old["files"]}

    all_jobs = jobs(discover(client) if verify else None)
    outside = sorted(old_files.keys() - {job.path for job in all_jobs})
    if not verify and outside:
        raise CargoError(
            f"{manifest_path} lists {len(outside)} file(s) outside the slice, e.g. {outside[0]}: "
            "this looks like a full export, and a slice export would drop them from the "
            "manifest; run it with --seasons all, or in another folder. (If a season was "
            "removed from config.py instead: remove its entries from the manifest, and its files)"
        )
    known: dict[str, dict[str, Any]] = dict(old_files)  # path -> entry, updated as files finish

    def save() -> None:
        # The jobs' entries in job order: finished ones, and old ones not reached yet.
        entries = [known[job.path] for job in all_jobs if job.path in known]
        _write_atomic(
            manifest_path,
            _dump(
                {
                    "manifest_version": MANIFEST_VERSION,
                    "exporter": config.USER_AGENT,
                    "exported_at": datetime.now(UTC).isoformat(timespec="seconds"),
                    "files": entries,
                }
            ),
        )

    fields_cache: dict[str, list[str]] = {}
    players_of = {j.ids_from: j.path for j in all_jobs if j.ids_from}  # games file -> players
    fetched = 0
    for number, job in enumerate(all_jobs, start=1):
        if not refresh and _is_reusable(root, job, known.get(job.path)):
            continue
        if job.table not in fields_cache:
            fields_cache[job.table] = (
                list(SEASON_PAGE_FIELDS)
                if job.titles or job.songs_branch is not None
                else list(CATEGORY_FIELDS)
                if job.category
                else [*client.fields(job.table), *config.SYSTEM_FIELDS]
            )
        fields = fields_cache[job.table]
        rows = _fetch(client, job, fields, root, verify)
        content = _dump(rows)
        _write_atomic(root / job.path, content)
        fetched += 1
        known[job.path] = {
            "path": job.path,
            "table": job.table,
            "sport": job.sport,
            "season": job.season,
            "fields": fields,
            "query": _query_text(job, fields),
            "rows": len(rows),
            "sha256": hashlib.sha256(content).hexdigest(),
        }
        if job.path in players_of:  # its players file is out of date: unlist it before saving
            known.pop(players_of[job.path], None)
        save()
        if verify:
            print(f"[{number}/{len(all_jobs)}] {job.path}: {len(rows)} rows", flush=True)

    # Every fetch already saved; a run that fetched nothing leaves an existing manifest alone.
    if not fetched and not manifest_path.exists():
        save()
