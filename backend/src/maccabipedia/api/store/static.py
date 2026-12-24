"""StaticStore: `data/static/` loaded once into memory (D65).

`load` runs `validate.check_files` first (manifest, format version and hashes; a `CheckError`
stops start-up), then parses each file with its dataset model, a file that does not fit its model
being a `CheckError` too, and builds the indexes. The row rules are `mp-data check`'s, run by the
build and CI, not at start (D112). After that it is read-only, so it is safe to share
across FastAPI's thread pool. Response models are built per request by `assemble.py`.
"""

import hashlib
from collections import defaultdict
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path
from typing import Self

from pydantic import BaseModel, ValidationError

from maccabipedia.api import assemble, boxscore, squad
from maccabipedia.api.assemble import Refs
from maccabipedia.api.boxscore import BoxscoreRows
from maccabipedia.api.schemas import (
    Achievement,
    GameDetail,
    Record,
    SeasonGames,
    SeasonSummary,
    SportSummary,
)
from maccabipedia.dataset import validate
from maccabipedia.dataset.validate_squad import HAS_SEASON_TEXT
from maccabipedia.domain import shelf
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Achievement as AchievementRow
from maccabipedia.domain.models import (
    BasketballLine,
    Competition,
    FootballEvent,
    Game,
    Lineup,
    Official,
    Period,
    Person,
    Profile,
    Season,
    SeasonCaptain,
    SeasonStaff,
    Team,
    Venue,
    VolleyballLine,
)
from maccabipedia.domain.season_slug import season_slug, season_years


def _name(path: Path) -> str:
    """The file's name as the check writes it: relative to the folder with ``manifest.json``."""
    static = next(parent for parent in path.parents if (parent / "manifest.json").exists())
    return path.relative_to(static).as_posix()


def _read[M: BaseModel](path: Path, model: type[M]) -> list[M]:
    """One file's rows; a missing file or one that does not fit its model stops start-up."""
    if not path.exists():
        raise validate.CheckError([f"{_name(path)}: file is missing (run `mp-data build`)"])
    try:
        return validate.read_rows(path, model)
    except ValidationError as error:
        first = error.errors()[0]
        where = ", ".join(
            f"{'row' if index == 0 else 'field'} {part}" for index, part in enumerate(first["loc"])
        )
        raise validate.CheckError(
            [
                f"{_name(path)}: {error.error_count()} invalid value(s), the first"
                f"{' at ' + where if where else ''}: {first['msg']} (run `mp-data build`)"
            ]
        ) from None


def _read_all[M: BaseModel](folder: Path, model: type[M]) -> list[M]:
    """Every season file of a table folder (none when the sport has no such table)."""
    rows: list[M] = []
    for path in sorted(folder.glob("*.json")) if folder.exists() else []:
        rows.extend(_read(path, model))
    return rows


def _read_season_text[M: BaseModel](path: Path, model: type[M], sport: Sport) -> list[M]:
    """A single-file table that only some sports have (football has no captains or staff)."""
    return _read(path, model) if sport in HAS_SEASON_TEXT else []


def _read_officials(folder: Path) -> dict[int, list[Official]]:
    """The head coaches by game: games with no lineup have them too."""
    officials: dict[int, list[Official]] = defaultdict(list)
    for official in _read_all(folder / "officials", Official):
        officials[official.game_id].append(official)
    return officials


def _read_boxes(
    folder: Path, sport: Sport, officials: Mapping[int, list[Official]]
) -> dict[int, BoxscoreRows]:
    """One `BoxscoreRows` per game that has player rows (rows keep the files' order)."""
    lineups: dict[int, list[Lineup]] = defaultdict(list)
    for lineup in _read_all(folder / "lineups", Lineup):
        lineups[lineup.game_id].append(lineup)
    events: dict[int, list[FootballEvent]] = defaultdict(list)
    for event in _read_all(folder / "events", FootballEvent):
        events[event.game_id].append(event)
    basketball: dict[int, dict[int, BasketballLine]] = defaultdict(dict)
    volleyball: dict[int, dict[int, VolleyballLine]] = defaultdict(dict)
    if sport is Sport.BASKETBALL:
        for stat in _read_all(folder / "player_lines", BasketballLine):
            basketball[stat.game_id][stat.line] = stat
    elif sport is Sport.VOLLEYBALL:
        for points in _read_all(folder / "player_lines", VolleyballLine):
            volleyball[points.game_id][points.line] = points
    periods: dict[int, list[Period]] = defaultdict(list)
    for period in _read_all(folder / "periods", Period):
        periods[period.game_id].append(period)
    return {
        game_id: BoxscoreRows(
            lineups=rows,
            events=events.get(game_id, []),
            basketball=basketball.get(game_id, {}),
            volleyball=volleyball.get(game_id, {}),
            periods=periods.get(game_id, []),
            officials=officials.get(game_id, []),
        )
        for game_id, rows in lineups.items()
    }


@dataclass(frozen=True)
class _SportData:
    refs: Refs
    games: list[Game]  # sorted by (played_on, id), the whole sport
    position: dict[int, int]  # game id -> index in `games`
    by_season: dict[str, list[Game]]  # season slug -> games (same order)
    records: dict[str, Record]  # season slug -> record (official games only)
    shelves: dict[str, list[Achievement]]  # season slug -> shelf (official, by rank)
    seasons: list[Season]  # seasons with games or a shown title, by first then last year
    by_slug: dict[str, Season]  # season slug -> season (every season, not only the listed)
    boxes: dict[int, BoxscoreRows]  # game id -> its boxscore rows (games with player rows)
    officials: dict[int, list[Official]]  # game id -> head coaches (games with no lineup too)
    profiles: dict[int, Profile]  # person id -> profile
    captains: dict[str, set[int]]  # season slug -> the season page's captains (person ids)
    staff: dict[str, list[SeasonStaff]]  # season slug -> the season page's staff


class StaticStore:
    def __init__(
        self,
        seasons: dict[int, Season],
        people: dict[int, Person],
        data: dict[Sport, _SportData],
        data_version: str,
    ) -> None:
        self._seasons = seasons
        self._people = people
        self._data = data
        self._data_version = data_version

    @classmethod
    def load(cls, data_dir: Path) -> Self:
        validate.check_files(data_dir)  # raises CheckError with every problem
        static = data_dir / "static"
        data_version = hashlib.sha256((static / "manifest.json").read_bytes()).hexdigest()
        seasons = _read(static / "seasons.json", Season)
        season_by_id = {season.id: season for season in seasons}
        venues = {venue.id: venue for venue in _read(static / "venues.json", Venue)}
        people = {person.id: person for person in _read(static / "people.json", Person)}

        data: dict[Sport, _SportData] = {}
        for sport in Sport:
            folder = static / sport.value
            refs = Refs(
                seasons=season_by_id,
                teams={team.id: team for team in _read(folder / "teams.json", Team)},
                competitions={
                    comp.id: comp for comp in _read(folder / "competitions.json", Competition)
                },
                venues=venues,
            )
            games: list[Game] = []
            for path in sorted((folder / "games").glob("*.json")):
                games.extend(_read(path, Game))
            games.sort(key=lambda game: (game.played_on, game.id))
            by_season: dict[str, list[Game]] = {}
            for game in games:
                slug = season_slug(season_by_id[game.season_id].label)
                by_season.setdefault(slug, []).append(game)
            shelf_rows: dict[str, list[AchievementRow]] = {}
            for row in _read(folder / "achievements.json", AchievementRow):
                slug = season_slug(season_by_id[row.season_id].label)
                shelf_rows.setdefault(slug, []).append(row)
            slug_season = {season_slug(season.label): season for season in seasons}
            shelves = {
                slug: shown
                for slug, rows in shelf_rows.items()
                if (
                    shown := [
                        assemble.achievement(row, refs)
                        for row in shelf.season_shelf(rows, refs.competitions)
                    ]
                )
            }
            # a season with no games but a shown title is kept (D100): zero record, no games
            listed = set(by_season) | set(shelves)
            officials = _read_officials(folder)
            captains: dict[str, set[int]] = defaultdict(set)
            for captain in _read_season_text(folder / "season_captains.json", SeasonCaptain, sport):
                captains[season_slug(season_by_id[captain.season_id].label)].add(captain.person_id)
            staff: dict[str, list[SeasonStaff]] = defaultdict(list)
            for member in _read_season_text(folder / "season_staff.json", SeasonStaff, sport):
                staff[season_slug(season_by_id[member.season_id].label)].append(member)
            data[sport] = _SportData(
                refs=refs,
                games=games,
                position={game.id: index for index, game in enumerate(games)},
                by_season=by_season,
                records={
                    slug: assemble.season_record(by_season.get(slug, []), sport, refs)
                    for slug in listed
                },
                shelves=shelves,
                seasons=sorted(
                    (slug_season[slug] for slug in listed),
                    key=lambda s: season_years(s.label),
                ),
                by_slug=slug_season,
                boxes=_read_boxes(folder, sport, officials),
                officials=officials,
                profiles={
                    profile.person_id: profile
                    for profile in _read(folder / "profiles.json", Profile)
                },
                captains=dict(captains),
                staff=dict(staff),
            )
        return cls(season_by_id, people, data, data_version)

    def data_version(self) -> str:
        return self._data_version

    def sports(self) -> list[SportSummary]:
        return [
            SportSummary(
                sport=sport,
                season_count=len(self._data[sport].seasons),
                game_count=len(self._data[sport].games),
            )
            for sport in Sport
        ]

    def seasons(self, sport: Sport) -> list[SeasonSummary]:
        data = self._data[sport]
        return [
            SeasonSummary(
                season=assemble.season_ref(season),
                record=data.records[season_slug(season.label)],
            )
            for season in data.seasons
        ]

    def season_games(self, sport: Sport, season_slug: str) -> SeasonGames | None:
        data = self._data[sport]
        season = data.by_slug.get(season_slug)
        if season is None or season_slug not in data.records:
            return None
        rows = data.by_season.get(season_slug, [])
        return SeasonGames(
            sport=sport,
            season=assemble.season_ref(season),
            record=data.records[season_slug],
            achievements=data.shelves.get(season_slug, []),
            games=[assemble.game_summary(game, sport, data.refs) for game in rows],
            squad=squad.build_squad(
                sport,
                [game for game in rows if data.refs.competitions[game.competition_id].is_official],
                data.boxes,
                data.officials,
                data.profiles,
                data.captains.get(season_slug, set()),
                data.staff.get(season_slug, []),
                self._people,
            ),
        )

    def game(self, sport: Sport, game_id: int) -> GameDetail | None:
        data = self._data[sport]
        index = data.position.get(game_id)
        if index is None:
            return None
        previous = data.games[index - 1] if index > 0 else None
        following = data.games[index + 1] if index + 1 < len(data.games) else None
        game = data.games[index]
        rows = data.boxes.get(game.id)
        played = (
            None
            if game.score_maccabi is None or game.score_opponent is None
            else (game.score_maccabi, game.score_opponent)
        )
        box = (
            None
            if rows is None
            else boxscore.boxscore(
                sport, rows, data.refs.teams[game.opponent_id].name, played, self._people
            )
        )
        return assemble.game_detail(game, sport, data.refs, previous, following, box)
