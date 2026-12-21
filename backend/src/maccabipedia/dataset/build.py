"""Raw Cargo snapshot -> static JSON (``data/static/``) and the ID registry (``data/ids.json``).

The build reads only ``data/raw/cargo/`` (through its ``manifest.json``) and ``ids.json``.
It collects every problem it finds and fails listing them all, then runs the static checks.
"""

import hashlib
import json
import shutil
from collections import defaultdict
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from pydantic import BaseModel

from maccabipedia.dataset import shelf, validate
from maccabipedia.dataset.decode import DecodedGame, DecodeError, decode_games, unescape_row
from maccabipedia.dataset.enums import Sport
from maccabipedia.dataset.ids import (
    IdRegistry,
    competition_key,
    game_key,
    season_key,
    team_key,
    venue_key,
)
from maccabipedia.dataset.models import Achievement, Competition, Game, Season, Team, Venue
from maccabipedia.dataset.rules import derive_result
from maccabipedia.text.names import canonical_text, match_key

FORMAT_VERSION = 2
SPORT_ORDER = list(Sport)

# Lookup tables per sport: (opponents, venues, competitions).
LOOKUP_TABLES: dict[Sport, tuple[str, str, str]] = {
    Sport.FOOTBALL: ("Opponents", "Stadiums", "Competitions"),
    Sport.BASKETBALL: ("Basketball_Opponents", "Basketball_Stadiums", "Basketball_Competitions"),
    Sport.VOLLEYBALL: ("Volleyball_Opponents", "Volleyball_Stadiums", "Volleyball_Competitions"),
}

# Seasonal raw files per sport: the games table, and the season page's title entries (D83).
GAMES_TABLES: dict[Sport, str] = {
    Sport.FOOTBALL: "Football_Games",
    Sport.BASKETBALL: "Basketball_Games",
    Sport.VOLLEYBALL: "Volleyball_Games",
}
ACHIEVEMENTS_TABLES: dict[Sport, str] = {
    Sport.FOOTBALL: "Achievements",
    Sport.BASKETBALL: "Basketball_Achievements",
    Sport.VOLLEYBALL: "Volleyball_Achievements",
}

Row = Mapping[str, Any]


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


@dataclass(frozen=True)
class _RawFile:
    table: str
    sport: Sport
    season: str | None
    rows: list[Row]


def season_filename(label: str) -> str:
    return label.replace("/", "-")


def _sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def read_raw(data_dir: Path) -> tuple[list[_RawFile], str]:
    """Read every file the raw manifest lists: check its hash and row count, decode its strings."""
    cargo = data_dir / "raw" / "cargo"
    manifest_bytes = (cargo / "manifest.json").read_bytes()
    manifest = json.loads(manifest_bytes)
    files: list[_RawFile] = []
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
        files.append(_RawFile(entry["table"], Sport(entry["sport"]), entry["season"], rows))
    if problems:
        raise BuildError(problems)
    return files, _sha256(manifest_bytes)


class _Lookup:
    """One sport's lookup table, indexed by ``match_key(OriginalName)``."""

    def __init__(self, rows: Sequence[Row]) -> None:
        self.index: dict[str, list[Row]] = defaultdict(list)
        for row in rows:
            original = row.get("OriginalName")
            if isinstance(original, str) and match_key(original):
                self.index[match_key(original)].append(row)

    def unique(self, key: str) -> Row | None:
        """The row for the key when exactly one row matches, else ``None``."""
        rows = self.index.get(key, [])
        return rows[0] if len(rows) == 1 else None


def _text(value: object) -> str | None:
    if isinstance(value, str) and canonical_text(value):
        return canonical_text(value)
    return None


def _flag(row: Row, column: str, problems: list[str]) -> bool:
    value = row.get(column)
    if value in (0, 1) and not isinstance(value, bool):
        return bool(value == 1)
    problems.append(f"lookup {row.get('_pageID')}: {column} is not 0 or 1: {value!r}")
    return False


@dataclass(frozen=True)
class _TeamDraft:
    name: str
    country: str | None
    wiki_group: str | None


@dataclass(frozen=True)
class _CompetitionDraft:
    name: str
    current_name: str | None
    flags: tuple[bool, bool, bool, bool]  # league, cup, international, official
    looked_up: bool = True  # False: no unique lookup row, the flags are a default, not known


@dataclass(frozen=True)
class _AchievementDraft:
    """One title entry, decoded: the competition is still a name."""

    season_label: str
    competition_name: str
    result: str | None
    page_id: int
    page_name: str


def _games_by_sport(
    raw_files: Sequence[_RawFile], problems: list[str], report: BuildReport
) -> dict[Sport, list[DecodedGame]]:
    decoded: dict[Sport, list[DecodedGame]] = {sport: [] for sport in SPORT_ORDER}
    for raw_file in raw_files:
        if raw_file.season is None or raw_file.table != GAMES_TABLES[raw_file.sport]:
            continue
        try:
            games = decode_games(raw_file.rows, raw_file.sport)
        except DecodeError as error:
            problems.extend(error.problems)
            continue
        for game in games:
            if game.season_label != raw_file.season:
                problems.append(
                    f"{game.page_id}: Season {game.season_label!r} is in the "
                    f"{raw_file.season!r} file"
                )
            expected = game.result_opt
            derived = derive_result(game)
            if expected is None or derived is None:
                report.result_checks_skipped += 1
            elif int(derived) != expected:
                problems.append(
                    f"{game.page_id}: derived result {derived.name} disagrees with "
                    f"ResultOpt={expected}"
                )
        decoded[raw_file.sport].extend(games)
    return decoded


def _count_rows(raw_files: Sequence[_RawFile], sport: Sport) -> int:
    return sum(
        len(f.rows)
        for f in raw_files
        if f.sport == sport and f.season is not None and f.table == GAMES_TABLES[sport]
    )


def _achievements_by_sport(
    raw_files: Sequence[_RawFile], problems: list[str]
) -> dict[Sport, list[_AchievementDraft]]:
    """Decode every title entry; every problem is collected, with the season page's ID."""
    decoded: dict[Sport, list[_AchievementDraft]] = {sport: [] for sport in SPORT_ORDER}
    for raw_file in raw_files:
        if raw_file.season is None:
            continue
        sport = raw_file.sport
        if raw_file.table == GAMES_TABLES[sport]:
            continue
        if raw_file.table != ACHIEVEMENTS_TABLES[sport]:
            problems.append(f"{raw_file.table}: a seasonal table the build does not know")
            continue
        for row in raw_file.rows:
            draft = _decode_achievement(row, raw_file, problems)
            if draft is not None:
                decoded[sport].append(draft)
    return decoded


def _decode_achievement(
    row: Row, raw_file: _RawFile, problems: list[str]
) -> _AchievementDraft | None:
    where = f"{raw_file.table} {row.get('_pageID')} {row.get('Competition')!r}"
    found: list[str] = []
    season = row.get("Season")  # a number for a single-year season ("1957")
    if isinstance(season, bool) or not isinstance(season, str | int):
        found.append(f"Season is missing or not text: {season!r}")
    elif str(season) != raw_file.season:
        found.append(f"Season {str(season)!r} is in the {raw_file.season!r} file")
    competition = _text(row.get("Competition"))
    if competition is None:
        found.append("Competition is missing")
    result: str | None = None
    try:
        result = shelf.clean_result(row.get("Achievement"))
    except ValueError as error:
        found.append(f"Achievement: {error}")
    page_id = row.get("_pageID")
    page_name = _text(row.get("_pageName"))
    if isinstance(page_id, str) and page_id.strip().isdigit():
        page_id = int(page_id)
    if isinstance(page_id, bool) or not isinstance(page_id, int):
        found.append(f"_pageID is not an integer: {page_id!r}")
    if page_name is None:
        found.append("_pageName is missing")
    if found:
        problems.extend(f"{where}: {text}" for text in found)
        return None
    assert competition is not None and isinstance(page_id, int) and page_name is not None
    assert raw_file.season is not None
    return _AchievementDraft(raw_file.season, competition, result, page_id, page_name)


def _lookup_draft(row: Row, fallback_name: str, problems: list[str]) -> _CompetitionDraft:
    return _CompetitionDraft(
        _text(row.get("OriginalName")) or fallback_name,
        _text(row.get("CurrentName")),
        (
            _flag(row, "League", problems),
            _flag(row, "Trophy", problems),
            _flag(row, "International", problems),
            _flag(row, "Official", problems),
        ),
    )


def build(data_dir: Path) -> BuildReport:
    """Build ``data/static/`` and ``data/ids.json`` from ``data/raw/cargo/``."""
    raw_files, raw_manifest_sha = read_raw(data_dir)
    report = BuildReport()
    problems: list[str] = []

    lookups: dict[Sport, tuple[_Lookup, _Lookup, _Lookup]] = {}
    for sport, (opp_table, std_table, comp_table) in LOOKUP_TABLES.items():
        by_table = {f.table: f for f in raw_files if f.sport == sport and f.season is None}
        missing = [t for t in (opp_table, std_table, comp_table) if t not in by_table]
        if missing:
            problems.append(f"{sport.value}: lookup tables missing from the manifest: {missing}")
            continue
        lookups[sport] = (
            _Lookup(by_table[opp_table].rows),
            _Lookup(by_table[std_table].rows),
            _Lookup(by_table[comp_table].rows),
        )

    decoded = _games_by_sport(raw_files, problems, report)
    achievements = _achievements_by_sport(raw_files, problems)
    seen_pages: dict[int, Sport] = {}
    for sport, games in decoded.items():
        if len(games) != _count_rows(raw_files, sport):
            problems.append(f"{sport.value}: decoded game count differs from the raw rows")
        for game in games:
            if game.page_id in seen_pages:
                problems.append(f"{game.page_id}: _pageID appears twice")
            seen_pages[game.page_id] = sport
    if problems:
        raise BuildError(problems)

    # Phase 1: drafts of every referenced entity, games taken in a fixed order.
    seasons: set[str] = set()
    venue_names: dict[str, tuple[int, str]] = {}  # match_key -> (priority, name)
    teams: dict[Sport, dict[str, _TeamDraft]] = {sport: {} for sport in SPORT_ORDER}
    competitions: dict[Sport, dict[str, _CompetitionDraft]] = {sport: {} for sport in SPORT_ORDER}
    for sport_index, sport in enumerate(SPORT_ORDER):
        opponent_lookup, venue_lookup, competition_lookup = lookups[sport]
        for game in sorted(decoded[sport], key=lambda g: (g.played_on, g.page_id)):
            seasons.add(game.season_label)

            team_key_ = match_key(game.opponent_name)
            if not team_key_:
                problems.append(f"{game.page_id}: empty opponent name")
            elif team_key_ not in teams[sport]:
                row = opponent_lookup.unique(team_key_)
                if row is None:
                    teams[sport][team_key_] = _TeamDraft(game.opponent_name, None, None)
                else:
                    teams[sport][team_key_] = _TeamDraft(
                        _text(row.get("OriginalName")) or game.opponent_name,
                        _text(row.get("Country")),
                        _text(row.get("CanonicalName")),
                    )

            comp_key = match_key(game.competition_name)
            if not comp_key:
                problems.append(f"{game.page_id}: empty competition name")
            elif comp_key not in competitions[sport]:
                row = competition_lookup.unique(comp_key)
                if row is None:  # e.g. friendlies: no Competitions row
                    competitions[sport][comp_key] = _CompetitionDraft(
                        game.competition_name, None, (False, False, False, False), False
                    )
                else:
                    competitions[sport][comp_key] = _lookup_draft(
                        row, game.competition_name, problems
                    )

            if game.venue_name is not None:
                venue_key_ = match_key(game.venue_name)
                row = venue_lookup.unique(venue_key_)
                looked_up = _text(row.get("OriginalName")) if row is not None else None
                # A lookup name beats a game's value; earlier sports win ties.
                priority = sport_index if looked_up else len(SPORT_ORDER) + sport_index
                name = looked_up or game.venue_name
                if venue_key_ not in venue_names or priority < venue_names[venue_key_][0]:
                    venue_names[venue_key_] = (priority, name)
        _check_achievements(
            sport,
            achievements[sport],
            {game.season_label for game in decoded[sport]},
            competition_lookup,
            competitions[sport],
            problems,
        )
    if problems:
        raise BuildError(problems)

    # Phase 2: IDs, one space for everything.
    registry = IdRegistry.load(data_dir / "ids.json")
    keys = [season_key(label) for label in seasons]
    keys += [venue_key(k) for k in venue_names]
    for sport in SPORT_ORDER:
        keys += [team_key(sport, k) for k in teams[sport]]
        keys += [competition_key(sport, k) for k in competitions[sport]]
        keys += [game_key(g.page_id) for g in decoded[sport]]
    registry.assign(keys)

    # Phase 3: models, written in a fixed order.
    outputs: dict[str, Sequence[BaseModel]] = {}
    season_rows = [
        Season(id=registry.id_of(season_key(label)), label=label, start_year=int(label[:4]))
        for label in seasons
    ]
    outputs["seasons.json"] = sorted(season_rows, key=lambda r: r.id)
    outputs["venues.json"] = sorted(
        (Venue(id=registry.id_of(venue_key(k)), name=name) for k, (_, name) in venue_names.items()),
        key=lambda r: r.id,
    )
    for sport in SPORT_ORDER:
        outputs[f"{sport.value}/teams.json"] = sorted(
            (
                Team(
                    id=registry.id_of(team_key(sport, k)),
                    name=d.name,
                    country=d.country,
                    wiki_group=d.wiki_group,
                )
                for k, d in teams[sport].items()
            ),
            key=lambda r: r.id,
        )
        outputs[f"{sport.value}/competitions.json"] = sorted(
            (
                Competition(
                    id=registry.id_of(competition_key(sport, k)),
                    name=d.name,
                    current_name=d.current_name,
                    is_league=d.flags[0],
                    is_cup=d.flags[1],
                    is_international=d.flags[2],
                    is_official=d.flags[3],
                    shelf_rank=shelf.shelf_rank(sport, d.name) if d.looked_up else None,
                )
                for k, d in competitions[sport].items()
            ),
            key=lambda r: r.id,
        )
        outputs[f"{sport.value}/achievements.json"] = sorted(
            (
                Achievement(
                    season_id=registry.id_of(season_key(a.season_label)),
                    competition_id=registry.id_of(
                        competition_key(sport, match_key(a.competition_name))
                    ),
                    result=a.result,
                    wiki_page_id=a.page_id,
                    wiki_page_name=a.page_name,
                )
                for a in achievements[sport]
            ),
            key=lambda r: (r.season_id, r.competition_id),
        )
        per_season: dict[str, list[Game]] = defaultdict(list)
        for game in decoded[sport]:
            per_season[game.season_label].append(
                Game(
                    id=registry.id_of(game_key(game.page_id)),
                    season_id=registry.id_of(season_key(game.season_label)),
                    played_on=game.played_on,
                    kickoff=game.kickoff,
                    competition_id=registry.id_of(
                        competition_key(sport, match_key(game.competition_name))
                    ),
                    fixture=game.fixture,
                    opponent_id=registry.id_of(team_key(sport, match_key(game.opponent_name))),
                    home_away=game.home_away,
                    venue_id=(
                        registry.id_of(venue_key(match_key(game.venue_name)))
                        if game.venue_name is not None
                        else None
                    ),
                    crowd=game.crowd,
                    score_maccabi=game.score_maccabi,
                    score_opponent=game.score_opponent,
                    penalties=game.penalties,
                    awarded=game.awarded,
                    awarded_maccabi=game.awarded_maccabi,
                    awarded_opponent=game.awarded_opponent,
                    wiki_page_id=game.page_id,
                    wiki_page_name=game.page_name,
                )
            )
        for label, season_games in per_season.items():
            outputs[f"{sport.value}/games/{season_filename(label)}.json"] = sorted(
                season_games, key=lambda g: (g.played_on, g.id)
            )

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


def _check_achievements(
    sport: Sport,
    entries: Sequence[_AchievementDraft],
    game_seasons: set[str],
    competition_lookup: _Lookup,
    drafts: dict[str, _CompetitionDraft],
    problems: list[str],
) -> None:
    """Resolve each entry's competition (adding a draft when it has no games) and check D83.

    The competition's official flag decides whether an entry may be shown, so an entry with no
    unique lookup row (flag unknown) stops the build; it is never guessed as unofficial.
    """
    seen: set[tuple[str, str]] = set()
    for entry in entries:
        where = f"{sport.value} {entry.season_label} {entry.competition_name!r}"
        key = match_key(entry.competition_name)
        if entry.season_label not in game_seasons:
            problems.append(f"{where}: the season has no games in {sport.value}")
        if (entry.season_label, key) in seen:
            problems.append(f"{where}: the competition is listed twice in the season")
        seen.add((entry.season_label, key))
        draft = drafts.get(key)
        if draft is None:
            row = competition_lookup.unique(key)
            if row is not None:
                draft = drafts[key] = _lookup_draft(row, entry.competition_name, problems)
        if draft is None or not draft.looked_up:
            problems.append(
                f"{where}: no unique lookup row, so its official flag is unknown "
                "(add a lookup row on the wiki, or an alias)"
            )
        elif draft.flags[3] and shelf.shelf_rank(sport, draft.name) is None:
            problems.append(f"{where}: official, but not in SHELF_ORDER (rank it in shelf.py)")
    for draft in drafts.values():
        ranked = shelf.shelf_rank(sport, draft.name) is not None
        if draft.looked_up and not draft.flags[3] and ranked:
            problems.append(f"{sport.value} {draft.name!r}: in SHELF_ORDER, but not official")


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
    validate.run(data_dir)
    return report
