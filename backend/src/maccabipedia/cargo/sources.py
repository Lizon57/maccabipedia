"""The raw files that come from ``api.php`` and not from a plain Cargo table: one ``Source`` each.

A source says what it is called, which files it gives, how to fetch them and what the manifest
says about them. The export (``snapshot.py``) and the build (``dataset/build.py``) read the one
list, ``SOURCES``, in manifest order: the per-sport sources sit between each sport's Cargo files,
the shared ones (the sports together) come last. A new source is
one entry here, its parser in ``dataset/tables/`` and one block in ``build()``
(docs/data-sources.md).
"""

import hashlib
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from typing import Any

from maccabipedia.cargo import config
from maccabipedia.cargo.client import CargoClient, CargoError
from maccabipedia.text.wikitext import name_list

# A fetched file is compared with the wiki's COUNT(*); the wiki is edited meanwhile, so a
# different count means fetching again, this many times in all.
FETCH_ATTEMPTS = 3
# The raw season-pages, song and season-table files: a page, its title and its wikitext.
SEASON_PAGE_FIELDS = ("_pageID", "_pageName", "wikitext")
# The raw title-games file: the pages of a category.
CATEGORY_FIELDS = ("_pageID", "_pageName")
# The raw items file: a file page, its text and the file's SHA-1.
ITEM_FIELDS = ("_pageID", "_pageName", "wikitext", "sha1")
# The raw albums file: a category and the number of files in it (it has no `_pageID`: a category
# can list no page of its own, its title is the key).
ALBUM_FIELDS = ("_pageName", "files")

Rows = list[dict[str, Any]]


@dataclass(frozen=True)
class Job:
    """One raw file to fetch. ``source`` is None for a Cargo table (a players file has
    ``ids_from``); ``asks`` is what a source is asked for: page titles (season pages), a
    category, a branch, a template prefix or file-name prefixes."""

    table: str
    sport: str | None  # None only for the shared sources: the three sports in one file
    season: str | None  # None for lookups
    path: str  # relative to data/raw/cargo, forward slashes
    where: str | None
    ids_from: str | None = None  # players: the games file (same root) whose `_pageID`s to ask for
    expected_rows: int | None = None  # the wiki's count found by discovery
    source: Source | None = None
    asks: tuple[str, ...] = ()


@dataclass(frozen=True)
class FileSpec:
    """What differs from file to file of a source: the rest of the ``Job`` comes from the source."""

    path: str
    asks: tuple[str, ...] = ()


@dataclass(frozen=True)
class Source:
    table: str  # the raw manifest's `table`
    fields: tuple[str, ...]
    files: Callable[[config.SportConfig | None, Sequence[str]], list[FileSpec]]  # (sport, seasons)
    fetch: Callable[[CargoClient, Job], Rows]
    query: Callable[[Job], str]  # the manifest's `query`
    shared: bool = False  # the sports together
    only: str | None = None  # `mp-data export --only <this>` fetches just this source (shared)
    only_help: str = ""
    exact: bool = False  # a file that may lose no row; any other may lose 10%

    def jobs(self, sport: config.SportConfig | None, seasons: Sequence[str]) -> list[Job]:
        """The files of this source for one sport (None for a shared source). Table, sport and
        source come from here, so a job cannot disagree with its source."""
        job_sport = None if self.shared or sport is None else sport.sport
        return [
            Job(self.table, job_sport, None, spec.path, None, source=self, asks=spec.asks)
            for spec in self.files(sport, seasons)
        ]

    def __post_init__(self) -> None:
        if self.only and not self.shared:
            raise ValueError(f"{self.table}: --only needs a shared source")


def verified(
    what: str,
    fetch: Callable[[], Rows],
    count: Callable[[], int],
    known: int | None,
) -> Rows:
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


def _pages_by_id(client: CargoClient, job: Job, page_ids: list[int], what: str) -> Rows:
    """The wikitext of these pages, ``SEASON_PAGES_CHUNK`` a request; every one must come back."""
    rows: Rows = []
    for start in range(0, len(page_ids), config.SEASON_PAGES_CHUNK):
        rows.extend(client.pages_by_id(page_ids[start : start + config.SEASON_PAGES_CHUNK]))
    missing = sorted(set(page_ids) - {int(row["_pageID"]) for row in rows})
    if missing:
        raise CargoError(
            f"{job.path}: {len(missing)} {what} page(s) did not come back, e.g. {missing[:3]}"
        )
    return sorted(rows, key=lambda row: row["_pageID"])


# --- season pages ---------------------------------------------------------------------------


def _season_pages_files(sport: config.SportConfig | None, seasons: Sequence[str]) -> list[FileSpec]:
    if sport is None or not sport.has_season_pages:  # football: prose only, not fetched
        return []
    titles = tuple(sport.season_page_title(season) for season in seasons)
    return [FileSpec(sport.season_pages_file, titles)]


def _season_pages_fetch(client: CargoClient, job: Job) -> Rows:
    """The wikitext of every season page that exists, sorted by `_pageID`; a missing title has
    no row (a season whose page was never written)."""
    rows: Rows = []
    for start in range(0, len(job.asks), config.SEASON_PAGES_CHUNK):
        rows.extend(client.season_pages(job.asks[start : start + config.SEASON_PAGES_CHUNK]))
    found = {row["_pageName"] for row in rows}
    asked = set(job.asks)
    unknown = sorted(found - asked)
    if unknown:  # a redirect or a renamed title: the page is not the one asked for
        raise CargoError(f"{job.path}: pages that were not asked for: {unknown[:3]}")
    missing = len(asked - found)
    if missing:
        print(f"{job.path}: {missing} of {len(asked)} season pages do not exist", flush=True)
    return sorted(rows, key=lambda row: row["_pageID"])


def _season_pages_query(job: Job) -> str:
    # the list itself is long: its count and hash say which pages were asked for
    digest = hashlib.sha256("\n".join(job.asks).encode("utf-8")).hexdigest()[:12]
    return (
        f"api.php action=query prop=revisions rvprop=content; {len(job.asks)} season page "
        f"titles ({digest}), {config.SEASON_PAGES_CHUNK} per request"
    )


# --- songs ----------------------------------------------------------------------------------


def _songs_files(sport: config.SportConfig | None, seasons: Sequence[str]) -> list[FileSpec]:
    return [FileSpec(sport.songs_file, (str(sport.songs_branch),))] if sport else []


def _songs_fetch(client: CargoClient, job: Job) -> Rows:
    """The wikitext of every song page of one sport, sorted by `_pageID`. The IDs come from Cargo's
    `Songs` table and their number must equal its `COUNT(*)`; every page must come back."""
    where = f"BranchId={job.asks[0]}"
    listed = verified(
        f"{job.path} (page IDs)",
        lambda: client.export(config.SONGS_CARGO_TABLE, ["_pageID"], where),
        lambda: client.count(config.SONGS_CARGO_TABLE, where),
        None,
    )
    page_ids = sorted({int(row["_pageID"]) for row in listed})
    if len(page_ids) != len(listed):
        raise CargoError(f"{job.path}: a song page is listed twice")
    return _pages_by_id(client, job, page_ids, "song")


def _songs_query(job: Job) -> str:
    return (
        f"Cargo Songs BranchId={job.asks[0]}: the page IDs; api.php action=query "
        f"prop=revisions rvprop=content pageids, {config.SEASON_PAGES_CHUNK} per request"
    )


# --- title games ----------------------------------------------------------------------------


def _title_games_files(sport: config.SportConfig | None, seasons: Sequence[str]) -> list[FileSpec]:
    return [FileSpec(sport.title_games_file, (sport.title_games_category,))] if sport else []


def _title_games_fetch(client: CargoClient, job: Job) -> Rows:
    return client.category_members(job.asks[0])


def _title_games_query(job: Job) -> str:
    return f"api.php action=query list=categorymembers cmtitle={job.asks[0]}"


# --- season tables --------------------------------------------------------------------------


def _season_tables_files(
    sport: config.SportConfig | None, seasons: Sequence[str]
) -> list[FileSpec]:
    return [FileSpec(config.SEASON_TABLES_FILE, (config.SEASON_TABLES_PREFIX,))]


def _season_tables_fetch(client: CargoClient, job: Job) -> Rows:
    """The wikitext of every template page that holds a season table (T78), sorted by `_pageID`.
    The tables are not in Cargo: a page lists them under `תבנית:טבלת ...`."""
    return _pages_by_id(client, job, client.template_ids(job.asks[0]), "season table")


def _season_tables_query(job: Job) -> str:
    return (
        f"api.php action=query list=allpages apnamespace={config.TEMPLATE_NAMESPACE} "
        f"apprefix={job.asks[0]} apfilterredir=nonredirects; then prop=revisions "
        f"rvprop=content pageids, {config.SEASON_PAGES_CHUNK} per request"
    )


# --- collectible items ----------------------------------------------------------------------


def _items_files(sport: config.SportConfig | None, seasons: Sequence[str]) -> list[FileSpec]:
    """The four raw item files (T57): one per kind, the sports together."""
    return [FileSpec(item.file, item.prefixes) for item in config.ITEM_KINDS]


def _items_fetch(client: CargoClient, job: Job) -> Rows:
    """The file pages of one kind, every prefix listed in turn, sorted by `_pageID`. A page that
    two prefixes both list is an error: the prefixes would overlap."""
    rows: dict[int, dict[str, Any]] = {}
    for prefix in job.asks:
        for row in client.file_pages(prefix):
            if row["_pageID"] in rows:
                raise CargoError(f"{job.path}: page {row['_pageName']!r} is listed twice")
            rows[row["_pageID"]] = row
    return [rows[page_id] for page_id in sorted(rows)]


def _items_query(job: Job) -> str:
    return (
        f"api.php action=query generator=allpages gapnamespace={config.FILE_NAMESPACE} "
        f"gapprefix={' | '.join(job.asks)} gapfilterredir=nonredirects "
        f"prop=revisions|imageinfo rvprop=content iiprop=sha1, "
        f"{config.SEASON_PAGES_CHUNK} per request"
    )


# --- album categories -----------------------------------------------------------------------


def _albums_files(sport: config.SportConfig | None, seasons: Sequence[str]) -> list[FileSpec]:
    return [FileSpec(config.ALBUMS_FILE)]


def _albums_fetch(client: CargoClient, job: Job) -> Rows:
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


def _albums_query(job: Job) -> str:
    return (
        f"api.php action=query list=allcategories acprop=size, {config.CATEGORIES_CHUNK} per "
        f"request; kept: titles that start with {config.STICKERS_PREFIX!r} or end with "
        f"{config.PHOTOS_SUFFIX!r}"
    )


# --- current squads -------------------------------------------------------------------------


def _squads_files(sport: config.SportConfig | None, seasons: Sequence[str]) -> list[FileSpec]:
    titles = tuple(sport_config.squad_template for sport_config in config.SPORTS)
    return [FileSpec(config.CURRENT_SQUADS_FILE, titles)]


def _squads_fetch(client: CargoClient, job: Job) -> Rows:
    """The wikitext of the three squad templates (T44), sorted by `_pageID`. A missing page, or
    one that is no list of names, or an empty list stops the export: the squad is mandatory."""
    rows = client.season_pages(job.asks)
    missing = sorted(set(job.asks) - {row["_pageName"] for row in rows})
    if missing or len(rows) != len(job.asks):
        raise CargoError(f"{job.path}: squad pages that did not come back: {missing}")
    for row in rows:
        try:
            names = name_list(row["wikitext"])
        except ValueError as error:
            raise CargoError(f"{job.path}: {row['_pageName']}: {error}") from None
        if not names:
            raise CargoError(f"{job.path}: {row['_pageName']} lists nobody")
    return rows


def _squads_query(job: Job) -> str:
    return f"api.php action=query prop=revisions rvprop=content titles={' | '.join(job.asks)}"


# --- venue pages ----------------------------------------------------------------------------


def _venues_files(sport: config.SportConfig | None, seasons: Sequence[str]) -> list[FileSpec]:
    categories = tuple(sport_config.venues_category for sport_config in config.SPORTS)
    return [FileSpec(config.VENUE_PAGES_FILE, categories)]


def _venues_fetch(client: CargoClient, job: Job) -> Rows:
    """The wikitext of every page of the three venue categories (T146), sorted by `_pageID`."""
    listed = {
        int(member["_pageID"])
        for category in job.asks
        for member in client.category_members(category)
    }
    return _pages_by_id(client, job, sorted(listed), "venue")


def _venues_query(job: Job) -> str:
    return (
        f"api.php action=query list=categorymembers cmtitle={' | '.join(job.asks)}; then "
        f"prop=revisions rvprop=content pageids, {config.SEASON_PAGES_CHUNK} per request"
    )


# --- library --------------------------------------------------------------------------------


def _library_files(sport: config.SportConfig | None, seasons: Sequence[str]) -> list[FileSpec]:
    return [FileSpec(config.LIBRARY_FILE)]


def _library_fetch(client: CargoClient, job: Job) -> Rows:
    """The wikitext of every item of the library (T194), sorted by `_pageID`. The IDs come from
    Cargo's table and their number must equal its `COUNT(*)`; every page must come back."""
    listed = verified(
        f"{job.path} (page IDs)",
        lambda: client.export(config.LIBRARY_CARGO_TABLE, ["_pageID"]),
        lambda: client.count(config.LIBRARY_CARGO_TABLE),
        None,
    )
    page_ids = sorted({int(row["_pageID"]) for row in listed})
    if len(page_ids) != len(listed):
        raise CargoError(f"{job.path}: a library page is listed twice")
    return _pages_by_id(client, job, page_ids, "library")


def _library_query(job: Job) -> str:
    return (
        f"Cargo {config.LIBRARY_CARGO_TABLE}: the page IDs; api.php action=query "
        f"prop=revisions rvprop=content pageids, {config.SEASON_PAGES_CHUNK} per request"
    )


SEASON_PAGES = Source(
    config.SEASON_PAGES_TABLE,
    SEASON_PAGE_FIELDS,
    _season_pages_files,
    _season_pages_fetch,
    _season_pages_query,
)
SONGS = Source(config.SONGS_TABLE, SEASON_PAGE_FIELDS, _songs_files, _songs_fetch, _songs_query)
TITLE_GAMES = Source(
    config.TITLE_GAMES_TABLE,
    CATEGORY_FIELDS,
    _title_games_files,
    _title_games_fetch,
    _title_games_query,
)
SEASON_TABLES = Source(
    config.SEASON_TABLES_TABLE,
    SEASON_PAGE_FIELDS,
    _season_tables_files,
    _season_tables_fetch,
    _season_tables_query,
    shared=True,
    only="season-tables",
    only_help="the season tables' file (about 8 requests)",
    exact=True,
)
ITEMS = Source(
    config.ITEMS_TABLE,
    ITEM_FIELDS,
    _items_files,
    _items_fetch,
    _items_query,
    shared=True,
    only="items",
    only_help="the four collectible item files (about 65)",
)
ALBUMS = Source(
    config.ALBUMS_TABLE,
    ALBUM_FIELDS,
    _albums_files,
    _albums_fetch,
    _albums_query,
    shared=True,
    only="albums",
    only_help="the album categories' file (about 41)",
)
CURRENT_SQUADS = Source(
    config.CURRENT_SQUADS_TABLE,
    SEASON_PAGE_FIELDS,
    _squads_files,
    _squads_fetch,
    _squads_query,
    shared=True,
    only="squads",
    only_help="the current squads' file (1 request)",
    exact=True,
)

VENUE_PAGES = Source(
    config.VENUE_PAGES_TABLE,
    SEASON_PAGE_FIELDS,
    _venues_files,
    _venues_fetch,
    _venues_query,
    shared=True,
    only="venues",
    only_help="the venue pages' file (about 11)",
)

LIBRARY = Source(
    config.LIBRARY_TABLE,
    SEASON_PAGE_FIELDS,
    _library_files,
    _library_fetch,
    _library_query,
    shared=True,
    only="library",
    only_help="the library's file (3 requests)",
    exact=True,
)

# In manifest order: each sport's files sit between its Cargo files in the order season pages,
# songs, title games; the shared ones come last. Read this tuple at call time (a test adds to it).
SOURCES: tuple[Source, ...] = (
    SEASON_PAGES,
    SONGS,
    TITLE_GAMES,
    SEASON_TABLES,
    ITEMS,
    ALBUMS,
    CURRENT_SQUADS,
    VENUE_PAGES,
    LIBRARY,
)


def tables() -> set[str]:
    """The raw manifest's `table` of every source."""
    return {source.table for source in SOURCES}


def shared_tables() -> set[str]:
    return {source.table for source in SOURCES if source.shared}


def shared_jobs() -> list[Job]:
    """The files of the shared sources, in the order a full run lists them (after every sport)."""
    return [job for source in SOURCES if source.shared for job in source.jobs(None, ())]


def required_files() -> list[tuple[str, str]]:
    """``(path, table)`` of every file the raw manifest must list: all of each shared source, and
    each sport's own (football has no season pages). A per-sport source with a file per season
    would require none, because it is asked with no seasons."""
    found: list[tuple[str, str]] = []
    for source in SOURCES:
        sports: Sequence[config.SportConfig | None] = [None] if source.shared else config.SPORTS
        for sport in sports:
            found.extend((job.path, job.table) for job in source.jobs(sport, ()))
    return found


def only_names() -> list[str]:
    return [source.only for source in SOURCES if source.only]


def only_help() -> str:
    """``--only``'s help: what each choice fetches."""
    texts = [source.only_help for source in SOURCES if source.only]
    return (
        f"fetch only {', '.join(texts[:-1])} or {texts[-1]}, no discovery; every other file and "
        "manifest entry stays as it is (needs a manifest from a full export)"
    )
