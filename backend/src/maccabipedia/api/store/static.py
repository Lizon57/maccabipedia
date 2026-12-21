"""StaticStore: `data/static/` loaded once into memory (D65).

`load` runs `validate.check` first (a `CheckError` stops start-up), then parses each file with
its dataset model and builds the indexes. After that it is read-only, so it is safe to share
across FastAPI's thread pool. Response models are built per request by `assemble.py`.
"""

import hashlib
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Self

from pydantic import BaseModel, TypeAdapter

from maccabipedia.api import assemble
from maccabipedia.api.assemble import Refs
from maccabipedia.api.schemas import (
    SEASON_SLUG_PATTERN,
    Achievement,
    GameDetail,
    Record,
    SeasonGames,
    SeasonSummary,
    SportSummary,
)
from maccabipedia.dataset import shelf, validate
from maccabipedia.dataset.enums import Sport
from maccabipedia.dataset.models import Achievement as AchievementRow
from maccabipedia.dataset.models import Competition, Game, Season, Team, Venue


def _read[M: BaseModel](path: Path, model: type[M]) -> list[M]:
    return TypeAdapter(list[model]).validate_json(path.read_bytes())  # type: ignore[valid-type]


@dataclass(frozen=True)
class _SportData:
    refs: Refs
    games: list[Game]  # sorted by (played_on, id), the whole sport
    position: dict[int, int]  # game id -> index in `games`
    by_season: dict[str, list[Game]]  # season slug -> games (same order)
    records: dict[str, Record]  # season slug -> record (official games only)
    shelves: dict[str, list[Achievement]]  # season slug -> shelf (official, by rank)
    seasons: list[Season]  # seasons with games, by start_year


class StaticStore:
    def __init__(
        self, seasons: dict[int, Season], data: dict[Sport, _SportData], data_version: str
    ) -> None:
        self._seasons = seasons
        self._data = data
        self._data_version = data_version

    @classmethod
    def load(cls, data_dir: Path) -> Self:
        validate.check(data_dir)  # raises CheckError with every problem
        static = data_dir / "static"
        data_version = hashlib.sha256((static / "manifest.json").read_bytes()).hexdigest()
        seasons = _read(static / "seasons.json", Season)
        for season in seasons:
            slug = assemble.season_slug(season.label)
            if not re.fullmatch(SEASON_SLUG_PATTERN, slug):
                raise ValueError(
                    f"season {season.id}: label {season.label!r} has an unknown shape "
                    f"(slug {slug!r} does not match {SEASON_SLUG_PATTERN})"
                )
        season_by_id = {season.id: season for season in seasons}
        venues = {venue.id: venue for venue in _read(static / "venues.json", Venue)}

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
                slug = assemble.season_slug(season_by_id[game.season_id].label)
                by_season.setdefault(slug, []).append(game)
            shelves: dict[str, list[AchievementRow]] = {}
            for row in _read(folder / "achievements.json", AchievementRow):
                slug = assemble.season_slug(season_by_id[row.season_id].label)
                shelves.setdefault(slug, []).append(row)
            slug_season = {assemble.season_slug(season.label): season for season in seasons}
            data[sport] = _SportData(
                refs=refs,
                games=games,
                position={game.id: index for index, game in enumerate(games)},
                by_season=by_season,
                records={
                    slug: assemble.season_record(rows, sport, refs)
                    for slug, rows in by_season.items()
                },
                shelves={
                    slug: [
                        assemble.achievement(row, refs)
                        for row in shelf.season_shelf(rows, refs.competitions)
                    ]
                    for slug, rows in shelves.items()
                },
                seasons=sorted(
                    (slug_season[slug] for slug in by_season), key=lambda s: s.start_year
                ),
            )
        return cls(season_by_id, data, data_version)

    def data_version(self) -> str:
        return self._data_version

    def sports(self) -> list[SportSummary]:
        return [
            SportSummary(
                sport=sport,
                season_count=len(self._data[sport].by_season),
                game_count=len(self._data[sport].games),
            )
            for sport in Sport
        ]

    def seasons(self, sport: Sport) -> list[SeasonSummary]:
        data = self._data[sport]
        return [
            SeasonSummary(
                season=assemble.season_ref(season),
                record=data.records[assemble.season_slug(season.label)],
            )
            for season in data.seasons
        ]

    def season_games(self, sport: Sport, season_slug: str) -> SeasonGames | None:
        data = self._data[sport]
        rows = data.by_season.get(season_slug)
        if rows is None:
            return None
        return SeasonGames(
            sport=sport,
            season=assemble.season_ref(self._seasons[rows[0].season_id]),
            record=data.records[season_slug],
            achievements=data.shelves.get(season_slug, []),
            games=[assemble.game_summary(game, sport, data.refs) for game in rows],
        )

    def game(self, sport: Sport, game_id: int) -> GameDetail | None:
        data = self._data[sport]
        index = data.position.get(game_id)
        if index is None:
            return None
        previous = data.games[index - 1] if index > 0 else None
        following = data.games[index + 1] if index + 1 < len(data.games) else None
        return assemble.game_detail(data.games[index], sport, data.refs, previous, following)
