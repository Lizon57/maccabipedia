"""Config -> raw Cargo files (as Cargo returned them) + ``manifest.json``.

Every season the wiki's games and titles tables list, each file counted against the wiki
(docs: T12, T32), then the season tables (T78), the collectible items (T57) and the album
categories (T51), which are asked for again on every run.
"""

import hashlib
import json
import os
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from datetime import UTC, datetime
from enum import Enum
from functools import partial
from pathlib import Path
from typing import Any

from maccabipedia.cargo import config, guards
from maccabipedia.cargo.client import CargoClient, CargoError
from maccabipedia.domain.season_slug import is_season_label, season_slug

MANIFEST_VERSION = 1
# A fetched file is compared with the wiki's COUNT(*); the wiki is edited meanwhile, so a
# different count means fetching again, this many times in all.
FETCH_ATTEMPTS = 3
# The raw season-pages file (`api.php`): one row per page that exists.
SEASON_PAGE_FIELDS = ("_pageID", "_pageName", "wikitext")
# The raw title-games file (`api.php`): the pages of a category.
CATEGORY_FIELDS = ("_pageID", "_pageName")
# The raw items file (`api.php`): a file page, its text and the file's SHA-1.
ITEM_FIELDS = ("_pageID", "_pageName", "wikitext", "sha1")
# The raw albums file (`api.php`): a category and the number of files in it (it has no `_pageID`:
# a category can list no page of its own, its title is the key).
ALBUM_FIELDS = ("_pageName", "files")


class JobKind(Enum):
    """How a file is fetched; every branch of the export reads this, never which field is set."""

    ROWS = "rows"  # a Cargo table, counted against the wiki
    PLAYERS = "players"  # a Cargo table asked by the game pages of a games file
    SEASON_PAGES = "season_pages"  # the wikitext of the season pages
    TITLE_GAMES = "title_games"  # the members of a category
    SONGS = "songs"  # the song pages of a branch
    SEASON_TABLES = "season_tables"  # the template pages of the season tables (T78)
    ITEMS = "items"  # the file pages of one kind of collectible (T57)
    ALBUMS = "albums"  # the stickers and photos categories, with their file counts (T51)


# The kinds asked for again on every run: an edited page shows in no row count.
ALWAYS_ASKED = (JobKind.SEASON_TABLES, JobKind.ITEMS, JobKind.ALBUMS)


@dataclass(frozen=True)
class Job:
    kind: JobKind
    table: str
    sport: (
        str | None
    )  # None only for the season tables, items and albums: the three sports in one file
    season: str | None  # None for lookups
    path: str  # relative to data/raw/cargo, forward slashes
    where: str | None
    ids_from: str | None = None  # players: the games file (same root) whose `_pageID`s to ask for
    expected_rows: int | None = None  # the wiki's count found by discovery
    titles: tuple[str, ...] = ()  # season pages: the page titles whose wikitext to fetch
    category: str | None = None  # title games: the category whose members to list
    songs_branch: int | None = None  # song pages: the Cargo `Songs.BranchId` to list, then fetch
    template_prefix: str | None = None  # season tables: the template titles to list, then fetch
    file_prefixes: tuple[str, ...] = ()  # items: the file names to list, then their text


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
                Job(
                    JobKind.ROWS,
                    sport.games_table,
                    sport.sport,
                    season,
                    path,
                    f"Season='{season}'",
                    None,
                    rows,
                )
            )
        for season, rows in titles.items():
            path = f"{sport.achievements_dir}/{season_slug(season)}.json"
            where = f"Season='{season}'"
            result.append(
                Job(
                    JobKind.ROWS,
                    sport.achievements_table,
                    sport.sport,
                    season,
                    path,
                    where,
                    None,
                    rows,
                )
            )
        for season in games:
            games_path = f"{sport.games_dir}/{season_slug(season)}.json"
            path = f"{sport.players_dir}/{season_slug(season)}.json"
            result.append(
                Job(
                    JobKind.PLAYERS,
                    sport.players_table,
                    sport.sport,
                    season,
                    path,
                    None,
                    games_path,
                )
            )
        for table, path in zip(sport.lookup_tables, sport.lookup_files, strict=True):
            result.append(Job(JobKind.ROWS, table, sport.sport, None, path, None))
        result.append(
            Job(JobKind.ROWS, sport.profiles_table, sport.sport, None, sport.profiles_file, None)
        )
        if sport.has_season_pages:
            page_titles = tuple(sport.season_page_title(season) for season in games)
            result.append(
                Job(
                    JobKind.SEASON_PAGES,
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
                JobKind.SONGS,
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
                JobKind.TITLE_GAMES,
                config.TITLE_GAMES_TABLE,
                sport.sport,
                None,
                sport.title_games_file,
                None,
                category=sport.title_games_category,
            )
        )
    result.append(season_tables_job())
    result.extend(item_jobs())
    result.append(albums_job())
    return result


def season_tables_job() -> Job:
    """The one file of the season tables (T78): last in the job order, for all three sports."""
    return Job(
        JobKind.SEASON_TABLES,
        config.SEASON_TABLES_TABLE,
        None,
        None,
        config.SEASON_TABLES_FILE,
        None,
        template_prefix=config.SEASON_TABLES_PREFIX,
    )


def item_jobs() -> list[Job]:
    """The four raw item files (T57), after the season tables: one per kind, the sports together."""
    return [
        Job(
            JobKind.ITEMS,
            config.ITEMS_TABLE,
            None,
            None,
            item.file,
            None,
            file_prefixes=item.prefixes,
        )
        for item in config.ITEM_KINDS
    ]


def albums_job() -> Job:
    """The one file of the album categories (T51): last in the job order, for all three sports."""
    return Job(JobKind.ALBUMS, config.ALBUMS_TABLE, None, None, config.ALBUMS_FILE, None)


def _dump(value: object) -> bytes:
    return (json.dumps(value, ensure_ascii=False, indent=1) + "\n").encode("utf-8")


def _write_atomic(path: Path, content: bytes) -> None:
    """Write beside the target, then rename: a killed run never leaves half a file."""
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(path.name + ".tmp")
    temporary.write_bytes(content)
    os.replace(temporary, path)


def _query_text(job: Job, fields: list[str]) -> str:
    if job.kind is JobKind.ALBUMS:
        return (
            f"api.php action=query list=allcategories acprop=size, {config.CATEGORIES_CHUNK} per "
            f"request; kept: titles that start with {config.STICKERS_PREFIX!r} or end with "
            f"{config.PHOTOS_SUFFIX!r}"
        )
    if job.kind is JobKind.ITEMS:
        return (
            f"api.php action=query generator=allpages gapnamespace={config.FILE_NAMESPACE} "
            f"gapprefix={' | '.join(job.file_prefixes)} gapfilterredir=nonredirects "
            f"prop=revisions|imageinfo rvprop=content iiprop=sha1, "
            f"{config.SEASON_PAGES_CHUNK} per request"
        )
    if job.kind is JobKind.SEASON_TABLES:
        return (
            f"api.php action=query list=allpages apnamespace={config.TEMPLATE_NAMESPACE} "
            f"apprefix={job.template_prefix} apfilterredir=nonredirects; then prop=revisions "
            f"rvprop=content pageids, {config.SEASON_PAGES_CHUNK} per request"
        )
    if job.kind is JobKind.SONGS:
        return (
            f"Cargo Songs BranchId={job.songs_branch}: the page IDs; api.php action=query "
            f"prop=revisions rvprop=content pageids, {config.SEASON_PAGES_CHUNK} per request"
        )
    if job.kind is JobKind.TITLE_GAMES:
        return f"api.php action=query list=categorymembers cmtitle={job.category}"
    if (
        job.kind is JobKind.SEASON_PAGES
    ):  # the list itself is long: its count and hash say which pages were asked for
        digest = hashlib.sha256("\n".join(job.titles).encode("utf-8")).hexdigest()[:12]
        return (
            f"api.php action=query prop=revisions rvprop=content; {len(job.titles)} season page "
            f"titles ({digest}), {config.SEASON_PAGES_CHUNK} per request"
        )
    text = f"tables={job.table}; fields={','.join(fields)}; order by={config.ORDER_BY}"
    if job.kind is JobKind.PLAYERS:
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


def _export_items(client: CargoClient, job: Job) -> list[dict[str, Any]]:
    """The file pages of one kind, every prefix listed in turn, sorted by `_pageID`. A page that
    two prefixes both list is an error: the prefixes would overlap."""
    rows: dict[int, dict[str, Any]] = {}
    for prefix in job.file_prefixes:
        for row in client.file_pages(prefix):
            if row["_pageID"] in rows:
                raise CargoError(f"{job.path}: page {row['_pageName']!r} is listed twice")
            rows[row["_pageID"]] = row
    return [rows[page_id] for page_id in sorted(rows)]


def _export_albums(client: CargoClient) -> list[dict[str, Any]]:
    """The album categories, both kinds in one listing. Either kind missing whole is a short
    answer (or a renamed prefix), so it stops the run."""
    rows = client.categories()
    stickers = sum(
        1
        for row in rows
        if row["_pageName"].startswith(config.CATEGORY_PREFIX + config.STICKERS_PREFIX)
    )
    photos = sum(1 for row in rows if row["_pageName"].endswith(config.PHOTOS_SUFFIX))
    for kind, number in (("stickers", stickers), ("photos", photos)):
        if not number:
            raise CargoError(
                f"{config.ALBUMS_FILE}: no {kind} category listed (is the name right?)"
            )
    return rows


def _fetch(client: CargoClient, job: Job, fields: list[str], root: Path) -> list[dict[str, Any]]:
    if job.kind is JobKind.ALBUMS:
        return _export_albums(client)
    if job.kind is JobKind.SONGS:
        return _export_songs(client, job)
    if job.kind is JobKind.TITLE_GAMES:
        return client.category_members(str(job.category))
    if job.kind is JobKind.SEASON_PAGES:
        return _export_season_pages(client, job)
    if job.kind is JobKind.PLAYERS:
        return _export_players(client, job, fields, root)
    if job.kind is JobKind.SEASON_TABLES:
        return _export_season_tables(client, job)
    if job.kind is JobKind.ITEMS:
        return _export_items(client, job)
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
    if job.kind in (JobKind.SEASON_PAGES, JobKind.TITLE_GAMES) and entry["query"] != _query_text(
        job, entry["fields"]
    ):
        return False  # other seasons, or another category, than last time
    return bool(hashlib.sha256(target.read_bytes()).hexdigest() == entry["sha256"])


def _fields_of(client: CargoClient, job: Job) -> list[str]:
    if job.kind is JobKind.ITEMS:
        return list(ITEM_FIELDS)
    if job.kind is JobKind.ALBUMS:
        return list(ALBUM_FIELDS)
    if job.kind in (JobKind.SEASON_PAGES, JobKind.SONGS, JobKind.SEASON_TABLES):
        return list(SEASON_PAGE_FIELDS)
    if job.kind is JobKind.TITLE_GAMES:
        return list(CATEGORY_FIELDS)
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
    """A file that may lose nothing: games and titles (counted by discovery) and season tables.
    The others, items included, may lose 10% (a deleted scan is routine)."""
    return job.expected_rows is not None or job.kind is JobKind.SEASON_TABLES


def _fetch_again(
    client: CargoClient,
    job: Job,
    root: Path,
    known: dict[str, dict[str, Any]],
    accept_fall: bool = False,
) -> bool:
    """Ask for a file of an ``ALWAYS_ASKED`` kind again and write it only when its hash changed
    (an edit of a page shows in no row count, so there is nothing cheaper to ask). Returns whether
    it wrote."""
    fields = _static_fields(job)
    rows = _fetch(client, job, fields, root)
    guards.guard_file(root, job, known.get(job.path), len(rows), accept_fall, exact=_is_exact(job))
    content = _dump(rows)
    entry = _entry(job, fields, len(rows), content)
    old, target = known.get(job.path), root / job.path
    if old == entry and target.exists() and target.read_bytes() == content:
        return False
    _write_atomic(target, content)
    known[job.path] = entry
    return True


def _static_fields(job: Job) -> list[str]:
    """The fields of a file that is not a Cargo table (no `cargofields` request)."""
    if job.kind is JobKind.ALBUMS:
        return list(ALBUM_FIELDS)
    return list(ITEM_FIELDS if job.kind is JobKind.ITEMS else SEASON_PAGE_FIELDS)


def only_jobs(only: str) -> list[Job]:
    """The jobs ``--only <only>`` runs."""
    if only == config.ONLY_SEASON_TABLES:
        return [season_tables_job()]
    if only == config.ONLY_ITEMS:
        return item_jobs()
    if only == config.ONLY_ALBUMS:
        return [albums_job()]
    raise CargoError(
        f"--only {only!r}: not one of {config.ONLY_SEASON_TABLES}, {config.ONLY_ITEMS}, "
        f"{config.ONLY_ALBUMS}"
    )


def run_only(
    data_dir: Path, only: str, client: CargoClient | None = None, accept_fall: bool = False
) -> None:
    """``mp-data export --only season-tables``, ``items`` or ``albums``: fetch just those files
    (about 8, 65 or 41 requests, no discovery) and put their entries in the manifest, after the
    others, in the order a full run writes them. Every other entry, and the manifest's
    `exported_at`, stay as they are. Needs a manifest (a full export first). A file may not have
    fewer rows than the last one unless ``accept_fall``; it is written only when its bytes
    changed."""
    client = client or CargoClient()
    root = data_dir / "raw" / "cargo"
    manifest_path = root / "manifest.json"
    if not manifest_path.exists():
        raise CargoError(f"{manifest_path}: missing; run a full export first")
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    chosen = only_jobs(only)
    known = {entry["path"]: entry for entry in manifest["files"]}
    wrote = False
    for job in chosen:
        if _fetch_again(client, job, root, known, accept_fall):
            wrote = True
            print(f"{job.path}: {known[job.path]['rows']} rows", flush=True)
        else:
            print(f"{job.path}: unchanged", flush=True)
    print(f"{client.request_count} requests", flush=True)
    if not wrote:
        return
    tail = [season_tables_job(), *item_jobs(), albums_job()]  # the order a full run lists them
    tail_paths = {job.path for job in tail}
    manifest["files"] = [e for e in manifest["files"] if e["path"] not in tail_paths] + [
        known[job.path] for job in tail if job.path in known
    ]
    _write_atomic(manifest_path, _dump(manifest))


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
    guards.check_plan(old_files, plan, accept_fall)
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
        if job.kind in ALWAYS_ASKED:  # asked for again, written when it changed
            if _fetch_again(client, job, root, known, accept_fall):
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
        guards.guard_file(  # before it is written
            root, job, known.get(job.path), len(rows), accept_fall, exact=_is_exact(job)
        )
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
