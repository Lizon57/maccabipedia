"""An opponent's page (T19): the rows of one club -> the `OpponentPage` answer.

Pure (D65, D134): it takes an `OpponentRows`. One page per club (a `group_id`, T11); the
numbers are counted here, once per view, in Python: the club under all its names, then under each.
`build_list` is every club of a sport (T58), with the same names, countries and records.
"""

from collections import defaultdict
from collections.abc import Iterable, Sequence
from dataclasses import dataclass

from maccabipedia.api.parts import games_list
from maccabipedia.api.parts.facts import SportFacts
from maccabipedia.api.parts.games_row import games_row
from maccabipedia.api.parts.record_view import full_list, latest, record_view
from maccabipedia.api.schemas.common import Collectibles, GameList
from maccabipedia.api.schemas.leaders import LeaderFull, LeaderKindName
from maccabipedia.api.schemas.opponent import (
    OpponentList,
    OpponentPage,
    OpponentRow,
    OpponentView,
)
from maccabipedia.domain.leaders import LeaderStatName
from maccabipedia.domain.models import Game, Team


@dataclass(frozen=True)
class OpponentRows:
    """What one club's page reads."""

    facts: SportFacts
    group_id: int
    teams: Sequence[Team]  # the club's rows (its names), any order
    official_games: Sequence[Game]  # by (played_on, id)
    collectibles: Collectibles  # the club's tickets, posters, programmes and scarves


def _view(name: str | None, official_games: Sequence[Game], rows: OpponentRows) -> OpponentView:
    return OpponentView(name=name, **dict(record_view(rows.facts, official_games)))


def _country(rows: OpponentRows, name: str) -> str | None:
    """The country of a row that has the latest name; else of any row of the club."""
    named = [team for team in rows.teams if team.name == name]
    for team in [*named, *rows.teams]:
        if team.country is not None:
            return team.country
    return None


def _name(rows: OpponentRows) -> str:
    return rows.facts.refs.teams[latest(rows.official_games).opponent_id].group_name


def _by_name(rows: OpponentRows) -> dict[str, list[Game]]:
    """The club's games under each name it had, the name of the latest game first."""
    by_name: dict[str, list[Game]] = defaultdict(list)
    for game in rows.official_games:
        by_name[rows.facts.refs.teams[game.opponent_id].name].append(game)
    return dict(
        sorted(
            by_name.items(),
            key=lambda item: (latest(item[1]).played_on, latest(item[1]).id),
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
    return full_list(rows.facts, games, kind, stat)
