"""Raw Cargo snapshot -> static JSON (``data/static/``) and the ID registry (``data/ids.json``).

The build reads only ``data/raw/cargo/`` (through its ``manifest.json``) and ``ids.json``.
It collects every problem it finds and fails listing them all, then runs the static checks.
The per-table work lives in ``dataset/tables/``; this module reads the raw files, runs the
tables in a fixed order and writes the output.

Strict and dry-run builds take **one path**: the same stages, in the same order (read, lookups,
games, achievements, drafts, boxscores), each leaving out the row it refuses and everything that
hangs on it, so every problem is found in one pass. The strict build raises one ``BuildError``
with every problem and writes nothing; it also stops right after the read stage when that found
any, because a damaged file only causes misleading follow-on problems. A **dry run**
(``mp-data build --dry-run``, T12, for a data folder outside the repo) goes on: it writes
``static/`` from what is left, runs the check and lists every refusal and warning
in ``refusals.txt`` (``refusals.py``).
"""

import hashlib
import json
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass, field
from functools import partial
from pathlib import Path

from pydantic import BaseModel

from maccabipedia.cargo import config as cargo_config
from maccabipedia.cargo import sources
from maccabipedia.dataset import output, pages, validate
from maccabipedia.dataset.ids import (
    IdRegistry,
    competition_key,
    game_key,
    season_key,
    team_key,
    venue_key,
)
from maccabipedia.dataset.refusals import Refusal, Refusals, write_refusals
from maccabipedia.dataset.tables import (
    achievements,
    albums,
    boxscores,
    competitions,
    current_squads,
    games,
    items,
    season_tables,
    seasons,
    songs,
    squads,
    teams,
    title_games,
    venue_pages,
    venues,
)
from maccabipedia.dataset.tables.common import (
    SPORT_ORDER,
    WIKI_TABLES,
    Lookup,
    Lookups,
    RawFile,
    Row,
    page_id_of,
    unescape_row,
)
from maccabipedia.dataset.tables.game_rows import DecodedGame
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.season_slug import season_slug
from maccabipedia.falls import ANY_LOSS, HALF, NINETY, compare
from maccabipedia.static_files import FORMAT_VERSION, CheckError
from maccabipedia.tables import (
    ACHIEVEMENTS,
    COMPETITIONS,
    GAMES,
    LINEUPS,
    SEASONS,
    TABLES,
    TEAMS,
    VENUES,
    file_name,
)
from maccabipedia.text.names import match_key


class BuildError(Exception):
    """The build found problems; ``problems`` lists them all."""

    def __init__(self, problems: Sequence[str]) -> None:
        self.problems = list(problems)
        shown = "\n".join(f"  {problem}" for problem in self.problems[:100])
        more = len(self.problems) - 100
        suffix = f"\n  ... and {more} more" if more > 0 else ""
        super().__init__(f"build failed with {len(self.problems)} problem(s):\n{shown}{suffix}")


@dataclass
class BuildReport:
    row_counts: dict[str, int] = field(default_factory=dict)
    result_checks_skipped: int = 0
    warnings: list[str] = field(default_factory=list)
    refusals: list[Refusal] = field(default_factory=list)  # every refusal and warning
    season_lines: list[str] = field(default_factory=list)  # seasons with captains / staff
    check_summary: str = ""  # the check's one line, when it passed
    notes: list[str] = field(default_factory=list)  # lines that are no warning: what was compared
    page_lines: list[str] = field(default_factory=list)  # pages gone and new IDs, printed last


def _sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


@dataclass
class RawData:
    """Everything the raw manifest lists, read once."""

    files: list[RawFile]  # the files that belong to a sport
    manifest_sha: str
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
    list. The rows of the shared sources (the sports together: season tables T78, items T57,
    albums T51) are kept apart, so ``RawFile.sport`` is always a sport.
    """
    cargo = data_dir / "raw" / "cargo"
    manifest_bytes = (cargo / "manifest.json").read_bytes()
    manifest = json.loads(manifest_bytes)
    raw = RawData([], _sha256(manifest_bytes), set(), {})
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
    return raw


@dataclass
class _LeftOut:
    """What a competition with a refused lookup row took with it."""

    name: str
    games: int = 0
    titles: int = 0


@dataclass
class _Drafts:
    """Phase 1: every entity the games refer to, as drafts (no IDs yet)."""

    season_labels: set[str] = field(default_factory=set)
    venue_names: venues.VenueNames = field(default_factory=dict)
    # By the name's `match_key`: the year of its first official game, None with only friendlies.
    venue_first_years: dict[str, int | None] = field(default_factory=dict)
    teams: dict[Sport, dict[str, teams.TeamDraft]] = field(
        default_factory=lambda: {sport: {} for sport in SPORT_ORDER}
    )
    competitions: dict[Sport, dict[str, competitions.CompetitionDraft]] = field(
        default_factory=lambda: {sport: {} for sport in SPORT_ORDER}
    )
    refused_pages: set[int] = field(default_factory=set)  # games left out here
    warnings: list[str] = field(default_factory=list)  # a name with no group (T11)


def _collect_drafts(
    decoded: dict[Sport, list[DecodedGame]],
    entries: dict[Sport, list[achievements.AchievementDraft]],
    lookups: Mapping[Sport, Lookups],
    game_seasons: dict[Sport, set[str]],
    problems: list[str],
) -> _Drafts:
    """Drafts of every referenced entity, games taken in a fixed order.

    A game with a problem is left out of ``decoded`` and so is an entry of ``entries``; the
    problems are appended to ``problems``. ``game_seasons`` are the seasons that had game rows,
    refused or not: the titles of a season whose games were all refused are left out with one
    line each.
    """
    found = _Drafts()
    for sport_index, sport in enumerate(SPORT_ORDER):
        if sport not in lookups:
            continue
        opponent_lookup, venue_lookup, competition_lookup = lookups[sport]
        # Every lookup flag is checked here, once: a bad one refuses its competition.
        bad_keys = competitions.check_flags(competition_lookup, problems)
        left_out: dict[str, _LeftOut] = {}  # by the refused competition's key
        kept: list[DecodedGame] = []
        for game in sorted(decoded[sport], key=lambda g: (g.played_on, g.page_id)):
            accepted = competitions.collect(
                sport,
                found.competitions[sport],
                competition_lookup,
                game.competition_name,
                game.page_id,
                problems,
                bad_keys,
            )
            if accepted:  # drafts are added only for a kept game
                accepted = teams.collect(
                    found.teams[sport],
                    opponent_lookup,
                    game.opponent_name,
                    game.page_id,
                    problems,
                    found.warnings,
                )
            if not accepted:
                found.refused_pages.add(game.page_id)
                key = match_key(game.competition_name)
                if key in bad_keys:
                    left_out.setdefault(key, _LeftOut(game.competition_name)).games += 1
                continue
            kept.append(game)
            found.season_labels.add(game.season_label)
            venues.collect(found.venue_names, venue_lookup, game.venue_name, sport_index)
            if game.venue_name is not None:
                name_key = match_key(game.venue_name)
                first = found.venue_first_years.setdefault(name_key, None)
                official = found.competitions[sport][match_key(game.competition_name)].flags[3]
                if official and (first is None or game.played_on.year < first):
                    found.venue_first_years[name_key] = game.played_on.year
        for entry in entries[sport]:
            key = match_key(entry.competition_name)
            if key in bad_keys:
                left_out.setdefault(key, _LeftOut(entry.competition_name)).titles += 1
        surviving = achievements.check(
            sport,
            entries[sport],
            competition_lookup,
            found.competitions[sport],
            problems,
            bad_keys,
        )
        alive = {game.season_label for game in kept}
        still: list[achievements.AchievementDraft] = []
        for entry in surviving:
            if entry.season_label in game_seasons[sport] and entry.season_label not in alive:
                problems.append(
                    f"{achievements.where(sport, entry)}: its season's games were all "
                    "refused, the title entry is left out"
                )
                continue
            still.append(entry)
        for out in left_out.values():
            problems.append(
                f"{sport.value} competition {out.name!r}: {out.games} game(s) and {out.titles} "
                "title entry(ies) left out, its lookup row is refused"
            )
        entries[sport] = still
        decoded[sport] = kept
        # A season with titles and no games is kept (D100).
        found.season_labels.update(entry.season_label for entry in still)
    return found


@dataclass(frozen=True)
class Part:
    """What one source gives the build, after its parser: the stage and table it is reported
    under (one name), its warnings, the IDs it needs and how to make its output files."""

    table: str  # also the stage's name
    warnings: list[str]
    rows: Callable[[IdRegistry], Mapping[str, Sequence[BaseModel]]]
    keys: list[str] = field(default_factory=list)


@dataclass
class _GameStages:
    """The parts of the games' own stages (title games, box scores, squads), which no `Part`
    carries: they read the games, not a source of their own."""

    decoded: dict[Sport, list[DecodedGame]]
    entries: dict[Sport, list[achievements.AchievementDraft]]
    title_parts: title_games.TitleGames
    boxscores: boxscores.Parts
    squads: squads.SquadParts


def _ids_and_models(
    data_dir: Path,
    drafts: _Drafts,
    venue_details: venue_pages.VenueDetails,
    stages: _GameStages,
    parts: Sequence[Part],
) -> tuple[IdRegistry, dict[str, Sequence[BaseModel]]]:
    """Phases 2 and 3: give every kept entity its ID (one space), then make the rows of every
    output file, in a fixed order."""
    season_labels, venue_names = drafts.season_labels, drafts.venue_names
    team_drafts, competition_drafts = drafts.teams, drafts.competitions
    decoded, entries = stages.decoded, stages.entries

    # Phase 2: IDs, one space for everything.
    registry = IdRegistry.load(data_dir / "ids.json")
    keys = [season_key(label) for label in season_labels]
    keys += [venue_key(k) for k in venue_names]
    for sport in SPORT_ORDER:
        keys += [team_key(sport, k) for k in team_drafts[sport]]
        keys += [competition_key(sport, k) for k in competition_drafts[sport]]
        keys += [game_key(g.page_id) for g in decoded[sport]]
    keys += boxscores.keys(stages.boxscores)
    for part in parts:
        keys += part.keys
    registry.assign(keys)

    # Phase 3: models, written in a fixed order.
    outputs: dict[str, Sequence[BaseModel]] = {}
    outputs[file_name(SEASONS)] = seasons.rows(season_labels, registry)
    outputs[file_name(VENUES)] = venues.rows(venue_names, registry, venue_details)
    for sport in SPORT_ORDER:
        outputs[file_name(TEAMS, sport)] = teams.rows(
            sport, team_drafts[sport], registry, decoded[sport]
        )
        outputs[file_name(COMPETITIONS, sport)] = competitions.rows(
            sport, competition_drafts[sport], registry
        )
        outputs[file_name(ACHIEVEMENTS, sport)] = achievements.rows(sport, entries[sport], registry)
        for label, season_games in games.rows_by_season(
            sport, decoded[sport], registry, stages.title_parts.page_ids[sport]
        ).items():
            outputs[file_name(GAMES, sport, season_slug(label))] = sorted(
                season_games, key=lambda g: (g.played_on, g.id)
            )

    outputs.update(boxscores.rows(stages.boxscores, decoded, registry))
    outputs.update(squads.rows(stages.squads, registry))
    for part in parts:
        outputs.update(part.rows(registry))
    return registry, outputs


def _read_lookups(raw_files: Sequence[RawFile], problems: list[str]) -> dict[Sport, Lookups]:
    """Each sport's opponents, venues and competitions; a sport with a table missing is left out."""
    lookups: dict[Sport, Lookups] = {}
    for sport, config in WIKI_TABLES.items():
        opp_table, std_table, comp_table = config.lookup_tables
        by_table = {f.table: f for f in raw_files if f.sport == sport and f.season is None}
        missing = [t for t in (opp_table, std_table, comp_table) if t not in by_table]
        if missing:
            problems.append(f"{sport.value}: lookup tables missing from the manifest: {missing}")
            continue
        lookups[sport] = Lookups(
            opponents=Lookup(by_table[opp_table].rows),
            venues=venues.lookup(sport, by_table[std_table].rows),
            competitions=Lookup(by_table[comp_table].rows),
        )
    return lookups


def _decode_games(
    raw_files: Sequence[RawFile],
    lookups: Mapping[Sport, object],
    problems: list[str],
    stage: Callable[[str], None],
    refused_pages: set[int],
) -> tuple[games.GamesResult, dict[Sport, list[achievements.AchievementDraft]]]:
    """The games and the title entries of every sport, one game page once, none for a sport
    with no lookup tables. The two "games" and the "achievements" stages end here, in order."""
    result = games.by_sport(raw_files, problems)
    decoded = result.decoded
    refused_pages |= result.refused_pages
    stage("games")
    entries = achievements.by_sport(raw_files, problems)
    stage("achievements")
    seen_pages: dict[int, Sport] = {}
    for sport, sport_games in decoded.items():
        if len(sport_games) + result.refused_rows[sport] != games.count_rows(raw_files, sport):
            problems.append(f"{sport.value}: decoded game count differs from the raw rows")
        unique: list[DecodedGame] = []
        for game in sport_games:
            if game.page_id in seen_pages:  # the later one is left out
                problems.append(f"{game.page_id}: _pageID appears twice")
                continue
            seen_pages[game.page_id] = sport
            unique.append(game)
        decoded[sport] = unique
    for sport in SPORT_ORDER:
        if sport not in lookups:  # no lookup tables: nothing to build on
            refused_pages.update(game.page_id for game in decoded[sport])
            decoded[sport], entries[sport] = [], []
    stage("games")
    return result, entries


def _game_seasons(raw_files: Sequence[RawFile]) -> dict[Sport, set[str]]:
    """The season labels that have game rows, per sport."""
    return {
        sport: {
            f.season
            for f in raw_files
            if f.rows
            and f.sport == sport
            and f.season is not None
            and f.table == WIKI_TABLES[sport].games_table
        }
        for sport in SPORT_ORDER
    }


def _season_tables(
    table_rows: Sequence[Row],
    decoded: Mapping[Sport, Sequence[DecodedGame]],
    entries: Mapping[Sport, Sequence[achievements.AchievementDraft]],
    drafts: _Drafts,
    lookups: Mapping[Sport, Lookups],
    problems: list[str],
) -> season_tables.TableParts:
    """T78: the season tables, for the seasons that have a page and the competitions that played in
    them. A line says how many team names have no club we met (they are shown as plain text)."""
    seasons: dict[Sport, set[str]] = {}
    played_in: dict[Sport, dict[str, set[str]]] = {}
    met: dict[Sport, dict[str, set[str]]] = {}
    for sport in SPORT_ORDER:
        met[sport] = {}
        for game in decoded[sport]:
            met[sport].setdefault(game.season_label, set()).add(match_key(game.opponent_name))
        seasons[sport] = set()
        played_in[sport] = {}
        for label, name in [
            *((g.season_label, g.competition_name) for g in decoded[sport]),
            *((e.season_label, e.competition_name) for e in entries[sport]),
        ]:
            seasons[sport].add(label)
            played_in[sport].setdefault(match_key(name), set()).add(label)
    lookups_of_tables = season_tables.TableLookups(
        seasons=seasons,
        competitions=drafts.competitions,
        competition_seasons=played_in,
        teams=drafts.teams,
        opponents={
            sport: lookups[sport].opponents if sport in lookups else Lookup([])
            for sport in SPORT_ORDER
        },
        met=met,
    )
    parts = season_tables.collect(table_rows, lookups_of_tables, problems)
    names, rows = season_tables.unmatched_names(parts)
    if rows:
        parts.warnings.append(
            f"season tables: {names} team names ({rows} rows) have no club we met, "
            "shown as plain text"
        )
    return parts


def _write_checked(
    data_dir: Path,
    outputs: Mapping[str, Sequence[BaseModel]],
    registry: IdRegistry,
    raw_manifest_sha: str,
    report: BuildReport,
    dry_run: bool,
    accept_fall: bool,
) -> None:
    """Phase 4: write to `static.new`, check it, swap, save the registry last."""
    static, new = data_dir / output.STATIC, data_dir / output.NEW
    try:
        report.row_counts = output.write_new(data_dir, outputs, raw_manifest_sha, FORMAT_VERSION)
        try:
            report.check_summary = validate.summary(validate.check(data_dir, new))
        except CheckError as error:
            if not dry_run:
                raise
            for problem in error.problems:
                report.refusals.append(Refusal("refusal", "check", "static", None, "", problem))
        _check_falls(static, new, report, dry_run, accept_fall)
        report.page_lines = [
            *pages.gone_lines(static, new),
            *pages.new_id_lines(registry.added),
        ]
        output.write_registry(data_dir, registry.dumps())
        output.swap(data_dir)
        output.publish_registry(data_dir)
    except Exception:
        output.discard_new(data_dir, strict=False)
        raise
    output.remove_old(data_dir, report.warnings)


def build(data_dir: Path, dry_run: bool = False, accept_fall: bool = False) -> BuildReport:
    """Build ``data/static/`` and ``data/ids.json`` from ``data/raw/cargo/``.

    Every stage leaves out what it refuses and goes on, so the problems of one input are the
    same in both modes, except that the strict build stops after a read stage with problems.
    The strict build then raises a ``BuildError`` with all of them before
    writing anything; with ``dry_run`` they are only in ``report.refusals`` and the build is
    written from what is left. The caller (the CLI) keeps a dry run away from the repo's own
    ``data/``.

    The files go to ``static.new/`` and are checked there; only then ``static/`` is swapped for
    it and ``ids.json`` saved, last (``output.py``). A build that fails before the swap leaves
    ``static/`` and ``ids.json`` as they were. A dry run swaps even when the check found
    problems (they are refusals); ``accept_fall`` lets a fall through: games, lineups, or the season
    pages' captains, staff and tables (a dry run only warns).
    """
    report = BuildReport()
    recovered: list[str] = []
    output.recover(data_dir, recovered)
    raw = read_raw(data_dir, report.refusals)
    raw_files, refused_pages = raw.files, raw.dropped
    refusals = Refusals(raw_files, report.refusals)
    if report.refusals and not dry_run:
        # Strict stops here: a damaged file or row would only cause follow-on problems below.
        raise BuildError([r.value for r in report.refusals])
    problems: list[str] = []

    def stage(name: str, table: str = "", *, players: bool = False) -> None:
        """End of a stage: its problems become refusals (and the next stage goes on)."""
        refusals.take(problems, name, table, players=players)

    def shared_rows(table: str) -> dict[str, list[Row]]:
        return raw.shared.get(table, {})

    def all_rows(table: str) -> list[Row]:
        """The rows of every file of a shared table."""
        return [row for rows in shared_rows(table).values() for row in rows]

    lookups = _read_lookups(raw_files, problems)
    stage("lookups")
    result, entries = _decode_games(raw_files, lookups, problems, stage, refused_pages)
    decoded = result.decoded
    report.result_checks_skipped = result.result_checks_skipped
    drafts = _collect_drafts(decoded, entries, lookups, _game_seasons(raw_files), problems)
    refused_pages |= drafts.refused_pages
    stage("drafts")
    title_parts = title_games.collect(raw_files, decoded, entries, problems)
    stage("title_games", title_games.TITLE_GAMES_TABLE)
    box_parts = boxscores.collect(raw_files, decoded, problems, refused_pages)
    stage("boxscores", players=True)
    squad_parts = squads.collect(
        raw_files,
        decoded,
        entries,
        box_parts,
        all_rows(current_squads.TABLE),
        problems,
    )
    stage("squad")
    song_parts = songs.collect(raw_files, data_dir / "chords", problems)
    stage("songs", cargo_config.SONGS_TABLE)
    table_parts = _season_tables(
        all_rows(season_tables.SEASON_TABLES_TABLE), decoded, entries, drafts, lookups, problems
    )
    stage("season_tables", season_tables.SEASON_TABLES_TABLE)
    item_parts = items.collect(shared_rows(items.ITEMS_TABLE), decoded, problems)
    stage("items", items.ITEMS_TABLE)
    album_parts = albums.collect(
        all_rows(albums.ALBUMS_TABLE),
        boxscores.keys(box_parts),
        (team.name for sport_teams in drafts.teams.values() for team in sport_teams.values()),
        problems,
    )
    stage("albums", albums.ALBUMS_TABLE)
    venue_details = venue_pages.collect(
        all_rows(venue_pages.TABLE), drafts.venue_first_years, problems
    )
    stage("venue_pages", venue_pages.TABLE)
    # The sources' parts, in the order their files are written.
    parts = [
        Part(
            cargo_config.SONGS_TABLE,
            song_parts.warnings,
            partial(songs.rows, song_parts),
            songs.keys(song_parts),
        ),
        Part(
            season_tables.SEASON_TABLES_TABLE,
            table_parts.warnings,
            partial(season_tables.rows, table_parts),
        ),
        Part(items.ITEMS_TABLE, item_parts.warnings, partial(items.rows, item_parts)),
        Part(albums.ALBUMS_TABLE, album_parts.warnings, partial(albums.rows, album_parts)),
    ]
    # Season pages, current squads and title games are read by the squad and title stages, and the
    # venue pages by the venues, not by a part.
    read = {part.table for part in parts} | {
        cargo_config.SEASON_PAGES_TABLE,
        current_squads.TABLE,
        title_games.TITLE_GAMES_TABLE,
        venue_pages.TABLE,
    }
    unread = sorted(sources.tables() - read)
    if unread:
        raise BuildError([f"build() has no block for the source of table {t!r}" for t in unread])
    # (stage, table, warnings), in the order the report lists them.
    warned = [
        ("drafts", "", drafts.warnings),
        ("games", "", result.warnings),
        ("boxscores", "", box_parts.warnings),
        ("squad", "", squad_parts.warnings),
        ("title_games", title_games.TITLE_GAMES_TABLE, title_parts.warnings),
        *((part.table, part.table, part.warnings) for part in parts),
        ("venue_pages", venue_pages.TABLE, venue_details.warnings),
    ]
    report.warnings = [*recovered, *(text for _, _, texts in warned for text in texts)]
    for name, table, texts in warned:
        for text in texts:
            refusals.add("warning", name, table, text)
    refused = [r.value for r in report.refusals if r.kind == "refusal"]
    if refused and not dry_run:
        raise BuildError(refused)
    stages = _GameStages(decoded, entries, title_parts, box_parts, squad_parts)
    registry, outputs = _ids_and_models(data_dir, drafts, venue_details, stages, parts)
    _write_checked(data_dir, outputs, registry, raw.manifest_sha, report, dry_run, accept_fall)
    return report


def _season_counts(static: Path) -> dict[str, int] | None:
    """The folder's season page counts, or None when it is missing or unreadable."""
    try:
        return output.season_counts(static) if static.exists() else None
    except OSError, ValueError, KeyError, TypeError:
        return None


SMALL_KIND = 10  # items: under this many in a kind, only losing all of it is a fall


def _item_falls(static: Path, new: Path, report: BuildReport) -> list[str]:
    """Each sport's items per kind against the data being replaced (T57): a kind of 10 or more
    keeps 90%, a smaller one falls only when all of it is gone (a scan deleted on the wiki is
    routine; a whole kind gone is a short answer)."""
    before, now = output.item_counts(static), output.item_counts(new)
    big = {name: rows for name, rows in before.items() if rows >= SMALL_KIND}
    small = {name: rows for name, rows in before.items() if rows < SMALL_KIND}
    lines: list[str] = []
    for old, keep in ((big, NINETY), (small, 1)):
        falls, notes = compare(old, now, keep, "items")
        lines.extend(falls)
        report.notes.extend(f"smaller than the last build: {line}" for line in notes)
    return sorted(lines)


def _album_falls(static: Path, new: Path, report: BuildReport) -> list[str]:
    """Each kind of album against the data being replaced (T51), over the three sports: the people
    who have a number and the files they add up to must keep 90%. A category prefix renamed on the
    wiki, or a short answer, would empty a kind without a word."""
    falls, notes = compare(output.album_counts(static), output.album_counts(new), NINETY, "albums")
    report.notes.extend(f"smaller than the last build: {line}" for line in notes)
    return falls


def _data_falls(static: Path, new: Path, report: BuildReport) -> list[str]:
    """Games and lineups per sport and season against the data being replaced (T72): a game lost
    in any season, or a season's lineups under 90%; a raw manifest that lists a season's games
    but not its players would build without a word otherwise. Also a season table that had files
    and has none (the API would not start), each sport's items under 90% (T57) and the album
    numbers (T51)."""
    old, unreadable = output.old_row_counts(static)
    if unreadable:
        report.warnings.append(unreadable)
    if old is None:
        report.notes.append("no earlier build: nothing to compare the games and lineups with")
        return []
    lines: list[str] = []
    for folder, unit, keep in (
        (GAMES.name, "games", ANY_LOSS),
        (LINEUPS.name, "lineups", NINETY),
    ):
        before, now = (
            {
                f"{name.split('/')[0]} {Path(name).stem}": rows
                for name, rows in counts.items()
                if name.split("/")[1:2] == [folder] and name.endswith(".json")
            }
            for counts in (old, report.row_counts)
        )
        falls, notes = compare(before, now, keep, unit)
        lines.extend(falls)
        report.notes.extend(f"smaller than the last build: {line}" for line in notes)
    for table in TABLES:
        for sport in table.sports if table.per_season else ():
            prefix = f"{sport.value}/{table.name}/"
            had = sum(name.startswith(prefix) for name in old)
            if had and not any(name.startswith(prefix) for name in report.row_counts):
                lines.append(f"{sport.value} {table.name}: no file at all (was {had})")
    return [*lines, *_item_falls(static, new, report), *_album_falls(static, new, report)]


def _check_falls(
    static: Path, new: Path, report: BuildReport, dry_run: bool, accept_fall: bool
) -> None:
    """Everything that fell against the data being replaced, in one error: seasons with a
    captain / staff / table at half (a renamed template parameter on the wiki would empty them
    without a word, T36), games and lineups per season (T72)."""
    now, before = output.season_counts(new), _season_counts(static)
    report.season_lines = output.season_lines(now, before)
    season_falls = compare(before or {}, now, HALF, "seasons")[0]
    data_falls = _data_falls(static, new, report)
    falls = [
        *(f"season pages fell by more than half: {fall}" for fall in season_falls),
        *(f"fell: {fall}" for fall in data_falls),
    ]
    if not falls:
        return
    if dry_run:
        for fall in season_falls:
            report.warnings.append(f"season pages fell: {fall}")
            report.refusals.append(Refusal("warning", "season_pages", "", None, "", fall))
        for fall in data_falls:
            report.warnings.append(f"fell: {fall}")
            report.refusals.append(Refusal("warning", "falls", "", None, "", fall))
    elif not accept_fall:
        raise BuildError(
            [
                *falls,
                "a renamed template parameter on the wiki, or a short answer from it, would do "
                "this: check the wiki first; if the fall is real, build again with --accept-fall",
            ]
        )
    else:
        report.notes.extend(f"--accept-fall lets this through: {fall}" for fall in falls)


def run(data_dir: Path, dry_run: bool = False, accept_fall: bool = False) -> BuildReport:
    """``mp-data build``: raw -> static, checked before it replaces the old data.

    A dry run also writes ``<data_dir>/refusals.txt`` and, when anything was refused, raises
    ``BuildError`` at the end (``static/`` and the file are written by then).
    """
    report = build(data_dir, dry_run, accept_fall)
    print(f"built {sum(report.row_counts.values())} rows in {len(report.row_counts)} files")
    print(f"ResultOpt checks skipped (no ResultOpt or no score): {report.result_checks_skipped}")
    for line in report.season_lines:
        print(f"season pages, {line}")
    for line in report.notes:
        print(line)
    for warning in report.warnings:
        print(f"warning: {warning}")
    if report.check_summary:
        print(report.check_summary)
    for line in report.page_lines:
        print(line)
    if not dry_run:
        return report
    path = write_refusals(data_dir, report.refusals)
    refused = sum(1 for r in report.refusals if r.kind == "refusal")
    print(f"dry run: {refused} refusal(s), {len(report.refusals) - refused} warning(s): {path}")
    if refused:
        raise BuildError([f"dry run refused {refused} item(s), listed in {path}"])
    return report
