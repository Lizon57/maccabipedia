"""A coach's page (T135): the official games a head coach led -> the `CoachPage` response model.

Pure (D65). Which games are his is `domain/existence.coach_games`; periods, titles and the order
of rows are `domain/career.py`; his high points are `domain/moments.py`.
"""

from collections import defaultdict
from collections.abc import Collection, Mapping, Sequence
from dataclasses import dataclass

from maccabipedia.api.parts import assemble, games_list
from maccabipedia.api.parts.facts import SportFacts
from maccabipedia.api.parts.player_song import player_song
from maccabipedia.api.schemas.coach import (
    BestGame,
    BestStatName,
    CoachBasketball,
    CoachCompetition,
    CoachFootball,
    CoachKind,
    CoachMoment,
    CoachMomentKind,
    CoachOpponent,
    CoachPage,
    CoachPeriod,
    CoachSeason,
    CoachTotals,
    TeamSum,
)
from maccabipedia.api.schemas.common import GameList, LibraryRow, TeamRef
from maccabipedia.api.schemas.player import CareerSummary, PlayerAlbumCounts, TitleGroup
from maccabipedia.domain import career, moments, rules, shelf
from maccabipedia.domain.appearances import TeamGame, team_game
from maccabipedia.domain.enums import CompetitionKind, Sport
from maccabipedia.domain.known import is_enough
from maccabipedia.domain.models import Achievement, Competition, Game, Person, PlayerAlbum, Song
from maccabipedia.domain.season_slug import season_years

BEST_FROM = moments.COACH_STOPS_FROM  # best games, as the high points, from this many games
_MOMENT_NAMES: dict[moments.CoachMomentKind, CoachMomentKind] = {
    moments.CoachMomentKind.DEBUT: "debut",
    moments.CoachMomentKind.TITLE: "title",
    moments.CoachMomentKind.BIGGEST_WIN: "biggest_win",
    moments.CoachMomentKind.FIRST_WIN: "first_win",
    moments.CoachMomentKind.LAST: "last",
}
_FOOTBALL_STATS = ("assists", "yellow", "red")
_BASKETBALL_STATS = ("assists", "rebounds", "blocks", "steals", "turnovers", "fouls")
# The best games in the page's order: points for and against, then the box.
_BEST_STATS: tuple[BestStatName, ...] = (
    "scored",
    "conceded",
    "assists",
    "rebounds",
    "blocks",
    "steals",
    "turnovers",
)


@dataclass(frozen=True)
class CoachRows:
    """What one coach's page reads."""

    facts: SportFacts
    person: Person
    games: Sequence[Game]  # the official games he led, oldest first
    known_seasons: Collection[career.SeasonKey]  # seasons with a game of a known head coach
    latest_game_id: int  # the sport's latest official game with a known head coach
    shelves: Mapping[int, Sequence[Achievement]]  # season id -> its achievement rows
    songs: Sequence[Song]
    album: PlayerAlbum | None
    library: Sequence[LibraryRow]


def team_numbers(facts: SportFacts, game: Game) -> TeamGame:
    """Maccabi's own numbers of one game; none without player rows."""
    found = facts.found.get(game.id)
    if not found:
        return TeamGame()
    return team_game(facts.sport, found.values(), facts.boxes[game.id])


class _Totals:
    """The totals of any set of his games; each game's own numbers are worked out once."""

    def __init__(self, rows: CoachRows) -> None:
        self.facts = rows.facts
        self.team = {game.id: team_numbers(rows.facts, game) for game in rows.games}

    def known(self, games: Sequence[Game], stat: str) -> int:
        """In how many of the games the stat is recorded."""
        return sum(stat in self.team[game.id].recorded for game in games)

    def shown(self, games: Sequence[Game], stat: str) -> bool:
        """Football (D152): any game records it. Basketball: half of them or more."""
        known = self.known(games, stat)
        if self.facts.sport is Sport.FOOTBALL:
            return known > 0
        return known > 0 and is_enough(known, len(games))

    def _sum(self, games: Sequence[Game], stat: str) -> TeamSum:
        if not self.shown(games, stat):
            return TeamSum(value=None, partial=False)
        return TeamSum(
            value=sum(self.team[game.id].stored.get(stat, 0) for game in games),
            partial=self.known(games, stat) < len(games),
        )

    def of(self, games: Sequence[Game]) -> CoachTotals:
        sport = self.facts.sport
        football = basketball = None
        if sport is Sport.FOOTBALL:
            football = CoachFootball(**{s: self._sum(games, s) for s in _FOOTBALL_STATS})
        elif sport is Sport.BASKETBALL:
            basketball = CoachBasketball(**{s: self._sum(games, s) for s in _BASKETBALL_STATS})
        return CoachTotals(
            record=assemble.official_record(games, sport, self.facts.refs),
            football=football,
            basketball=basketball,
        )


def _competition(totals: _Totals, competition_id: int, games: Sequence[Game]) -> CoachCompetition:
    return CoachCompetition(
        competition=assemble.competition_ref(totals.facts.refs.competitions[competition_id]),
        total=totals.of(games),
    )


def _periods(
    rows: CoachRows,
    totals: _Totals,
    by_season: Mapping[str, Sequence[Game]],
    titles_of: Mapping[str, int],
) -> list[CoachPeriod]:
    refs = rows.facts.refs
    label_of_key = {season_years(label): label for label in by_season}

    def season(label: str) -> CoachSeason:
        games = by_season[label]
        by_competition: dict[int, list[Game]] = defaultdict(list)
        for game in games:
            by_competition[game.competition_id].append(game)
        return CoachSeason(
            season=assemble.season_ref(refs.seasons[games[0].season_id]),
            titles=titles_of.get(label, 0),
            total=totals.of(games),
            competitions=[_competition(totals, c, of) for c, of in by_competition.items()],
        )

    periods: list[CoachPeriod] = []
    for keys in career.split_periods(label_of_key, rows.known_seasons):
        labels = [label_of_key[key] for key in keys]
        games = [game for label in labels for game in by_season[label]]
        periods.append(
            CoachPeriod(
                first_game=min(game.played_on for game in games),
                last_game=max(game.played_on for game in games),
                current=any(game.id == rows.latest_game_id for game in games),
                total=totals.of(games),
                seasons=[season(label) for label in labels],
            )
        )
    return periods


def _kinds(rows: CoachRows, totals: _Totals) -> list[CoachKind]:
    competitions = rows.facts.refs.competitions
    by_kind: dict[CompetitionKind, dict[int, list[Game]]] = defaultdict(lambda: defaultdict(list))
    for game in rows.games:
        kind = rules.competition_kind(competitions[game.competition_id])
        by_kind[kind][game.competition_id].append(game)
    return [
        CoachKind(
            kind=kind.value,
            total=totals.of([game for games in by_kind[kind].values() for game in games]),
            competitions=[
                _competition(totals, c, games)
                for c, games in sorted(
                    by_kind[kind].items(),
                    key=lambda item: (-len(item[1]), competitions[item[0]].name),
                )
            ],
        )
        for kind in career.KIND_ORDER
        if kind in by_kind
    ]


def _opponents(rows: CoachRows, totals: _Totals) -> tuple[list[CoachOpponent], int]:
    teams = rows.facts.refs.teams
    by_club: dict[int, list[Game]] = defaultdict(list)
    for game in rows.games:
        by_club[teams[game.opponent_id].group_id].append(game)
    names = {group: teams[group].group_name for group in by_club}
    top = career.top_opponents({group: len(games) for group, games in by_club.items()}, names)
    return [
        CoachOpponent(
            opponent=TeamRef(id=group, name=names[group]), total=totals.of(by_club[group])
        )
        for group in top
    ], len(by_club)


def _titles(rows: CoachRows, season_ids: Mapping[str, int]) -> list[tuple[str, Competition]]:
    """(season label, competition) of every won official entry of a season he led a game in."""
    return [
        (label, competition)
        for label, season_id in season_ids.items()
        for competition in shelf.won_competitions(
            rows.shelves.get(season_id, ()), rows.facts.refs.competitions
        )
    ]


def _best_games(rows: CoachRows, totals: _Totals) -> list[BestGame]:
    sport, refs = rows.facts.sport, rows.facts.refs
    if sport is not Sport.BASKETBALL or len(rows.games) < BEST_FROM:
        return []
    found: list[BestGame] = []
    for stat in _BEST_STATS:
        points = stat in ("scored", "conceded")
        if not points and not totals.shown(rows.games, stat):
            continue
        best: tuple[int, Game] | None = None
        for game in rows.games:  # oldest first: the earliest of equals stays
            value = None
            if points:
                shown = None if game.awarded is not None else rules.shown_score(game, sport)
                value = None if shown is None else shown[stat == "conceded"]
            elif stat in totals.team[game.id].recorded:
                value = totals.team[game.id].stored[stat]
            if value and (best is None or value > best[0]):
                best = (value, game)
        if best is not None:
            found.append(
                BestGame(
                    stat=stat,
                    value=best[0],
                    partial=not points and totals.known(rows.games, stat) < len(rows.games),
                    game=assemble.game_summary(best[1], sport, refs),
                )
            )
    return found


def build_page(rows: CoachRows, as_player: CareerSummary | None = None) -> CoachPage:
    """The page of one head coach. ``as_player``: his player page in short, when he has one."""
    sport, refs = rows.facts.sport, rows.facts.refs
    totals = _Totals(rows)
    by_season: dict[str, list[Game]] = defaultdict(list)
    for game in rows.games:
        by_season[refs.seasons[game.season_id].label].append(game)
    season_ids = {label: games[0].season_id for label, games in by_season.items()}
    won = _titles(rows, season_ids)
    titles_of: dict[str, int] = defaultdict(int)
    for label, _ in won:
        titles_of[label] += 1
    periods = _periods(rows, totals, by_season, titles_of)
    opponents, opponent_count = _opponents(rows, totals)
    profile = rows.facts.profiles.get(rows.person.id)
    album = rows.album
    current = periods[-1].current
    return CoachPage(
        sport=sport,
        person=assemble.person_ref(rows.person, rows.facts.pages.coaches),
        birth_date=None if profile is None else profile.birth_date,
        death_date=None if profile is None else profile.death_date,
        birth_city=None if profile is None else profile.birth_city,
        birth_country=None if profile is None else profile.birth_country,
        total=totals.of(rows.games),
        periods=periods,
        titles=[
            TitleGroup(title=row.title.value, name=row.name, seasons=list(row.seasons))
            for row in career.title_rows(won, {label: season_years(label) for label in by_season})
        ],
        kinds=_kinds(rows, totals),
        opponents=opponents,
        opponent_count=opponent_count,
        song=player_song(rows.songs),
        album=PlayerAlbumCounts(
            stickers=0 if album is None else album.stickers,
            photos=0 if album is None else album.photos,
        ),
        as_player=as_player,
        library=list(rows.library),
        moments=[
            CoachMoment(
                game=assemble.game_summary(stop.game, sport, refs),
                events=[_MOMENT_NAMES[kind] for kind in stop.kinds],
            )
            for stop in moments.coach_moments(sport, rows.games, refs.competitions, current)
        ],
        best_games=_best_games(rows, totals),
        games=games_list.first_games(rows.facts, [rows.games]),
    )


def build_games(rows: CoachRows) -> GameList:
    """Every game of the list."""
    return GameList(games=games_list.listed(rows.facts, rows.games))
