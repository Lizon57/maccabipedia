"""What one player did in one game, and the totals that add it up (T30, T29).

Pure, over the dataset's rows of **official** games (D82). The season squad and the player page
read the same facts here, so a season's count and the career's can never disagree: `took_part`,
the starting goalkeeper's clean sheet, goals (own goals are nobody's), penalties, assists, cards
(a red is `red` or `second_yellow`) and the points of a line.

Unknown numbers (T29): a volleyball line without points is unknown (football's are below). A
basketball stat, points included, is *recorded* in a game by `recorded_stats`: one stray value is
not a record. A sum adds every stored value, recorded game or not, and is shown only
when the stat is recorded in at least half of the games (`MIN_SHARE_RECORDED`).

Old football (T32): a game's goals are *known* when the goal events that count for Maccabi reach
its score (`goals_known`); assists and cards are known in the seasons whose start year is
`ASSISTS_FROM` or later and `CARDS_FROM` or later (`BoxscoreRows.season_start`, never the date: a
September game of 1971/72 is not in 1972/73). A goals total is null when known in under half of the
row's games, else the sum; assists and cards are null when no game of the row is in such a season,
else the sum of those games. A row is *partial* (the page's `*`) when it has a game not known.
"""

from collections import defaultdict
from collections.abc import Collection, Container, Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from functools import cached_property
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
# The start year of the first season (1972 is 1972/73) from which football assists, and yellow and
# red cards, were written down on the wiki (confirmed by the owner). Change them here only.
ASSISTS_FROM = 1972
CARDS_FROM = 1971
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
    # The start year of the game's season (1972 for 1972/73), filled by the store. Football needs
    # it to tell whether assists and cards are known; a missing year fails there, never reads as
    # known.
    season_start: int | None = None

    @cached_property
    def recorded_stats(self) -> frozenset[str]:
        """`recorded_stats(rows)`, worked out once on first use and kept: the rows are frozen
        and nobody changes the lists and dicts they hold after the store builds them (T76)."""
        return _recorded_stats(self)

    @cached_property
    def events_by_line(self) -> Mapping[int, Sequence[FootballEventRow]]:
        """The events grouped by the lineup line they belong to, once (read with ``.get``)."""
        grouped: dict[int, list[FootballEventRow]] = defaultdict(list)
        for event in self.events:
            grouped[event.line].append(event)
        return dict(grouped)

    @cached_property
    def maccabi_goals(self) -> tuple[bool, int]:
        """Football: whether the game has a Maccabi line, and how many goal events count for
        Maccabi (its own goals and the opponent's own goals), once: what `goals_known` compares
        with the score."""
        side_of = {line.line: line.side for line in self.lineups}
        counted = sum(
            1
            for event in self.events
            if event.event == "goal"
            and event.line in side_of
            and rules.goal_counts_for(side_of[event.line], event.how) == "maccabi"
        )
        return "maccabi" in side_of.values(), counted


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
    # Football (T32): the numbers above are all known in this game (else they are what is stored).
    goals_known: bool = True
    assists_known: bool = True
    cards_known: bool = True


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
    """Basketball and volleyball: the game's points are recorded (T42, T32): basketball by the
    one rule of `recorded_stats`, volleyball by `MIN_RECORDED_LINES` played Maccabi lines."""
    if sport is Sport.BASKETBALL:
        return "points" in recorded_stats(rows)
    return bool(_recorded_names(_played_stat_rows(sport, rows), ("points",)))


def recorded_stats(rows: BoxscoreRows) -> frozenset[str]:
    """Basketball: the stats that are known in this game, kept on the rows (`_recorded_stats` works
    them out once)."""
    return rows.recorded_stats


def _recorded_stats(rows: BoxscoreRows) -> frozenset[str]:
    """Basketball: the stats (points and `LINE_STATS`) that are known in this game. The one rule,
    here only: a stat is known when `MIN_RECORDED_LINES` played Maccabi lines have it, or when
    the game's rebounds are known (by that same count) and any played line of either side has it
    (a game whose box was kept at all has real values on one line). A shot count is judged by
    its attempts column."""
    names = ("points", *LINE_STATS)
    recorded = _recorded_names(_played_stat_rows(Sport.BASKETBALL, rows), names)
    if "rebounds" in recorded:
        every_line = [
            rows.basketball[line.line]
            for line in rows.lineups
            if line.played and line.line in rows.basketball
        ]
        recorded |= _any_has(every_line, names)
    for made, attempts in SHOT_ATTEMPTS.items():
        recorded.discard(made)
        if attempts in recorded:
            recorded.add(made)
    return frozenset(recorded)


def _any_has(stat_rows: Iterable[Any], names: Iterable[str]) -> set[str]:
    """The ``names`` that at least one of the rows has a non-zero value in."""
    return {name for name in names if any(getattr(stat_row, name) for stat_row in stat_rows)}


def _season_from(rows: BoxscoreRows, first_year: int) -> bool:
    if rows.season_start is None:
        raise ValueError("a football boxscore needs the start year of its season")
    return rows.season_start >= first_year


def assists_known(rows: BoxscoreRows) -> bool:
    """Football: assists were written down in the season of this game (from `ASSISTS_FROM`)."""
    return _season_from(rows, ASSISTS_FROM)


def cards_known(rows: BoxscoreRows) -> bool:
    """Football: cards were written down in the season of this game (from `CARDS_FROM`)."""
    return _season_from(rows, CARDS_FROM)


def goals_known(game: Game, rows: BoxscoreRows) -> bool:
    """Football: the game has Maccabi lines and the goal events that count for Maccabi (its own
    goals and the opponent's own goals) reach Maccabi's score; a score of 0 needs no event.

    An awarded game with a Maccabi lineup is known: its score is the award (3:0), not goals
    scored, so the events never match it; what the wiki lists is what was scored."""
    has_maccabi, counted = rows.maccabi_goals
    if not has_maccabi:
        return False
    if game.awarded is not None:
        return True
    shown = rules.shown_score(game, Sport.FOOTBALL)
    if shown is None:
        return False
    return counted >= shown[0]


def is_enough(known: int, games: int) -> bool:
    """A stat known in ``known`` of ``games`` games is shown: the half rule, once (T79). A sum
    adds every stored value; this says whether it may be shown at all."""
    return known >= games * MIN_SHARE_RECORDED


def shown_goals(goals: int, known_games: int, games: int) -> int | None:
    """Football goals of a row (a season, a career, a card): null when known in under
    `MIN_SHARE_RECORDED` of its ``games``, else the sum. The one rule of the season squad and the
    player page; ``known_games < games`` is the partial mark."""
    return goals if is_enough(known_games, games) else None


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
    }  # `recorded`: the page stats; points are `known_points`
    football = sport is Sport.FOOTBALL
    known_goals = football and goals_known(game, rows)
    known_assists = not football or assists_known(rows)
    known_cards = not football or cards_known(rows)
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
        known_points: list[int | None] = []
        stats = dict.fromkeys(LINE_STATS, 0)
        for line in lines:
            if sport is Sport.FOOTBALL:
                count = sum(
                    1
                    for e in events.get(line.line, ())
                    if e.event == "goal" and e.how != "own_goal"
                )
                points.append(count)
                known_points.append(count if known_goals else None)
            elif sport is Sport.BASKETBALL:
                stat_row = rows.basketball.get(line.line)
                points.append(None if stat_row is None else stat_row.points)
                recorded = stat_row is not None and "points" in known_stats and line.played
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
            goals_known=known_goals or not football,
            assists_known=known_assists,
            cards_known=known_cards,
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
        elif appearance.known_points is not None:
            self.scored += appearance.known_points
            self.scored_games += 1
            if appearance.known_points >= TEN_POINTS:
                self.ten_plus += 1
            self.best = max(self.best or 0, appearance.known_points)
        self.starts += appearance.started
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
