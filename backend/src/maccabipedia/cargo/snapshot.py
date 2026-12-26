"""Config -> raw Cargo files (as Cargo returned them) + ``manifest.json``.

Every season the wiki's games and titles tables list, each file counted against the wiki
(docs: T12, T32).
"""

import hashlib
import json
import os
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from datetime import UTC, datetime
from functools import partial
from pathlib import Path
from typing import Any

from maccabipedia.cargo import config
from maccabipedia.cargo.client import CargoClient, CargoError
from maccabipedia.domain.season_slug import is_season_label, season_slug
from maccabipedia.falls import ANY_LOSS, NINETY, compare

MANIFEST_VERSION = 1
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
    sport: str | None  # None only for the season tables: one file for the three sports
    season: str | None  # None for lookups
    path: str  # relative to data/raw/cargo, forward slashes
    where: str | None
    ids_from: str | None = None  # players: the games file (same root) whose `_pageID`s to ask for
    expected_rows: int | None = None  # the wiki's count found by discovery
    titles: tuple[str, ...] = ()  # season pages: the page titles whose wikitext to fetch
    category: str | None = None  # title games: the category whose members to list
    songs_branch: int | None = None  # song pages: the Cargo `Songs.BranchId` to list, then fetch
    template_prefix: str | None = None  # season tables: the template titles to list, then fetch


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
    when it has titles.
    """
    result: list[Job] = []
    for sport in config.SPORTS:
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
    result.append(season_tables_job())
    return result


def season_tables_job() -> Job:
    """The one file of the season tables (T78): last in the job order, for all three sports."""
    return Job(
        config.SEASON_TABLES_TABLE,
        None,
        None,
        config.SEASON_TABLES_FILE,
        None,
        template_prefix=config.SEASON_TABLES_PREFIX,
    )


def _dump(value: object) -> bytes:
    return (json.dumps(value, ensure_ascii=False, indent=1) + "\n").encode("utf-8")


def _write_atomic(path: Path, content: bytes) -> None:
    """Write beside the target, then rename: a killed run never leaves half a file."""
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(path.name + ".tmp")
    temporary.write_bytes(content)
    os.replace(temporary, path)


def _query_text(job: Job, fields: list[str]) -> str:
    if job.template_prefix is not None:
        return (
            f"api.php action=query list=allpages apnamespace={config.TEMPLATE_NAMESPACE} "
            f"apprefix={job.template_prefix} apfilterredir=nonredirects; then prop=revisions "
            f"rvprop=content pageids, {config.SEASON_PAGES_CHUNK} per request"
        )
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
            _verified(
                f"{job.path} (pages {chunk[0]}-{chunk[-1]})",
                partial(client.export, job.table, fields, where),
                partial(client.count, job.table, where),
                None,
            )
        )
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
    return _pages_by_id(client, job, page_ids, "song")


def _pages_by_id(
    client: CargoClient, job: Job, page_ids: list[int], what: str
) -> list[dict[str, Any]]:
    """The wikitext of these pages, ``SEASON_PAGES_CHUNK`` a request; every one must come back."""
    rows: list[dict[str, Any]] = []
    for start in range(0, len(page_ids), config.SEASON_PAGES_CHUNK):
        rows.extend(client.pages_by_id(page_ids[start : start + config.SEASON_PAGES_CHUNK]))
    missing = sorted(set(page_ids) - {int(row["_pageID"]) for row in rows})
    if missing:
        raise CargoError(
            f"{job.path}: {len(missing)} {what} page(s) did not come back, e.g. {missing[:3]}"
        )
    return sorted(rows, key=lambda row: row["_pageID"])


def _export_season_tables(client: CargoClient, job: Job) -> list[dict[str, Any]]:
    """The wikitext of every template page that holds a season table (T78), sorted by `_pageID`.
    The tables are not in Cargo: a page lists them under `תבנית:טבלת ...`."""
    page_ids = client.template_ids(str(job.template_prefix))
    return _pages_by_id(client, job, page_ids, "season table")


def _fetch(client: CargoClient, job: Job, fields: list[str], root: Path) -> list[dict[str, Any]]:
    if job.songs_branch is not None:
        return _export_songs(client, job)
    if job.category:
        return client.category_members(job.category)
    if job.titles:
        return _export_season_pages(client, job)
    if job.ids_from:
        return _export_players(client, job, fields, root)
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


def _fields_of(client: CargoClient, job: Job) -> list[str]:
    if job.titles or job.songs_branch is not None or job.template_prefix is not None:
        return list(SEASON_PAGE_FIELDS)
    if job.category:
        return list(CATEGORY_FIELDS)
    return [*client.fields(job.table), *config.SYSTEM_FIELDS]


def _plan_falls(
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


def _check_plan(
    old_files: Mapping[str, dict[str, Any]], plan: Mapping[str, SportSeasons], accept_fall: bool
) -> None:
    if not old_files:
        print("no earlier manifest: nothing to compare the seasons with", flush=True)
        return
    lines = _plan_falls(old_files, plan)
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


def _stored_rows(root: Path, job: Job, entry: dict[str, Any] | None) -> int | None:
    """The rows the file held before: the manifest's count, else (a players file is unlisted
    once its games were fetched again) the rows of the file on disk, else None."""
    if entry is not None:
        return int(entry["rows"])
    target = root / job.path
    if not target.exists():
        return None
    return len(json.loads(target.read_text(encoding="utf-8")))


def _guard_file(
    root: Path, job: Job, entry: dict[str, Any] | None, rows: int, accept_fall: bool
) -> None:
    """Second guard: a fetched file against the one it replaces, before it is written. Games,
    titles and season tables may lose nothing; any other file may lose 10%. A smaller loss is a
    line. Stops the run with the old file in place; what was fetched before it is saved."""
    before = _stored_rows(root, job, entry)
    if before is None:
        return
    exact = job.expected_rows is not None or job.template_prefix is not None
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


def _fetch_season_tables(
    client: CargoClient,
    job: Job,
    root: Path,
    known: dict[str, dict[str, Any]],
    accept_fall: bool = False,
) -> bool:
    """Ask for the season tables again and write them only when their hash changed (a table's
    change shows in no row count, so there is nothing cheaper to ask). Returns whether it wrote."""
    fields = list(SEASON_PAGE_FIELDS)
    rows = _export_season_tables(client, job)
    _guard_file(root, job, known.get(job.path), len(rows), accept_fall)
    content = _dump(rows)
    entry = _entry(job, fields, len(rows), content)
    old, target = known.get(job.path), root / job.path
    if old == entry and target.exists() and target.read_bytes() == content:
        return False
    _write_atomic(target, content)
    known[job.path] = entry
    return True


def run_only_season_tables(
    data_dir: Path, client: CargoClient | None = None, accept_fall: bool = False
) -> None:
    """``mp-data export --only season-tables``: fetch just the season tables' file (about 8
    requests, no discovery) and put its entry in the manifest, last. Every other entry, and the
    manifest's `exported_at`, stay as they are, so the manifest is what a full run would write.
    Needs a manifest (a full export first). The rows may not be fewer than the file's last ones
    unless ``accept_fall``."""
    client = client or CargoClient()
    root = data_dir / "raw" / "cargo"
    manifest_path = root / "manifest.json"
    if not manifest_path.exists():
        raise CargoError(f"{manifest_path}: missing; run a full export first")
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    job = season_tables_job()
    known = {entry["path"]: entry for entry in manifest["files"]}
    if not _fetch_season_tables(client, job, root, known, accept_fall):
        print(f"{job.path}: unchanged", flush=True)
        return
    manifest["files"] = [e for e in manifest["files"] if e["path"] != job.path] + [known[job.path]]
    _write_atomic(manifest_path, _dump(manifest))
    print(f"{job.path}: {known[job.path]['rows']} rows", flush=True)


def run(
    data_dir: Path, refresh: bool, client: CargoClient | None = None, accept_fall: bool = False
) -> None:
    """Fetch missing raw files (all of them with ``refresh``) and write the manifest.

    A file is reused only when it exists, the old manifest lists it and the hash still
    matches, so a second run fetches no file, it only asks the wiki which seasons it has and how
    many rows (and a killed run, restarted, fetches only what it had not finished). The manifest
    is saved after every fetched file (written, then renamed); it keeps the old entries of files
    not reached yet.

    Takes every season the wiki lists and compares each file's rows with the wiki's
    ``COUNT(*)``. It may write into the repo's ``data/``.

    Two guards against a short answer from the wiki (T72), both off with ``accept_fall``: the
    seasons discovery lists against the old manifest's, before any file or the manifest changes
    (games and titles: any loss); then each file against the one it replaces, before it is written.
    """
    client = client or CargoClient()
    root = data_dir / "raw" / "cargo"
    manifest_path = root / "manifest.json"
    old_files: dict[str, dict[str, Any]] = {}
    if manifest_path.exists():
        old = json.loads(manifest_path.read_text(encoding="utf-8"))
        old_files = {entry["path"]: entry for entry in old["files"]}

    plan = discover(client)
    _check_plan(old_files, plan, accept_fall)
    all_jobs = jobs(plan)
    known: dict[str, dict[str, Any]] = dict(old_files)  # path -> entry, updated as files finish

    job_paths = {job.path for job in all_jobs}
    gone = [path for path in old_files if path not in job_paths]  # seasons the wiki lost

    def save(*, completed: bool = False) -> None:
        # The jobs' entries in job order: finished ones, and old ones not reached yet. The files
        # of seasons the wiki lost stay listed until the run completes: a killed run with
        # `--accept-fall` must still be stopped by the first guard when rerun without it.
        entries = [known[job.path] for job in all_jobs if job.path in known]
        if not completed:
            entries.extend(old_files[path] for path in gone)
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
        if job.template_prefix is not None:  # always asked for again, written when it changed
            if _fetch_season_tables(client, job, root, known, accept_fall):
                fetched += 1
                save()
                print(
                    f"[{number}/{len(all_jobs)}] {job.path}: {known[job.path]['rows']} rows",
                    flush=True,
                )
            continue
        if not refresh and _is_reusable(root, job, known.get(job.path)):
            continue
        if job.table not in fields_cache:
            fields_cache[job.table] = _fields_of(client, job)
        fields = fields_cache[job.table]
        rows = _fetch(client, job, fields, root)
        _guard_file(root, job, known.get(job.path), len(rows), accept_fall)  # before it is written
        content = _dump(rows)
        _write_atomic(root / job.path, content)
        fetched += 1
        known[job.path] = _entry(job, fields, len(rows), content)
        if job.path in players_of:  # its players file is out of date: unlist it before saving
            known.pop(players_of[job.path], None)
        save()
        print(f"[{number}/{len(all_jobs)}] {job.path}: {len(rows)} rows", flush=True)

    # Every fetch already saved; a run that fetched nothing leaves an existing manifest alone.
    # The completed run drops the lost seasons (an accepted fall), or the next run would stop on
    # the same fall again.
    if gone or (not fetched and not manifest_path.exists()):
        save(completed=True)
