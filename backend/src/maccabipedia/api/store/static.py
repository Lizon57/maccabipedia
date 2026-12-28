"""StaticStore: `data/static/` loaded once into memory (D65).

`load` runs `check_files` first (manifest, format version and hashes; a `CheckError`
stops start-up), then parses each file with its dataset model, a file that does not fit its model
being a `CheckError` too, and builds the indexes. The row rules are `mp-data check`'s, run by the
build and CI, not at start (D112). After that it is read-only, so it is safe to share across
FastAPI's thread pool. It answers with rows only: the page files (`api/site.py`, `season.py`,
`game.py`, `player.py`, `song.py`) turn them into answers, and `RecordStore` calls them.
"""

import hashlib
from collections import defaultdict
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path
from typing import Self

from pydantic import BaseModel, ValidationError

from maccabipedia.api import collectibles, opponent, player, players, site, song
from maccabipedia.api.assemble import Refs
from maccabipedia.api.game import GameRows
from maccabipedia.api.opponent import OpponentRows
from maccabipedia.api.player import PlayerRows
from maccabipedia.api.players import SportPlayers
from maccabipedia.api.schemas.common import Collectibles
from maccabipedia.api.season import SeasonRows
from maccabipedia.api.site import SportRows
from maccabipedia.api.song import SongIndex
from maccabipedia.api.store.base import RecordStore
from maccabipedia.domain.appearances import Found, appearances
from maccabipedia.domain.enums import HAS_SEASON_TEXT, Sport
from maccabipedia.domain.known import BoxscoreRows
from maccabipedia.domain.models import (
    Achievement,
    BasketballLine,
    Competition,
    FootballEvent,
    Game,
    Item,
    Lineup,
    Official,
    Period,
    Person,
    PlayerAlbum,
    Profile,
    Season,
    SeasonCaptain,
    SeasonStaff,
    SeasonTable,
    Song,
    SquadListEntry,
    Team,
    Venue,
    VolleyballLine,
)
from maccabipedia.domain.season_slug import season_slug
from maccabipedia.static_files import CheckError, check_files, read_rows


def _name(path: Path) -> str:
    """The file's name as the check writes it: relative to the folder with ``manifest.json``."""
    static = next(parent for parent in path.parents if (parent / "manifest.json").exists())
    return path.relative_to(static).as_posix()


def _read[M: BaseModel](path: Path, model: type[M]) -> list[M]:
    """One file's rows; a missing file or one that does not fit its model stops start-up."""
    if not path.exists():
        raise CheckError([f"{_name(path)}: file is missing (run `mp-data build`)"])
    try:
        return read_rows(path, model)
    except ValidationError as error:
        first = error.errors()[0]
        where = ", ".join(
            f"{'row' if index == 0 else 'field'} {part}" for index, part in enumerate(first["loc"])
        )
        raise CheckError(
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


def _read_periods(folder: Path) -> dict[int, list[Period]]:
    """The period scores by game: games with no lineup have them too."""
    periods: dict[int, list[Period]] = defaultdict(list)
    for period in _read_all(folder / "periods", Period):
        periods[period.game_id].append(period)
    return periods


def _read_boxes(
    folder: Path,
    sport: Sport,
    officials: Mapping[int, list[Official]],
    periods: Mapping[int, list[Period]],
    season_start: Mapping[int, int],
) -> dict[int, BoxscoreRows]:
    """One `BoxscoreRows` per game that has player rows (rows keep the files' order).
    ``season_start``: game ID -> the start year of its season."""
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
    return {
        game_id: BoxscoreRows(
            lineups=rows,
            events=events.get(game_id, []),
            basketball=basketball.get(game_id, {}),
            volleyball=volleyball.get(game_id, {}),
            periods=periods.get(game_id, []),
            officials=officials.get(game_id, []),
            season_start=season_start.get(game_id),
        )
        for game_id, rows in lineups.items()
    }


@dataclass(frozen=True)
class _SportData:
    refs: Refs
    games: list[Game]  # sorted by (played_on, id), the whole sport
    position: dict[int, int]  # game id -> index in `games`
    by_season: dict[int, list[Game]]  # season id -> games (same order)
    seasons: list[Season]  # the listed seasons, oldest first
    achievements: dict[int, list[Achievement]]  # season id -> the season page's title rows
    boxes: dict[int, BoxscoreRows]  # game id -> its boxscore rows (games with player rows)
    found: Found  # the appearances of the official games with player rows, worked out here once
    officials: dict[int, list[Official]]  # game id -> head coaches (games with no lineup too)
    periods: dict[int, list[Period]]  # game id -> period scores (games with no lineup too)
    profiles: dict[int, Profile]  # person id -> profile
    captains: dict[int, set[int]]  # season id -> the season page's captains (person ids)
    staff: dict[int, list[SeasonStaff]]  # season id -> the season page's staff
    tables: dict[int, list[SeasonTable]]  # season id -> its league tables, in `order`
    collectibles: dict[int, Collectibles]  # season id -> its items (T57); none: no entry
    opponents: dict[int, OpponentRows]  # group ID -> the club's page rows (clubs with a page)
    albums: dict[int, PlayerAlbum]  # person id -> his sticker and photo numbers (T51)
    careers: player.Careers  # who has a page, and the games of each
    view: player.SportView  # what a player page reads
    sums: dict[int, players.PlayerSums]  # per player, for the players portal (T44)
    squad: list[SquadListEntry]  # the wiki's current squad
    rows: SportRows  # what the site-wide answers read


class StaticStore(RecordStore):
    def __init__(
        self,
        seasons: dict[int, Season],
        people: dict[int, Person],
        data: dict[Sport, _SportData],
        data_version: str,
        songs: SongIndex,
    ) -> None:
        self._songs = songs
        self._seasons = seasons
        self._by_slug = {season_slug(season.label): season for season in seasons.values()}
        self._people = people
        self._data = data
        self._data_version = data_version

    @classmethod
    def load(cls, data_dir: Path) -> Self:
        check_files(data_dir)  # raises CheckError with every problem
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
            by_season: dict[int, list[Game]] = defaultdict(list)
            for game in games:
                by_season[game.season_id].append(game)
            rows = _read(folder / "achievements.json", Achievement)
            achievements: dict[int, list[Achievement]] = defaultdict(list)
            for row in rows:
                achievements[row.season_id].append(row)
            listed = site.listed_seasons(seasons, games, rows, refs.competitions)
            officials = _read_officials(folder)
            captains: dict[int, set[int]] = defaultdict(set)
            for captain in _read_season_text(folder / "season_captains.json", SeasonCaptain, sport):
                captains[captain.season_id].add(captain.person_id)
            staff: dict[int, list[SeasonStaff]] = defaultdict(list)
            for member in _read_season_text(folder / "season_staff.json", SeasonStaff, sport):
                staff[member.season_id].append(member)
            tables: dict[int, list[SeasonTable]] = defaultdict(list)
            for table in _read(folder / "season_tables.json", SeasonTable):
                tables[table.season_id].append(table)
            periods = _read_periods(folder)
            start_of = {season.id: season.start_year for season in seasons}
            boxes = _read_boxes(
                folder, sport, officials, periods, {g.id: start_of[g.season_id] for g in games}
            )
            profiles = {
                profile.person_id: profile for profile in _read(folder / "profiles.json", Profile)
            }
            found = {
                game.id: appearances(sport, game, boxes[game.id])
                for game in games
                if game.id in boxes and refs.competitions[game.competition_id].is_official
            }
            careers = player.sport_careers(sport, games, boxes, found, refs, people)
            albums = {
                album.person_id: album for album in _read(folder / "albums.json", PlayerAlbum)
            }
            items = _read(folder / "items.json", Item)
            opponents = opponent.club_index(
                sport,
                refs,
                games,
                boxes,
                found,
                people,
                careers.pages,
                collectibles.by_club(items, {game.id: game for game in games}, refs),
            )
            data[sport] = _SportData(
                refs=refs,
                games=games,
                position={game.id: index for index, game in enumerate(games)},
                by_season=dict(by_season),
                seasons=listed,
                achievements=dict(achievements),
                boxes=boxes,
                found=found,
                officials=officials,
                periods=periods,
                profiles=profiles,
                captains=dict(captains),
                staff=dict(staff),
                tables=dict(tables),
                collectibles=collectibles.by_season(items),
                opponents=opponents,
                albums=albums,
                careers=careers,
                sums=players.sport_sums(
                    sport, careers.games, found, refs, careers.pages, achievements
                ),
                squad=_read(folder / "current_squad.json", SquadListEntry),
                view=player.SportView(
                    refs=refs,
                    found=found,
                    profiles=profiles,
                    known_seasons=careers.known_seasons,
                    shelves=dict(achievements),
                    captains={
                        season_slug(season_by_id[season_id].label): ids
                        for season_id, ids in captains.items()
                    },
                    pages=careers.pages,
                ),
                rows=SportRows(
                    sport=sport,
                    refs=refs,
                    seasons=listed,
                    games=games,
                    pages=careers.pages,
                    opponents=opponents.keys(),
                    achievements=rows,
                ),
            )
        index = song.build_index(
            {sport: _read(static / sport.value / "songs.json", Song) for sport in Sport},
            {sport: sport_data.seasons for sport, sport_data in data.items()},
            {sport: sport_data.games for sport, sport_data in data.items()},
            {
                sport: [people[person_id] for person_id in sport_data.careers.pages]
                for sport, sport_data in data.items()
            },
        )
        return cls(season_by_id, people, data, data_version, index)

    def data_version(self) -> str:
        return self._data_version

    def sport_rows(self, sport: Sport) -> SportRows:
        return self._data[sport].rows

    def season_rows(self, sport: Sport, season_slug: str) -> SeasonRows | None:
        season = self._by_slug.get(season_slug)
        if season is None:
            return None
        data = self._data[sport]
        return SeasonRows(
            sport=sport,
            refs=data.refs,
            season=season,
            listed=data.seasons,
            games=data.by_season.get(season.id, []),
            achievements=data.achievements.get(season.id, []),
            boxes=data.boxes,
            found=data.found,
            officials=data.officials,
            periods=data.periods,
            profiles=data.profiles,
            captains=data.captains.get(season.id, set()),
            staff=data.staff.get(season.id, []),
            people=self._people,
            pages=data.careers.pages,
            song_count=self._songs.season_count(sport, season.label),
            tables=data.tables.get(season.id, []),
            collectibles=data.collectibles.get(season.id, collectibles.NONE),
            clubs=data.opponents.keys(),
        )

    def game_rows(self, sport: Sport, game_id: int) -> GameRows | None:
        data = self._data[sport]
        index = data.position.get(game_id)
        if index is None:
            return None
        return GameRows(
            sport=sport,
            refs=data.refs,
            game=data.games[index],
            previous=data.games[index - 1] if index > 0 else None,
            following=data.games[index + 1] if index + 1 < len(data.games) else None,
            box=data.boxes.get(game_id)
            or BoxscoreRows(
                lineups=[],
                periods=data.periods.get(game_id, []),
                officials=data.officials.get(game_id, []),
            ),
            people=self._people,
            pages=data.careers.pages,
            opponents=data.opponents.keys(),
        )

    def opponent_rows(self, sport: Sport, opponent_id: int) -> OpponentRows | None:
        return self._data[sport].opponents.get(opponent_id)

    def player_rows(self, sport: Sport, player_id: int) -> PlayerRows | None:
        data = self._data[sport]
        if player_id not in data.careers.pages:
            return None
        return PlayerRows(
            sport=sport,
            person=self._people[player_id],
            games=data.careers.games[player_id],
            view=data.view,
            songs=self._songs.player_songs(sport, player_id),
            album=data.albums.get(player_id),
        )

    def sport_players(self, sport: Sport) -> SportPlayers:
        data = self._data[sport]
        season = data.seasons[-1]
        return SportPlayers(
            sport=sport,
            refs=data.refs,
            people=self._people,
            profiles=data.profiles,
            pages=data.careers.pages,
            sums=data.sums,
            known_seasons=data.careers.known_seasons,
            season=season,
            games=data.games,
            season_games=data.by_season.get(season.id, []),
            found=data.found,
            officials=data.officials,
            squad=data.squad,
        )

    def song_index(self) -> SongIndex:
        return self._songs
