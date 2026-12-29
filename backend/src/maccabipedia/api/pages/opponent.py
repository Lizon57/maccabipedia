"""An opponent's page (T19): the rows of one club -> the `OpponentPage` answer.

Pure (D65, D134): it takes an `OpponentRows`. One page per club (a `group_id`, T11); the
numbers are counted here, once per view, in Python: the club under all its names, then under each.
"""

from collections import defaultdict
from collections.abc import Callable, Sequence
from dataclasses import dataclass

from maccabipedia.api.parts import assemble, leaders
from maccabipedia.api.parts.facts import SportFacts
from maccabipedia.api.schemas.common import Collectibles
from maccabipedia.api.schemas.leaders import LeaderFull, LeaderKindName
from maccabipedia.api.schemas.opponent import (
    CompetitionRecord,
    MemoryGames,
    OpponentGame,
    OpponentPage,
    OpponentView,
    PlaceName,
    PlaceRecord,
)
from maccabipedia.domain import rules
from maccabipedia.domain.enums import HomeAway, Sport
from maccabipedia.domain.leaders import LeaderStatName
from maccabipedia.domain.models import Game, Team

MEMORY_AFTER = 5  # a view with this many games or fewer has no memory games
LEADER_ROWS = 30  # rows a leaders list sends: a club's lists run to hundreds of players (T60)

PLACES: dict[HomeAway, PlaceName] = {
    HomeAway.HOME: "home",
    HomeAway.AWAY: "away",
    HomeAway.NEUTRAL: "neutral",
    HomeAway.RADIUS: "neutral",
}
PLACE_ORDER: tuple[PlaceName, ...] = ("home", "away", "neutral")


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
) -> int | None:
    ranked = [
        ((found, game.played_on, game.id), game.id)
        for game in games
        if (found := rank(game, sport)) is not None
    ]
    return max(ranked)[1] if ranked else None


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
        memory = MemoryGames(
            biggest_win=_best(official_games, sport, rules.win_rank),
            biggest_loss=_best(official_games, sport, rules.loss_rank),
            first=official_games[0].id,
            last=official_games[-1].id,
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


def build_opponent(rows: OpponentRows) -> OpponentPage:
    """The page of one club."""
    refs, sport = rows.facts.refs, rows.facts.sport
    name = refs.teams[_latest(rows.official_games).opponent_id].group_name
    by_name: dict[str, list[Game]] = defaultdict(list)
    for game in rows.official_games:
        by_name[refs.teams[game.opponent_id].name].append(game)
    names = sorted(
        by_name,
        key=lambda each: (_latest(by_name[each]).played_on, _latest(by_name[each]).id),
        reverse=True,
    )
    views = [_view(None, rows.official_games, rows)]
    if len(names) > 1:
        views += [_view(each, by_name[each], rows) for each in names]
    return OpponentPage(
        sport=sport,
        id=rows.group_id,
        name=name,
        country=_country(rows, name),
        collectibles=rows.collectibles,
        views=views,
        games=[
            OpponentGame(
                **dict(assemble.game_summary(game, sport, refs)),
                season=assemble.season_ref(refs.seasons[game.season_id]),
                competition_group_id=refs.competitions[game.competition_id].group_id,
            )
            for game in reversed(rows.official_games)
        ],
    )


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
