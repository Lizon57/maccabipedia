"""An opponent's page (T19): the rows of one club -> the `OpponentPage` answer.

Pure (D65, D134): a store passes an `OpponentRows`. One page per club (a `group_id`, T11); the
numbers are counted here, once per view, in Python: the club under all its names, then under each.
"""

from collections import defaultdict
from collections.abc import Callable, Container, Mapping, Sequence
from dataclasses import dataclass

from maccabipedia.api import assemble, leaders
from maccabipedia.api.assemble import Refs
from maccabipedia.api.collectibles import NONE
from maccabipedia.api.schemas.common import Collectibles
from maccabipedia.api.schemas.leaders import LeaderFull, LeaderKindName, LeaderStatName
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
from maccabipedia.domain.appearances import Found
from maccabipedia.domain.enums import HomeAway, Sport
from maccabipedia.domain.known import BoxscoreRows
from maccabipedia.domain.models import Game, Person, Team
from maccabipedia.text.names import UNKNOWN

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

    sport: Sport
    refs: Refs
    group_id: int
    teams: Sequence[Team]  # the club's rows (its names), any order
    games: Sequence[Game]  # its official games only, by (played_on, id)
    boxes: Mapping[int, BoxscoreRows]  # game id -> player rows (at least this club's games)
    found: Found  # the appearances of the official games (at least this club's)
    people: Mapping[int, Person]
    pages: Container[int]  # the people who have a player page
    collectibles: Collectibles  # the club's tickets, posters, programmes and scarves (T57)


def club_index(
    sport: Sport,
    refs: Refs,
    games: Sequence[Game],
    boxes: Mapping[int, BoxscoreRows],
    found: Found,
    people: Mapping[int, Person],
    pages: Container[int],
    collectibles: Mapping[int, Collectibles],
) -> dict[int, OpponentRows]:
    """The clubs that have a page, by group ID: a group with an official game whose name is not
    `לא ידוע`. ``games`` is the sport's, in date order. ``collectibles``: the counts of every
    club that has any (T57); a club with a page and none has none. A member ID that is not its
    group's own is not a key: it has no page."""
    teams: dict[int, list[Team]] = defaultdict(list)
    for team in refs.teams.values():
        teams[team.group_id].append(team)
    official: dict[int, list[Game]] = defaultdict(list)
    for game in games:
        if refs.competitions[game.competition_id].is_official:
            official[refs.teams[game.opponent_id].group_id].append(game)
    return {
        group_id: OpponentRows(
            sport,
            refs,
            group_id,
            teams[group_id],
            rows,
            boxes,
            found,
            people,
            pages,
            collectibles.get(group_id, NONE),
        )
        for group_id, rows in official.items()
        if not _is_unknown(teams[group_id][0].group_name)
    }


def _is_unknown(club_name: str) -> bool:
    """A club the wiki names `לא ידוע` has no page."""
    return club_name == UNKNOWN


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


def _view(name: str | None, games: Sequence[Game], rows: OpponentRows) -> OpponentView:
    refs, sport = rows.refs, rows.sport
    by_competition: dict[int, list[Game]] = defaultdict(list)
    by_place: dict[PlaceName, list[Game]] = defaultdict(list)
    for game in games:
        by_competition[refs.competitions[game.competition_id].group_id].append(game)
        if game.home_away is not None:
            by_place[PLACES[game.home_away]].append(game)
    ordered = sorted(
        by_competition.items(),
        key=lambda item: (len(item[1]), _latest(item[1]).played_on),
        reverse=True,
    )
    memory = None
    if len(games) > MEMORY_AFTER:
        memory = MemoryGames(
            biggest_win=_best(games, sport, rules.win_rank),
            biggest_loss=_best(games, sport, rules.loss_rank),
            first=games[0].id,
            last=games[-1].id,
        )
    return OpponentView(
        name=name,
        record=assemble.official_record(games, sport, refs),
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
            sport,
            games,
            refs.competitions,
            rows.boxes,
            rows.found,
            rows.people,
            rows.pages,
            named_only=False,
            top=LEADER_ROWS,
        ),
    )


def _country(rows: OpponentRows, name: str) -> str | None:
    """The country of a row that has the latest name; else of any row of the club."""
    named = [team for team in rows.teams if team.name == name]
    for team in [*named, *rows.teams]:
        if team.country is not None:
            return team.country
    return None


def build_opponent(rows: OpponentRows) -> OpponentPage | None:
    """The page of one club; ``None`` when it has no official game or an unknown name."""
    if not rows.games:
        return None
    refs, sport = rows.refs, rows.sport
    name = refs.teams[_latest(rows.games).opponent_id].group_name
    if _is_unknown(name):
        return None
    by_name: dict[str, list[Game]] = defaultdict(list)
    for game in rows.games:
        by_name[refs.teams[game.opponent_id].name].append(game)
    names = sorted(
        by_name,
        key=lambda each: (_latest(by_name[each]).played_on, _latest(by_name[each]).id),
        reverse=True,
    )
    views = [_view(None, rows.games, rows)]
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
            for game in reversed(rows.games)
        ],
    )


def build_leader_list(
    rows: OpponentRows, kind: LeaderKindName, stat: LeaderStatName, name: str | None
) -> LeaderFull | None:
    """One list of a view's leaders with everyone in it (T97): the page's own numbers, uncut.
    ``name``: the view (`None`: every name). ``None`` when the view has no such list."""
    games = [
        game
        for game in rows.games
        if name is None or rows.refs.teams[game.opponent_id].name == name
    ]
    if not games:
        return None
    found = leaders.build_leaders(
        rows.sport,
        games,
        rows.refs.competitions,
        rows.boxes,
        rows.found,
        rows.people,
        rows.pages,
        named_only=False,
    )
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
