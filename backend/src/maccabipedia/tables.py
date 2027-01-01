"""The one list of the static tables: the file names, the model of the rows, which sports have
the table and whether it is one file or one per season. The build, ``mp-data check`` and the API
read and write through it; a new table is one more entry in ``TABLES``."""

from collections.abc import Collection
from dataclasses import dataclass
from pathlib import Path

from pydantic import BaseModel, ValidationError

from maccabipedia.domain.enums import HAS_SEASON_TEXT, Sport
from maccabipedia.domain.models import (
    Achievement,
    BasketballLine,
    Competition,
    FootballEvent,
    Game,
    Item,
    LibraryItem,
    Lineup,
    Official,
    Period,
    Person,
    PlayerAlbum,
    Profile,
    Season,
    SeasonArticle,
    SeasonCaptain,
    SeasonStaff,
    SeasonTable,
    Song,
    SquadListEntry,
    Team,
    Venue,
    VolleyballLine,
)
from maccabipedia.static_files import CheckError, check_manifest, read_rows

# Basketball and volleyball games are divided into periods, and their players have stat lines.
_HALL_SPORTS = (Sport.BASKETBALL, Sport.VOLLEYBALL)


@dataclass(frozen=True)
class Table[M: BaseModel]:
    """``<name>.json``, or ``<name>/<season>.json`` when ``per_season``; under the sport's folder
    unless the table is shared by the sports (``sports`` is empty)."""

    name: str
    model: type[M]
    sports: tuple[Sport, ...] = tuple(Sport)
    per_season: bool = False


SEASONS = Table("seasons", Season, sports=())
VENUES = Table("venues", Venue, sports=())
PEOPLE = Table("people", Person, sports=())

TEAMS = Table("teams", Team)
COMPETITIONS = Table("competitions", Competition)
ACHIEVEMENTS = Table("achievements", Achievement)
PROFILES = Table("profiles", Profile)
CURRENT_SQUAD = Table("current_squad", SquadListEntry)
SEASON_CAPTAINS = Table("season_captains", SeasonCaptain, sports=HAS_SEASON_TEXT)
SEASON_STAFF = Table("season_staff", SeasonStaff, sports=HAS_SEASON_TEXT)
SEASON_ARTICLES = Table("season_articles", SeasonArticle, sports=HAS_SEASON_TEXT)
SEASON_TABLES = Table("season_tables", SeasonTable)
SONGS = Table("songs", Song)
ITEMS = Table("items", Item)
ALBUMS = Table("albums", PlayerAlbum)
LIBRARY = Table("library", LibraryItem)

GAMES = Table("games", Game, per_season=True)
LINEUPS = Table("lineups", Lineup, per_season=True)
OFFICIALS = Table("officials", Official, per_season=True)
EVENTS = Table("events", FootballEvent, sports=(Sport.FOOTBALL,), per_season=True)
BASKETBALL_LINES = Table(
    "player_lines", BasketballLine, sports=(Sport.BASKETBALL,), per_season=True
)
VOLLEYBALL_LINES = Table(
    "player_lines", VolleyballLine, sports=(Sport.VOLLEYBALL,), per_season=True
)
PERIODS = Table("periods", Period, sports=_HALL_SPORTS, per_season=True)

TABLES: tuple[Table[BaseModel], ...] = (
    SEASONS,
    VENUES,
    PEOPLE,
    TEAMS,
    COMPETITIONS,
    ACHIEVEMENTS,
    PROFILES,
    CURRENT_SQUAD,
    SEASON_CAPTAINS,
    SEASON_STAFF,
    SEASON_ARTICLES,
    SEASON_TABLES,
    SONGS,
    ITEMS,
    ALBUMS,
    LIBRARY,
    GAMES,
    LINEUPS,
    OFFICIALS,
    EVENTS,
    BASKETBALL_LINES,
    VOLLEYBALL_LINES,
    PERIODS,
)


def file_name[M: BaseModel](
    table: Table[M], sport: Sport | None = None, season: str | None = None
) -> str:
    """The file's name inside ``static/``, as ``manifest.json`` lists it. ``sport`` is None only
    for a shared table, ``season`` (the season's slug) is given only for a per-season one."""
    wrong_sport = sport not in table.sports if table.sports else sport is not None
    if wrong_sport or (season is None) == table.per_season:
        raise ValueError(f"table {table.name}: wrong sport or season ({sport}, {season})")
    folder = "" if sport is None else f"{sport.value}/"
    return f"{folder}{table.name}{'' if season is None else '/' + season}.json"


def table_path[M: BaseModel](
    static: Path, table: Table[M], sport: Sport | None = None, season: str | None = None
) -> Path:
    return static / file_name(table, sport, season)


def season_paths[M: BaseModel](static: Path, table: Table[M], sport: Sport) -> list[Path]:
    """The season files a per-season table has on disk, in name order."""
    folder = static / sport.value / table.name
    return sorted(folder.glob("*.json")) if folder.exists() else []


def _read_file[M: BaseModel](static: Path, path: Path, model: type[M]) -> list[M]:
    name = path.relative_to(static).as_posix()
    if not path.exists():
        raise CheckError([f"{name}: file is missing (run `mp-data build`)"])
    try:
        return read_rows(path, model)
    except ValidationError as error:
        first = error.errors()[0]
        where = ", ".join(
            f"{'row' if index == 0 else 'field'} {part}" for index, part in enumerate(first["loc"])
        )
        raise CheckError(
            [
                f"{name}: {error.error_count()} invalid value(s), the first"
                f"{' at ' + where if where else ''}: {first['msg']} (run `mp-data build`)"
            ]
        ) from None


def read_table[M: BaseModel](static: Path, table: Table[M], sport: Sport | None = None) -> list[M]:
    """The table's rows, a per-season table's files one after the other; none for a sport that
    does not have the table. A missing file or a row that does not fit is a ``CheckError``."""
    if sport is not None and sport not in table.sports:
        return []
    if not table.per_season:
        return _read_file(static, table_path(static, table, sport), table.model)
    assert sport is not None, f"table {table.name} is read per sport"
    return [
        row
        for path in season_paths(static, table, sport)
        for row in _read_file(static, path, table.model)
    ]


def check_names(names: Collection[str]) -> list[str]:
    """What is wrong with the manifest's file list: a single file that is not there, a season
    table with no file at all, a file that no table names."""
    problems: list[str] = []
    unclaimed = set(names)
    for table in TABLES:
        sports: tuple[Sport | None, ...] = table.sports or (None,)
        for sport in sports:
            if table.per_season:
                assert sport is not None
                prefix = f"{sport.value}/{table.name}/"
                found = {
                    name
                    for name in unclaimed
                    if name.startswith(prefix)
                    and name.endswith(".json")
                    and "/" not in name.removeprefix(prefix)
                }
                if not found:
                    problems.append(f"{prefix}: no season file (run `mp-data build`)")
                unclaimed -= found
                continue
            name = file_name(table, sport)
            if name not in unclaimed:
                problems.append(f"{name}: file is missing (run `mp-data build`)")
            unclaimed.discard(name)
    problems += [f"{name}: no table has this file" for name in sorted(unclaimed)]
    return problems


def check_files(data_dir: Path) -> None:
    """The cheap part of ``check``, run at API start: no row is read; raises ``CheckError``."""
    problems: list[str] = []
    manifest = check_manifest(data_dir / "static", problems)
    problems += check_names(manifest.get("file_sha256", {}))
    if problems:
        raise CheckError(problems)
