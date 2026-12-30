"""An opponent's page (T19): the rows of one club -> the `OpponentPage` answer.

Pure (D65, D134): it takes an `OpponentRows`. One page per club (a `group_id`, T11); the
numbers are counted here, once per view, in Python: the club under all its names, then under each.
`build_list` is every club of a sport (T58), with the same names, countries and records.
"""

from collections import defaultdict
from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass

from maccabipedia.api.parts import assemble, games_list, leaders
from maccabipedia.api.parts.assemble import PLACE_ORDER, PLACES
from maccabipedia.api.parts.facts import SportFacts
from maccabipedia.api.parts.games_row import games_row
from maccabipedia.api.schemas.common import Collectibles, GameList, GameSummary, PlaceName
from maccabipedia.api.schemas.leaders import LeaderFull, LeaderKindName
from maccabipedia.api.schemas.opponent import (
    CompetitionRecord,
    MemoryGames,
    OpponentList,
    OpponentPage,
    OpponentRow,
    OpponentView,
    PlaceRecord,
)
from maccabipedia.domain import rules
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.leaders import LeaderStatName
from maccabipedia.domain.models import Game, Team

MEMORY_AFTER = 5  # a view with this many games or fewer has no memory games
LEADER_ROWS = 30  # rows a leaders list sends: a club's lists run to hundreds of players (T60)


@dataclass(frozen=True)
class OpponentRows:
    """What one club's page reads."""

    facts: SportFacts
    group_id: int
    teams: Sequence[Team]  # the club's rows (its names), any order
    official_games: Sequence[Game]  # by (played_on, id)
    collectibles: Collectibles  # the club's tickets, posters, programmes and scarves


def _latest(games: Sequence[Game]) -> Game:
    return max(games, key=lambda game: (game.played_on, game.id))


def _best(
    games: Sequence[Game], sport: Sport, rank: Callable[[Game, Sport], tuple[int, int] | None]
) -> Game | None:
    ranked = [
        ((found, game.played_on, game.id), game)
        for game in games
        if (found := rank(game, sport)) is not None
    ]
    return max(ranked, key=lambda item: item[0])[1] if ranked else None


def _view(name: str | None, official_games: Sequence[Game], rows: OpponentRows) -> OpponentView:
    refs, sport = rows.facts.refs, rows.facts.sport
    by_competition: dict[int, list[Game]] = defaultdict(list)
    by_place: dict[PlaceName, list[Game]] = defaultdict(list)
    for game in official_games:
        by_competition[refs.competitions[game.competition_id].group_id].append(game)
        if game.home_away is not None:
            by_place[PLACES[game.home_away]].append(game)
    ordered = sorted(
        by_competition.items(),
        key=lambda item: (len(item[1]), _latest(item[1]).played_on),
        reverse=True,
    )
    memory = None
    if len(official_games) > MEMORY_AFTER:

        def shown(game: Game | None) -> GameSummary | None:
            return None if game is None else assemble.game_summary(game, sport, refs)

        memory = MemoryGames(
            biggest_win=shown(_best(official_games, sport, rules.win_rank)),
            biggest_loss=shown(_best(official_games, sport, rules.loss_rank)),
            first=assemble.game_summary(official_games[0], sport, refs),
            last=assemble.game_summary(official_games[-1], sport, refs),
        )
    return OpponentView(
        name=name,
        record=assemble.official_record(official_games, sport, refs),
        competitions=[
            CompetitionRecord(
                id=group_id,
                name=refs.competitions[_latest(group).competition_id].name,
                record=assemble.official_record(group, sport, refs),
            )
            for group_id, group in ordered
        ],
        places=[
            PlaceRecord(place=place, record=assemble.official_record(by_place[place], sport, refs))
            for place in PLACE_ORDER
            if place in by_place
        ],
        memory=memory,
        leaders=leaders.build_leaders(
            rows.facts, official_games, named_only=False, top=LEADER_ROWS
        ),
    )


def _country(rows: OpponentRows, name: str) -> str | None:
    """The country of a row that has the latest name; else of any row of the club."""
    named = [team for team in rows.teams if team.name == name]
    for team in [*named, *rows.teams]:
        if team.country is not None:
            return team.country
    return None


def _name(rows: OpponentRows) -> str:
    return rows.facts.refs.teams[_latest(rows.official_games).opponent_id].group_name


def _by_name(rows: OpponentRows) -> dict[str, list[Game]]:
    """The club's games under each name it had, the name of the latest game first."""
    by_name: dict[str, list[Game]] = defaultdict(list)
    for game in rows.official_games:
        by_name[rows.facts.refs.teams[game.opponent_id].name].append(game)
    return dict(
        sorted(
            by_name.items(),
            key=lambda item: (_latest(item[1]).played_on, _latest(item[1]).id),
            reverse=True,
        )
    )


def _row(rows: OpponentRows) -> OpponentRow:
    name = _name(rows)
    base = games_row(
        rows.facts,
        rows.official_games,
        row_id=rows.group_id,
        name=name,
        names=_by_name(rows),
        country=_country(rows, name),
    )
    return OpponentRow(**dict(base))


def build_list(facts: SportFacts, clubs: Iterable[OpponentRows]) -> OpponentList:
    """Every club of the sport that has a page."""
    found = [_row(rows) for rows in clubs]
    return OpponentList(
        sport=facts.sport,
        opponents=sorted(found, key=lambda row: (-row.record.games, row.name, row.id)),
    )


def build_opponent(rows: OpponentRows) -> OpponentPage:
    """The page of one club."""
    sport = rows.facts.sport
    name = _name(rows)
    by_name = _by_name(rows)
    views = [_view(None, rows.official_games, rows)]
    if len(by_name) > 1:
        views += [_view(each, games, rows) for each, games in by_name.items()]
    return OpponentPage(
        sport=sport,
        id=rows.group_id,
        name=name,
        country=_country(rows, name),
        collectibles=rows.collectibles,
        views=views,
        games=games_list.first_games(rows.facts, [rows.official_games, *by_name.values()]),
    )


def build_games(rows: OpponentRows) -> GameList:
    """Every game of the club, which the page sends only the newest of."""
    return GameList(games=games_list.listed(rows.facts, rows.official_games))


def build_leader_list(
    rows: OpponentRows, kind: LeaderKindName, stat: LeaderStatName, name: str | None
) -> LeaderFull | None:
    """One list of a view's leaders with everyone in it (T97): the page's own numbers, uncut.
    ``name``: the view (`None`: every name). ``None`` when the view has no such list."""
    games = [
        game
        for game in rows.official_games
        if name is None or rows.facts.refs.teams[game.opponent_id].name == name
    ]
    if not games:
        return None
    found = leaders.build_leaders(rows.facts, games, named_only=False)
    if found is None:
        return None
    wanted = next(
        (
            item
            for of_kind in found.kinds
            if of_kind.kind == kind
            for item in of_kind.lists
            if item.stat == stat
        ),
        None,
    )
    if wanted is None:
        return None
    listed = {row.person_id for row in wanted.rows}
    return LeaderFull(
        people=[person for person in found.people if person.id in listed], list=wanted
    )
