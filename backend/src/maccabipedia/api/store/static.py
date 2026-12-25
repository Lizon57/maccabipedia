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

from maccabipedia.api import assemble, boxscore, player, squad
from maccabipedia.api.assemble import Refs
from maccabipedia.api.schemas import (
    Achievement,
    GameDetail,
    Menu,
    MenuSport,
    PageList,
    PlayerPage,
    Record,
    SeasonGames,
    SeasonSummary,
    SongPage,
    SportPages,
    SportSummary,
)
from maccabipedia.api.song import SongIndex
from maccabipedia.dataset import validate
from maccabipedia.dataset.validate_squad import HAS_SEASON_TEXT
from maccabipedia.domain import appearances, career, shelf
from maccabipedia.domain import squad as squad_rules
from maccabipedia.domain.appearances import BoxscoreRows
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
    Song,
    Team,
    Venue,
    VolleyballLine,
)
from maccabipedia.domain.season_slug import season_slug, season_years
from maccabipedia.text.names import is_placeholder_name, match_key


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


def _players(
    sport: Sport,
    games: list[Game],
    boxes: Mapping[int, BoxscoreRows],
    refs: Refs,
    seasons: Mapping[int, Season],
    people: Mapping[int, Person],
) -> tuple[frozenset[int], dict[int, list[Game]], set[career.SeasonKey]]:
    """Who has a player page, the official games of every Maccabi person (date order), and the
    sport's known seasons (T29): those with an official game whose Maccabi lineup is full."""
    took_part: set[int] = set()
    player_games: dict[int, list[Game]] = defaultdict(list)
    partial: dict[career.SeasonKey, list[bool]] = defaultdict(list)
    for game in games:
        if not refs.competitions[game.competition_id].is_official:
            continue
        rows = boxes.get(game.id)
        lines = [] if rows is None else [line for line in rows.lineups if line.side == "maccabi"]
        partial[season_years(seasons[game.season_id].label)].append(
            squad_rules.lineup_is_partial(sport, len(lines))
        )
        if rows is None:
            continue
        for person_id in {line.person_id for line in lines}:
            player_games[person_id].append(game)
        took_part |= appearances.participants(sport, rows)
    pages = frozenset(
        person_id for person_id in took_part if not is_placeholder_name(people[person_id].name)
    )
    return pages, dict(player_games), career.known_seasons_of(partial)


def _song_index(
    static: Path, data: Mapping[Sport, _SportData], people: Mapping[int, Person]
) -> SongIndex:
    """The song rows of every sport with what links to: seasons that have a page, games, and
    the people who have a player page (a name two of them share is no link)."""
    songs = {sport: _read(static / sport.value / "songs.json", Song) for sport in Sport}
    seasons = {
        sport: {season.label: season_slug(season.label) for season in sport_data.seasons}
        for sport, sport_data in data.items()
    }
    games = [(sport, game) for sport, sport_data in data.items() for game in sport_data.games]
    players: dict[Sport, dict[str, int]] = {}
    for sport, sport_data in data.items():
        by_name: dict[str, int | None] = {}
        for person_id in sorted(sport_data.pages):
            key = match_key(people[person_id].name)
            by_name[key] = None if key in by_name else person_id
        players[sport] = {key: found for key, found in by_name.items() if found is not None}
    return SongIndex(songs, seasons, games, players)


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
    pages: frozenset[int]  # people with a player page: took part in an official game (T29)
    player_games: dict[int, list[Game]]  # person id -> official games with a Maccabi line of his
    view: player.SportView  # what a player page reads


class StaticStore:
    def __init__(
        self,
        seasons: dict[int, Season],
        people: dict[int, Person],
        data: dict[Sport, _SportData],
        data_version: str,
        player_sport: dict[int, Sport],
        songs: SongIndex,
    ) -> None:
        self._songs = songs
        self._seasons = seasons
        self._people = people
        self._data = data
        self._data_version = data_version
        self._player_sport = player_sport  # person id -> his sport, for everyone with a page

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
            shelf_ordered = {
                slug: shelf.season_shelf(rows, refs.competitions)
                for slug, rows in shelf_rows.items()
            }
            shelves = {
                slug: shown
                for slug, rows in shelf_ordered.items()
                if (shown := [assemble.achievement(row, refs) for row in rows])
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
            boxes = _read_boxes(folder, sport, officials)
            profiles = {
                profile.person_id: profile for profile in _read(folder / "profiles.json", Profile)
            }
            pages, player_games, known_seasons = _players(
                sport, games, boxes, refs, season_by_id, people
            )
            captains_by_slug = dict(captains)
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
                boxes=boxes,
                officials=officials,
                profiles=profiles,
                captains=captains_by_slug,
                staff=dict(staff),
                pages=pages,
                player_games=player_games,
                view=player.SportView(
                    refs=refs,
                    boxes=boxes,
                    profiles=profiles,
                    known_seasons=known_seasons,
                    shelves={rows[0].season_id: rows for rows in shelf_ordered.values() if rows},
                    captains=captains_by_slug,
                    pages=pages,
                ),
            )
        player_sport = {
            person: sport for sport, sport_data in data.items() for person in sport_data.pages
        }
        songs = _song_index(static, data, people)
        return cls(season_by_id, people, data, data_version, player_sport, songs)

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

    def menu(self) -> Menu:
        return Menu(
            sports=[
                MenuSport(
                    sport=sport,
                    seasons=[
                        assemble.season_ref(s) for s in reversed(self._data[sport].seasons[-4:])
                    ],
                )
                for sport in Sport
            ]
        )

    def pages(self) -> PageList:
        return PageList(
            sports=[
                SportPages(
                    sport=sport,
                    seasons=[season_slug(season.label) for season in self._data[sport].seasons],
                    games=[game.id for game in self._data[sport].games],
                )
                for sport in Sport
            ],
            players=sorted(self._player_sport),
            songs=self._songs.ids(),
        )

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
        index = data.seasons.index(season)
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
                data.pages,
            ),
            previous=assemble.season_ref(data.seasons[index - 1]) if index > 0 else None,
            next=(
                assemble.season_ref(data.seasons[index + 1])
                if index + 1 < len(data.seasons)
                else None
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
                sport,
                rows,
                data.refs.teams[game.opponent_id].name,
                played,
                self._people,
                data.pages,
            )
        )
        return assemble.game_detail(game, sport, data.refs, previous, following, box)

    def player(self, player_id: int) -> PlayerPage | None:
        sport = self._player_sport.get(player_id)
        if sport is None:
            return None
        data = self._data[sport]
        games = data.player_games[player_id]
        return player.build_player(
            sport,
            self._people[player_id],
            player.player_appearances(sport, player_id, games, data.boxes),
            data.view,
        )

    def song(self, song_id: int) -> SongPage | None:
        return self._songs.page(song_id)
