"""What one player did in one game, and the totals that add it up (T30, T29).

Pure, over the dataset's rows of **official** games (D82). The season squad and the player page
read the same facts here, so a season's count and the career's can never disagree: `took_part`,
the starting goalkeeper's clean sheet, goals (own goals are nobody's), penalties, assists, cards
(a red is `red` or `second_yellow`) and the points of a line.

Unknown numbers (T29): football counts are always known. A volleyball line without points is
unknown. Basketball points are unknown in a game nobody recorded them in (`rules.unknown_stats`).
The other basketball stats (`PAGE_STATS`) are *recorded* in a game when at least two played Maccabi
lines have a value in it (a shot count is judged by its attempts column): one stray value is not a
record. A sum adds every stored value, recorded game or not, and is shown only when the stat is
recorded in at least half of the games (`MIN_SHARE_RECORDED`).
"""

from collections import defaultdict
from collections.abc import Collection, Container, Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from typing import Any

from maccabipedia.domain import rules
from maccabipedia.domain.enums import Result, Sport
from maccabipedia.domain.models import BasketballLine as BasketballLineRow
from maccabipedia.domain.models import FootballEvent as FootballEventRow
from maccabipedia.domain.models import Game, Lineup, Official
from maccabipedia.domain.models import Period as PeriodRow
from maccabipedia.domain.models import VolleyballLine as VolleyballLineRow

# Football events that show the player was on the pitch (besides starting).
_ON_PITCH_EVENTS = frozenset({"sub_in", "goal", "assist"})
_RED_EVENTS = frozenset({"red", "second_yellow"})
# The stat columns of a basketball line.
BASKETBALL_STATS = tuple(
    name for name in BasketballLineRow.model_fields if name not in ("game_id", "line")
)
# The stats the player page sums (points are `Totals.scored`). A made-shots column is recorded
# exactly when its attempts column is.
SHOT_ATTEMPTS = {"two_made": "two_att", "three_made": "three_att", "ft_made": "ft_att"}
PAGE_STATS = (
    "two_made",
    "two_att",
    "three_made",
    "three_att",
    "ft_made",
    "ft_att",
    "rebounds",
    "assists",
    "steals",
)
# What an appearance sums: `PAGE_STATS` and the three the season leaders list (T42). `Totals`
# stays on `PAGE_STATS`: blocks, turnovers and fouls are not on the player page.
LINE_STATS = (*PAGE_STATS, "blocks", "turnovers", "fouls")
MIN_RECORDED_LINES = 2  # a stat is recorded in a game when this many played Maccabi lines have it
MIN_SHARE_RECORDED = 0.5  # a sum shows when its stat is recorded in this share of the games (T42)
TEN_POINTS = 10  # volleyball: a game with this many points or more counts in `ten_plus`


@dataclass(frozen=True)
class BoxscoreRows:
    """Every boxscore row of one game, as the dataset stores them."""

    lineups: Sequence[Lineup]
    events: Sequence[FootballEventRow] = ()
    basketball: Mapping[int, BasketballLineRow] = field(default_factory=dict)  # by line
    volleyball: Mapping[int, VolleyballLineRow] = field(default_factory=dict)  # by line
    periods: Sequence[PeriodRow] = ()
    officials: Sequence[Official] = ()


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
    points: int | None  # as stored: football goals, else his lines' points; null: none stored
    known_points: int | None  # `points`, null when the game's points are unknown (see above)
    stats: Mapping[str, int]  # basketball: LINE_STATS summed over his lines (null as 0)
    recorded: frozenset[str]  # basketball: the LINE_STATS recorded in the game (he played in)


def _points_known(rows: BoxscoreRows) -> bool:
    """Basketball: the game's points are recorded (not 0 or null on every played line of both
    sides, `rules.unknown_stats`). (``vars`` is the row's own fields: much faster than a dump.)"""
    stats = [
        vars(rows.basketball[line.line])
        for line in rows.lineups
        if line.played and line.line in rows.basketball
    ]
    return "points" not in rules.unknown_stats(stats)


def _recorded_names(stat_rows: Iterable[Any], names: Iterable[str]) -> set[str]:
    """The ``names`` that at least `MIN_RECORDED_LINES` of the rows have a non-zero value in: the
    one rule of "recorded", so one stray value is not a record."""
    counts = dict.fromkeys(names, 0)
    for stat_row in stat_rows:
        for name in counts:
            counts[name] += bool(getattr(stat_row, name))
    return {name for name, count in counts.items() if count >= MIN_RECORDED_LINES}


def _played_stat_rows(sport: Sport, rows: BoxscoreRows) -> list[Any]:
    """The stat rows of the played Maccabi lines of the game (basketball or volleyball)."""
    by_line = rows.basketball if sport is Sport.BASKETBALL else rows.volleyball
    return [
        by_line[line.line]
        for line in rows.lineups
        if line.side == "maccabi" and line.played and line.line in by_line
    ]


def points_recorded(sport: Sport, rows: BoxscoreRows) -> bool:
    """Basketball and volleyball: the game's points are recorded (T42): at least
    `MIN_RECORDED_LINES` played Maccabi lines have some."""
    return bool(_recorded_names(_played_stat_rows(sport, rows), ("points",)))


def recorded_stats(rows: BoxscoreRows) -> frozenset[str]:
    """The `LINE_STATS` recorded in this game (`_recorded_names` over the played Maccabi lines).
    A shot count is judged by its attempts column."""
    recorded = _recorded_names(_played_stat_rows(Sport.BASKETBALL, rows), LINE_STATS)
    for made, attempts in SHOT_ATTEMPTS.items():
        recorded.discard(made)
        if attempts in recorded:
            recorded.add(made)
    return frozenset(recorded)


def appearances(
    sport: Sport, game: Game, rows: BoxscoreRows, only: Container[int] | None = None
) -> dict[int, Appearance]:
    """Every Maccabi person of the game (the opponent's lines are not his), by person ID; with
    ``only``, just those of them."""
    events: dict[int, list[FootballEventRow]] = defaultdict(list)
    for event in rows.events:
        events[event.line].append(event)
    clean = rules.is_clean_sheet(game, sport)
    basketball = sport is Sport.BASKETBALL
    points_known = basketball and _points_known(rows)
    recorded_lines = recorded_stats(rows) if basketball else frozenset[str]()
    by_person: dict[int, list[Lineup]] = defaultdict(list)
    for line in rows.lineups:
        if line.side == "maccabi" and (only is None or line.person_id in only):
            by_person[line.person_id].append(line)
    found: dict[int, Appearance] = {}
    for person_id, lines in by_person.items():
        names = {line.line: {e.event for e in events[line.line]} for line in lines}
        played = {line.line for line in lines if took_part(sport, line, names[line.line])}
        mine = [event for line in lines for event in events[line.line]]
        goals = [e for e in mine if e.event == "goal" and e.how != "own_goal"]
        points: list[int | None] = []
        known_points: list[int | None] = []
        stats = dict.fromkeys(LINE_STATS, 0)
        for line in lines:
            if sport is Sport.FOOTBALL:
                count = sum(
                    1 for e in events[line.line] if e.event == "goal" and e.how != "own_goal"
                )
                points.append(count)
                known_points.append(count)
            elif sport is Sport.BASKETBALL:
                stat_row = rows.basketball.get(line.line)
                points.append(None if stat_row is None else stat_row.points)
                recorded = stat_row is not None and points_known and line.played
                known_points.append(stat_row.points if recorded and stat_row else None)
                if line.line in played and stat_row is not None:
                    for name in LINE_STATS:  # every stored value, recorded game or not
                        stats[name] += getattr(stat_row, name) or 0
            else:
                volley = rows.volleyball.get(line.line)
                points.append(None if volley is None else volley.points)
                known_points.append(None if volley is None else volley.points)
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
            known_points=_sum_known(known_points),
            stats=stats,
            recorded=recorded_lines if played else frozenset(),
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
    assists: int = 0
    yellow: int = 0
    red: int = 0
    clean_sheets: int = 0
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
        if appearance.known_points is not None:
            self.scored += appearance.known_points
            self.scored_games += 1
            if appearance.known_points >= TEN_POINTS:
                self.ten_plus += 1
            self.best = max(self.best or 0, appearance.known_points)
        self.starts += appearance.started
        self.penalties += appearance.penalties
        self.assists += appearance.assists
        self.yellow += appearance.yellow
        self.red += appearance.red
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
            "clean_sheets",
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
        return self.sums[stat] if self.known[stat] >= self.games * MIN_SHARE_RECORDED else None

    @property
    def scored_or_none(self) -> int | None:
        return self.scored if self.scored_games else None

    @property
    def partial(self) -> bool:
        """Some stat of a game he took part in is unknown (so its sum covers fewer games)."""
        return any(self.known[stat] < self.games for stat in PAGE_STATS)
