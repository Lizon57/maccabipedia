"""What one player did in one game, and the totals that add it up (T30, T29).

Pure, over the dataset's rows of **official** games (D82). The season squad and the player page
read the same facts here, so a season's count and the career's can never disagree: `took_part`,
the starting goalkeeper's clean sheet, goals (own goals are nobody's), penalties, assists, cards
(a red is `red` or `second_yellow`) and the points of a line.

What is *known* in a game (unknown points, goals, assists, cards) is `known.py`.
"""

from collections import defaultdict
from collections.abc import Collection, Container, Iterable, Mapping
from dataclasses import dataclass, field

from maccabipedia.domain import rules
from maccabipedia.domain.enums import Result, Sport
from maccabipedia.domain.known import (
    LINE_STATS,
    PAGE_STATS,
    BoxscoreRows,
    assists_known,
    cards_known,
    goals_known,
    is_enough,
    recorded_stats,
    shown_goals,
    starters_known,
)
from maccabipedia.domain.models import Game, Lineup

# Football events that show the player was on the pitch (besides starting).
_ON_PITCH_EVENTS = frozenset({"sub_in", "goal", "assist"})
_RED_EVENTS = frozenset({"red", "second_yellow"})
TEN_POINTS = 10  # volleyball: a game with this many points or more counts in `ten_plus`


def took_part(sport: Sport, line: Lineup, events: Collection[str]) -> bool:
    """Whether the lineup row's player played. ``events`` are the event names of his line.

    Football has no played flag: he started, came on, or has a goal or an assist (69 old lines
    have no starter flag). The other sports store `played`.
    """
    if sport is Sport.FOOTBALL:
        return line.starter is True or not _ON_PITCH_EVENTS.isdisjoint(events)
    return line.played is True


def is_starting_goalkeeper(line: Lineup) -> bool:
    """A clean sheet goes to the goalkeeper who started."""
    return line.side == "maccabi" and line.goalkeeper is True and line.starter is True


@dataclass(frozen=True)
class Appearance:
    """One Maccabi person in one game, over all his lines (a person can have several)."""

    took_part: bool
    started: bool
    captain: bool  # captain on any of his lines, played or not (the squad's rule)
    clean_sheet: bool  # he started as the goalkeeper of a game with a clean sheet
    numbers: tuple[int | None, ...]  # the shirt number of each line
    goals: int  # football; an own goal is nobody's
    penalties: int  # football: goals from a penalty
    assists: int
    yellow: int
    red: int  # a red or a second yellow
    # His points of the lines he played, in a game whose points are known (`known.py`); null when
    # they are not: the one number of the season card, the player page and the leaders (T73).
    # Football reads `goals`, so this is its goals in a game whose goals are known.
    points: int | None
    stats: Mapping[str, int]  # basketball: LINE_STATS summed over his lines (null as 0)
    recorded: frozenset[str]  # basketball: the LINE_STATS recorded in the game (he played in)
    # Football (T32): the numbers above are all known in this game (else they are what is stored).
    goals_known: bool = True
    assists_known: bool = True
    cards_known: bool = True
    # Football (T73): some Maccabi player of the game's lineup is marked as a starter, so 0 starts
    # (and no clean sheet) is a real 0 in this game.
    starters_known: bool = True


def appearances(
    sport: Sport, game: Game, rows: BoxscoreRows, only: Container[int] | None = None
) -> dict[int, Appearance]:
    """Every Maccabi person of the game (the opponent's lines are not his), by person ID; with
    ``only``, just those of them."""
    events = rows.events_by_line
    clean = rules.is_clean_sheet(game, sport)
    basketball = sport is Sport.BASKETBALL
    known_stats = recorded_stats(rows) if basketball else frozenset[str]()
    recorded_lines = known_stats - {
        "points"
    }  # `recorded`: the page stats; points are `Appearance.points`
    football = sport is Sport.FOOTBALL
    known_goals = football and goals_known(game, rows)
    known_assists = not football or assists_known(rows)
    known_cards = not football or cards_known(rows)
    known_starters = not football or starters_known(rows)
    by_person: dict[int, list[Lineup]] = defaultdict(list)
    for line in rows.lineups:
        if line.side == "maccabi" and (only is None or line.person_id in only):
            by_person[line.person_id].append(line)
    found: dict[int, Appearance] = {}
    for person_id, lines in by_person.items():
        names = {line.line: {e.event for e in events.get(line.line, ())} for line in lines}
        played = {line.line for line in lines if took_part(sport, line, names[line.line])}
        mine = [event for line in lines for event in events.get(line.line, ())]
        goals = [e for e in mine if e.event == "goal" and e.how != "own_goal"]
        points: list[int | None] = []
        stats = dict.fromkeys(LINE_STATS, 0)
        for line in lines:
            if sport is Sport.FOOTBALL:
                count = sum(
                    1
                    for e in events.get(line.line, ())
                    if e.event == "goal" and e.how != "own_goal"
                )
                points.append(count if known_goals else None)
            elif sport is Sport.BASKETBALL:
                stat_row = rows.basketball.get(line.line)
                recorded = stat_row is not None and "points" in known_stats and line.played
                points.append(stat_row.points if recorded and stat_row else None)
                if line.line in played and stat_row is not None:
                    for name in LINE_STATS:  # every stored value, recorded game or not
                        stats[name] += getattr(stat_row, name) or 0
            else:
                volley = rows.volleyball.get(line.line)
                played_points = None if volley is None or not line.played else volley.points
                points.append(played_points)
        found[person_id] = Appearance(
            took_part=bool(played),
            started=any(line.starter is True for line in lines),
            captain=any(line.captain for line in lines),
            clean_sheet=clean and any(is_starting_goalkeeper(line) for line in lines),
            numbers=tuple(line.number for line in lines),
            goals=len(goals),
            penalties=sum(1 for e in goals if e.how == "penalty"),
            assists=sum(1 for e in mine if e.event == "assist"),
            yellow=sum(1 for e in mine if e.event == "yellow"),
            red=sum(1 for e in mine if e.event in _RED_EVENTS),
            points=_sum_known(points),
            stats=stats,
            recorded=recorded_lines if played else frozenset(),
            goals_known=known_goals or not football,
            assists_known=known_assists,
            cards_known=known_cards,
            starters_known=known_starters,
        )
    return found


def _sum_known(values: Iterable[int | None]) -> int | None:
    """The sum of the known values; null when none is."""
    known = [value for value in values if value is not None]
    return sum(known) if known else None


def participants(sport: Sport, rows: BoxscoreRows) -> set[int]:
    """The Maccabi people who took part in the game (the cheap part of `appearances`)."""
    events: dict[int, set[str]] = defaultdict(set)
    if sport is Sport.FOOTBALL:
        for event in rows.events:
            events[event.line].add(event.event)
    return {
        line.person_id
        for line in rows.lineups
        if line.side == "maccabi" and took_part(sport, line, events[line.line])
    }


@dataclass
class Totals:
    """Appearances added up. ``merge`` adds another set of totals, so a season is the sum of its
    competitions and a career the sum of its seasons. ``known`` counts, per basketball stat, the
    games it was recorded in."""

    sport: Sport
    games: int = 0
    wins: int = 0
    draws: int = 0
    losses: int = 0
    scored: int = 0  # goals (football), points: over the games where it is known
    scored_games: int = 0
    starts: int = 0
    penalties: int = 0
    assists: int = 0  # football: the assists of the games after `ASSISTS_FROM`
    yellow: int = 0  # football: of the games after `CARDS_FROM`
    red: int = 0
    assist_games: int = 0  # football: his games in which assists are known
    card_games: int = 0
    clean_sheets: int = 0
    starter_games: int = 0  # football: his games in which who started is known (T73)
    sums: dict[str, int] = field(default_factory=lambda: dict.fromkeys(PAGE_STATS, 0))
    known: dict[str, int] = field(default_factory=lambda: dict.fromkeys(PAGE_STATS, 0))
    best: int | None = None
    ten_plus: int = 0

    def add(self, game: Game, appearance: Appearance) -> None:
        """Add one game he took part in."""
        self.games += 1
        result = rules.derive_result(game)
        self.wins += result is Result.WIN
        self.draws += result is Result.DRAW
        self.losses += result is Result.LOSS
        if self.sport is Sport.FOOTBALL:
            # Every stored goal counts; the games it is known in say how far to trust the sum.
            self.scored += appearance.goals
            self.scored_games += appearance.goals_known
            self.penalties += appearance.penalties
        elif appearance.points is not None:
            self.scored += appearance.points
            self.scored_games += 1
            if appearance.points >= TEN_POINTS:
                self.ten_plus += 1
            self.best = max(self.best or 0, appearance.points)
        self.starts += appearance.started
        self.starter_games += appearance.starters_known
        if appearance.assists_known:
            self.assists += appearance.assists
            self.assist_games += 1
        if appearance.cards_known:
            self.yellow += appearance.yellow
            self.red += appearance.red
            self.card_games += 1
        self.clean_sheets += appearance.clean_sheet
        for name in PAGE_STATS:
            self.sums[name] += appearance.stats[name]
            self.known[name] += name in appearance.recorded

    def merge(self, other: Totals) -> None:
        for name in (
            "games",
            "wins",
            "draws",
            "losses",
            "scored",
            "scored_games",
            "starts",
            "penalties",
            "assists",
            "yellow",
            "red",
            "assist_games",
            "card_games",
            "clean_sheets",
            "starter_games",
            "ten_plus",
        ):
            setattr(self, name, getattr(self, name) + getattr(other, name))
        for name in PAGE_STATS:
            self.sums[name] += other.sums[name]
            self.known[name] += other.known[name]
        if other.best is not None:
            self.best = max(self.best or 0, other.best)

    def sum_of(self, stat: str) -> int | None:
        """A basketball stat's stored sum; null when it is recorded in under `MIN_SHARE_RECORDED`
        of the games (a few stray values are not a stat)."""
        return self.sums[stat] if is_enough(self.known[stat], self.games) else None

    @property
    def scored_or_none(self) -> int | None:
        """Points (volleyball: null when no game is known) or football goals (null when known in
        under `MIN_SHARE_RECORDED` of his games)."""
        if self.sport is Sport.FOOTBALL:
            return shown_goals(self.scored, self.scored_games, self.games)
        return self.scored if self.scored_games else None

    @property
    def starts_or_none(self) -> int | None:
        """Football starts: null when no game of his says who started (0 would be a guess)."""
        return self.starts if self.starter_games else None

    @property
    def clean_sheets_or_none(self) -> int | None:
        """Clean sheets are of a goalkeeper who started: null as `starts_or_none`."""
        return self.clean_sheets if self.starter_games else None

    @property
    def penalties_or_none(self) -> int | None:
        """Penalties are goals: shown when the goals are."""
        return self.penalties if self.scored_or_none is not None else None

    @property
    def assists_or_none(self) -> int | None:
        return self.assists if self.assist_games else None

    @property
    def yellow_or_none(self) -> int | None:
        return self.yellow if self.card_games else None

    @property
    def red_or_none(self) -> int | None:
        return self.red if self.card_games else None

    @property
    def partial(self) -> bool:
        """Some stat of a game he took part in is unknown (so its sum covers fewer games)."""
        return any(self.known[stat] < self.games for stat in PAGE_STATS)
