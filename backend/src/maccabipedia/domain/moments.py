"""The high points of a player's career (T92): up to four of his games, in date order.

Pure, over the official games he took part in. Every game is one stop. The order of choice, until
there are as many stops as ``min(4, his games)``:

1. the debut and the last game;
2. football: the first goal (a goalkeeper, by position: the first clean sheet), then the best game;
   the other sports: a title game, then the best game;
3. a title game: international cup, championship, State Cup, other; the earliest of the best kind;
4. the first derby, the first international game, the biggest win;
5. his game number 400, 300, ... 2: the largest one that is free.

Debut, first goal / clean sheet, best and last *join* when they share a game. Every other choice is
a substitute: when its game is already on the line, it is skipped. One case apart: a best game
that is the title game already chosen (not football) is named after the record, and the page
writes the title under it.
"""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from enum import StrEnum

from maccabipedia.domain import rules, shelf, titles
from maccabipedia.domain.appearances import Appearance
from maccabipedia.domain.enums import Result, Sport
from maccabipedia.domain.known import is_enough
from maccabipedia.domain.models import Competition, Game, Team
from maccabipedia.text.names import match_key

STOPS = 4
BEST_AT_LEAST = 2  # one goal or one point is no record
GAME_NUMBERS = (400, 300, 200, 100, 50, 25, 10, 3, 2)
_DERBY_CLUB = match_key("הפועל תל אביב")
# Which title game is chosen first; a cup not listed comes last.
_TITLE_ORDER = {titles.Cup.INTERNATIONAL: 0, titles.Cup.PLATE: 1, titles.Cup.STATE_CUP: 2}


class MomentKind(StrEnum):
    DEBUT = "debut"
    FIRST_GOAL = "first_goal"
    FIRST_CLEAN_SHEET = "first_clean_sheet"
    BEST = "best"
    LAST = "last"
    TITLE = "title"
    DERBY = "derby"
    INTERNATIONAL = "international"
    BIGGEST_WIN = "biggest_win"
    GAME_NUMBER = "game_number"


# The order of the words of a joined stop.
_JOINING = (
    MomentKind.DEBUT,
    MomentKind.FIRST_GOAL,
    MomentKind.FIRST_CLEAN_SHEET,
    MomentKind.BEST,
    MomentKind.LAST,
)


@dataclass(frozen=True)
class MomentEvent:
    kind: MomentKind
    number: int | None = None  # the record of `best`, the game's number of `game_number`


@dataclass(frozen=True)
class Moment:
    game: Game
    events: tuple[MomentEvent, ...]
    game_number: int  # which game of his it was, from 1
    scored: int | None  # his goals or points in it; null when not known
    more_like_best: int = 0  # other games with the same record (the `best` stop)
    best_partial: bool = False  # the record is of the games where it is known (the `best` stop)


@dataclass(frozen=True)
class _Best:
    index: int
    value: int
    more: int
    partial: bool


def _best_game(played: Sequence[tuple[Game, Appearance]]) -> _Best | None:
    """His most goals or points in one game, the earliest; none when known in under half of his
    games, or under `BEST_AT_LEAST`."""
    known = [(i, app.points) for i, (_, app) in enumerate(played) if app.points is not None]
    if not known or not is_enough(len(known), len(played)):
        return None
    value = max(points for _, points in known)
    if value < BEST_AT_LEAST:
        return None
    at = [i for i, points in known if points == value]
    return _Best(at[0], value, len(at) - 1, len(known) < len(played))


def _first_goal(played: Sequence[tuple[Game, Appearance]]) -> int | None:
    """His first game with a goal, only when the goals of every earlier one are known (D152)."""
    for index, (_, app) in enumerate(played):
        if app.goals:
            return index
        if not app.goals_known:
            return None
    return None


def _first_clean_sheet(sport: Sport, played: Sequence[tuple[Game, Appearance]]) -> int | None:
    """The first, only when every earlier game has its score and says who started (D152)."""
    for index, (game, app) in enumerate(played):
        if app.clean_sheet:
            return index
        if rules.shown_score(game, sport) is None or not app.starters_known:
            return None
    return None


def _title_game(
    games: Sequence[Game],
    competitions: Mapping[int, Competition],
    order: Mapping[titles.Cup, int],
) -> int | None:
    """The earliest title game of the best kind by ``order``; a promotion is not one."""
    found: list[tuple[int, int]] = []
    for index, game in enumerate(games):
        if not game.won_title:
            continue
        competition = competitions[game.competition_id]
        if shelf.won_kind(competition) is not shelf.TitleKind.PROMOTION:
            cup = titles.cup_of(competition)
            found.append((order.get(cup, len(order)), index))
    return min(found)[1] if found else None


def _biggest_win(sport: Sport, games: Sequence[Game]) -> int | None:
    wins = [
        (rank, index)
        for index, game in enumerate(games)
        if (rank := rules.win_rank(game, sport)) is not None
    ]
    # `max` keeps the first of equals: the earliest
    return max(wins, key=lambda win: win[0])[1] if wins else None


def career_moments(
    sport: Sport,
    played: Sequence[tuple[Game, Appearance]],
    competitions: Mapping[int, Competition],
    teams: Mapping[int, Team],
    goalkeeper: bool,
) -> list[Moment]:
    """The stops of one player, in date order. ``played``: the official games he took part in, by
    (date, game ID); ``goalkeeper``: by his position."""
    if not played:
        return []
    places = min(STOPS, len(played))
    stops: dict[int, list[MomentEvent]] = {}  # by the game's index in `played`

    def join(index: int | None, kind: MomentKind, number: int | None = None) -> None:
        """One of the joining kinds: it shares a stop, but not a substitute's."""
        if index is None:
            return
        if index not in stops:
            if len(stops) < places:
                stops[index] = [MomentEvent(kind, number)]
        elif kind is MomentKind.BEST and stops[index][0].kind is MomentKind.TITLE:
            # the record names the stop; the title's words move to its small line
            stops[index] = [MomentEvent(kind, number)]
        elif stops[index][0].kind in _JOINING:
            stops[index].append(MomentEvent(kind, number))

    def substitute(index: int | None, kind: MomentKind, number: int | None = None) -> None:
        if index is not None and index not in stops and len(stops) < places:
            stops[index] = [MomentEvent(kind, number)]

    football = sport is Sport.FOOTBALL
    games = [game for game, _ in played]
    best = _best_game(played)
    join(0, MomentKind.DEBUT)
    join(len(played) - 1, MomentKind.LAST)
    if not football:
        substitute(_title_game(games, competitions, _TITLE_ORDER), MomentKind.TITLE)
    elif goalkeeper:
        join(_first_clean_sheet(sport, played), MomentKind.FIRST_CLEAN_SHEET)
    else:
        join(_first_goal(played), MomentKind.FIRST_GOAL)
    if best is not None:
        join(best.index, MomentKind.BEST, best.value)
    if football:
        substitute(_title_game(games, competitions, _TITLE_ORDER), MomentKind.TITLE)
    derby = (
        i
        for i, (game, _) in enumerate(played)
        if match_key(teams[game.opponent_id].group_name) == _DERBY_CLUB
    )
    substitute(next(derby, None), MomentKind.DERBY)
    abroad = (
        i
        for i, (game, _) in enumerate(played)
        if competitions[game.competition_id].is_international
    )
    substitute(next(abroad, None), MomentKind.INTERNATIONAL)
    substitute(_biggest_win(sport, games), MomentKind.BIGGEST_WIN)
    for number in GAME_NUMBERS:
        if number <= len(played):
            substitute(number - 1, MomentKind.GAME_NUMBER, number)

    found: list[Moment] = []
    for index in sorted(stops):
        game, app = played[index]
        events = stops[index]
        is_best = any(event.kind is MomentKind.BEST for event in events)
        found.append(
            Moment(
                game=game,
                events=tuple(
                    sorted(events, key=lambda e: _JOINING.index(e.kind))
                    if len(events) > 1
                    else events
                ),
                game_number=index + 1,
                scored=app.points,
                more_like_best=best.more if is_best and best is not None else 0,
                best_partial=best.partial if is_best and best is not None else False,
            )
        )
    return found


# --- the coach page (T135) ---

COACH_STOPS_FROM = 6  # fewer games have no high points
# The first championship game, else the best of the other title games.
_COACH_TITLE_ORDER = {titles.Cup.PLATE: 0, titles.Cup.INTERNATIONAL: 1, titles.Cup.STATE_CUP: 2}


class CoachMomentKind(StrEnum):
    """In the order of the words of a joined stop."""

    DEBUT = "debut"
    TITLE = "title"
    BIGGEST_WIN = "biggest_win"
    FIRST_WIN = "first_win"  # volleyball only
    LAST = "last"


@dataclass(frozen=True)
class CoachStop:
    game: Game
    kinds: tuple[CoachMomentKind, ...]


def _win_stop(sport: Sport, games: Sequence[Game]) -> tuple[CoachMomentKind, int | None]:
    if sport is not Sport.VOLLEYBALL:
        return CoachMomentKind.BIGGEST_WIN, _biggest_win(sport, games)
    first = next(
        (i for i, game in enumerate(games) if rules.derive_result(game) is Result.WIN), None
    )
    # a won debut already says so
    return CoachMomentKind.FIRST_WIN, first or None


def coach_moments(
    sport: Sport, games: Sequence[Game], competitions: Mapping[int, Competition], current: bool
) -> list[CoachStop]:
    """A head coach's high points: debut, title game, biggest win and, unless he is the current
    coach, last game. Volleyball has no biggest win (every 3:0 ties): the first win stands there,
    unless it was the debut. By date; a game that is several is one stop. No fillers.
    ``games``: the
    official games he led, by (date, game ID)."""
    if len(games) < COACH_STOPS_FROM:
        return []
    chosen = (
        (CoachMomentKind.DEBUT, 0),
        (CoachMomentKind.TITLE, _title_game(games, competitions, _COACH_TITLE_ORDER)),
        _win_stop(sport, games),
        (CoachMomentKind.LAST, None if current else len(games) - 1),
    )
    stops: dict[int, list[CoachMomentKind]] = {}
    for kind, index in chosen:
        if index is not None:
            stops.setdefault(index, []).append(kind)
    return [CoachStop(games[index], tuple(stops[index])) for index in sorted(stops)]
