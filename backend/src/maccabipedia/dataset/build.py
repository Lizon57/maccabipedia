"""Raw Cargo snapshot -> static JSON (``data/static/``) and the ID registry (``data/ids.json``).

The build reads only ``data/raw/cargo/`` (through its ``manifest.json``) and ``ids.json``.
It collects every problem it finds and fails listing them all, then runs the static checks.
The per-table work lives in ``dataset/tables/``; this module reads the raw files, runs the
tables in a fixed order and writes the output.
"""

import hashlib
import json
import shutil
from collections.abc import Sequence
from dataclasses import dataclass, field
from pathlib import Path

from pydantic import BaseModel

from maccabipedia.dataset import validate
from maccabipedia.dataset.decode import unescape_row
from maccabipedia.dataset.ids import (
    IdRegistry,
    competition_key,
    game_key,
    season_key,
    team_key,
    venue_key,
)
from maccabipedia.dataset.tables import (
    achievements,
    boxscores,
    competitions,
    games,
    seasons,
    teams,
    venues,
)
from maccabipedia.dataset.tables.common import SPORT_ORDER, Lookup, RawFile, Row
from maccabipedia.domain.enums import Sport

FORMAT_VERSION = 2

# Lookup tables per sport: (opponents, venues, competitions).
LOOKUP_TABLES: dict[Sport, tuple[str, str, str]] = {
    Sport.FOOTBALL: ("Opponents", "Stadiums", "Competitions"),
    Sport.BASKETBALL: ("Basketball_Opponents", "Basketball_Stadiums", "Basketball_Competitions"),
    Sport.VOLLEYBALL: ("Volleyball_Opponents", "Volleyball_Stadiums", "Volleyball_Competitions"),
}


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


def _sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def read_raw(data_dir: Path) -> tuple[list[RawFile], str]:
    """Read every file the raw manifest lists: check its hash and row count, decode its strings."""
    cargo = data_dir / "raw" / "cargo"
    manifest_bytes = (cargo / "manifest.json").read_bytes()
    manifest = json.loads(manifest_bytes)
    files: list[RawFile] = []
    problems: list[str] = []
    for entry in manifest["files"]:
        path = cargo / entry["path"]
        data = path.read_bytes()
        if _sha256(data) != entry["sha256"]:
            problems.append(f"{entry['path']}: sha256 differs from the raw manifest")
        raw_rows = json.loads(data)
        if len(raw_rows) != entry["rows"]:
            problems.append(f"{entry['path']}: {len(raw_rows)} rows, manifest says {entry['rows']}")
        rows: list[Row] = []
        for raw_row in raw_rows:
            try:
                rows.append(unescape_row(raw_row))  # every string is decoded here, once (D45)
            except ValueError as error:
                problems.append(f"{entry['table']} {raw_row.get('_pageID')}: {error}")
        files.append(RawFile(entry["table"], Sport(entry["sport"]), entry["season"], rows))
    if problems:
        raise BuildError(problems)
    return files, _sha256(manifest_bytes)


def build(data_dir: Path) -> BuildReport:
    """Build ``data/static/`` and ``data/ids.json`` from ``data/raw/cargo/``."""
    raw_files, raw_manifest_sha = read_raw(data_dir)
    report = BuildReport()
    problems: list[str] = []

    lookups: dict[Sport, tuple[Lookup, Lookup, Lookup]] = {}
    for sport, (opp_table, std_table, comp_table) in LOOKUP_TABLES.items():
        by_table = {f.table: f for f in raw_files if f.sport == sport and f.season is None}
        missing = [t for t in (opp_table, std_table, comp_table) if t not in by_table]
        if missing:
            problems.append(f"{sport.value}: lookup tables missing from the manifest: {missing}")
            continue
        lookups[sport] = (
            Lookup(by_table[opp_table].rows),
            Lookup(by_table[std_table].rows),
            Lookup(by_table[comp_table].rows),
        )

    decoded, report.result_checks_skipped = games.by_sport(raw_files, problems)
    entries = achievements.by_sport(raw_files, problems)
    seen_pages: dict[int, Sport] = {}
    for sport, sport_games in decoded.items():
        if len(sport_games) != games.count_rows(raw_files, sport):
            problems.append(f"{sport.value}: decoded game count differs from the raw rows")
        for game in sport_games:
            if game.page_id in seen_pages:
                problems.append(f"{game.page_id}: _pageID appears twice")
            seen_pages[game.page_id] = sport
    parts = boxscores.collect(raw_files, decoded, problems)
    report.warnings = parts.warnings
    if problems:
        raise BuildError(problems)

    # Phase 1: drafts of every referenced entity, games taken in a fixed order.
    season_labels: set[str] = set()
    venue_names: venues.VenueNames = {}
    team_drafts: dict[Sport, dict[str, teams.TeamDraft]] = {sport: {} for sport in SPORT_ORDER}
    competition_drafts: dict[Sport, dict[str, competitions.CompetitionDraft]] = {
        sport: {} for sport in SPORT_ORDER
    }
    for sport_index, sport in enumerate(SPORT_ORDER):
        opponent_lookup, venue_lookup, competition_lookup = lookups[sport]
        for game in sorted(decoded[sport], key=lambda g: (g.played_on, g.page_id)):
            season_labels.add(game.season_label)
            teams.collect(
                team_drafts[sport], opponent_lookup, game.opponent_name, game.page_id, problems
            )
            competitions.collect(
                competition_drafts[sport],
                competition_lookup,
                game.competition_name,
                game.page_id,
                problems,
            )
            venues.collect(venue_names, venue_lookup, game.venue_name, sport_index)
        achievements.check(
            sport,
            entries[sport],
            {game.season_label for game in decoded[sport]},
            competition_lookup,
            competition_drafts[sport],
            problems,
        )
    if problems:
        raise BuildError(problems)

    # Phase 2: IDs, one space for everything.
    registry = IdRegistry.load(data_dir / "ids.json")
    keys = [season_key(label) for label in season_labels]
    keys += [venue_key(k) for k in venue_names]
    for sport in SPORT_ORDER:
        keys += [team_key(sport, k) for k in team_drafts[sport]]
        keys += [competition_key(sport, k) for k in competition_drafts[sport]]
        keys += [game_key(g.page_id) for g in decoded[sport]]
    keys += boxscores.keys(parts)
    registry.assign(keys)

    # Phase 3: models, written in a fixed order.
    outputs: dict[str, Sequence[BaseModel]] = {}
    outputs["seasons.json"] = seasons.rows(season_labels, registry)
    outputs["venues.json"] = venues.rows(venue_names, registry)
    for sport in SPORT_ORDER:
        outputs[f"{sport.value}/teams.json"] = teams.rows(sport, team_drafts[sport], registry)
        outputs[f"{sport.value}/competitions.json"] = competitions.rows(
            sport, competition_drafts[sport], registry
        )
        outputs[f"{sport.value}/achievements.json"] = achievements.rows(
            sport, entries[sport], registry
        )
        for label, season_games in games.rows_by_season(sport, decoded[sport], registry).items():
            outputs[f"{sport.value}/games/{games.season_filename(label)}.json"] = sorted(
                season_games, key=lambda g: (g.played_on, g.id)
            )

    outputs.update(boxscores.rows(parts, decoded, registry))

    # Phase 4: write. The static folder is rebuilt from scratch.
    static = data_dir / "static"
    if static.exists():
        shutil.rmtree(static)
    for relative, rows in sorted(outputs.items()):
        _write_json(static / relative, [row.model_dump(mode="json") for row in rows])
        report.row_counts[relative] = len(rows)
    manifest = {
        "format_version": FORMAT_VERSION,
        "raw_manifest_sha256": raw_manifest_sha,
        "row_counts": report.row_counts,
        # Every other static file's SHA-256: the manifest's own hash is the data version.
        "file_sha256": {
            relative: _sha256((static / relative).read_bytes()) for relative in sorted(outputs)
        },
    }
    _write_json(static / "manifest.json", manifest)
    registry.save(data_dir / "ids.json")
    return report


def _write_json(path: Path, value: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(value, ensure_ascii=False, indent=2) + "\n"
    with path.open("w", encoding="utf-8", newline="\n") as file:
        file.write(text)


def run(data_dir: Path) -> BuildReport:
    """``mp-data build``: raw -> static, then the static checks."""
    report = build(data_dir)
    print(f"built {sum(report.row_counts.values())} rows in {len(report.row_counts)} files")
    print(f"ResultOpt checks skipped (no ResultOpt or no score): {report.result_checks_skipped}")
    for warning in report.warnings:
        print(f"warning: {warning}")
    validate.run(data_dir)
    return report
