"""What is *known* in a game's boxscore (T29, T32, T42, T73): the one place of these rules.

Unknown numbers (T29): a volleyball line without points is unknown (football's are below). A
basketball stat, points included, is *recorded* in a game by `recorded_stats`: one stray value is
not a record. A stat sum (not points) adds every stored value, recorded game or not, and is shown
only when the stat is recorded in at least half of the games (`MIN_SHARE_RECORDED`, `is_enough`).
Points add only the lines he played, in games whose points are known (`Appearance.points`).

Old football (T32): a game's goals are *known* when the goal events that count for Maccabi reach
its score (`goals_known`); assists and cards are known in the seasons whose start year is
`ASSISTS_FROM` or later and `CARDS_FROM` or later (`BoxscoreRows.season_start`, never the date: a
September game of 1971/72 is not in 1972/73). A goals total is null when known in under half of the
row's games, else the sum; assists and cards are null when no game of the row is in such a season,
else the sum of those games. A row is *partial* (the page's `*`) when it has a game not known.
"""

from collections import defaultdict
from collections.abc import Callable, Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from functools import cached_property
from types import MappingProxyType

from maccabipedia.domain import rules
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import BasketballLine as BasketballLineRow
from maccabipedia.domain.models import FootballEvent as FootballEventRow
from maccabipedia.domain.models import Game, Lineup, Official
from maccabipedia.domain.models import Period as PeriodRow
from maccabipedia.domain.models import VolleyballLine as VolleyballLineRow

type _StatRow = BasketballLineRow | VolleyballLineRow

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

    def filled(self, sport: Sport) -> BoxscoreRows:
        """These rows with what the sport's answers read worked out now: a store's rows are
        shared by all requests and must not change under them."""
        _ = self.events_by_line
        if sport is Sport.FOOTBALL:
            _ = self.maccabi_goals
        elif sport is Sport.BASKETBALL:
            _ = self.recorded_stats
        return self

    @cached_property
    def recorded_stats(self) -> frozenset[str]:
        """`recorded_stats(rows)`, worked out once and kept (for a store's rows `filled` does
        it at load): the rows are frozen and nobody changes the lists and dicts they hold after
        the store builds them (T76)."""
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


def grouped[T](rows: Iterable[T], key: Callable[[T], int]) -> dict[int, list[T]]:
    """The rows by ``key``, each group in the rows' order."""
    groups: dict[int, list[T]] = defaultdict(list)
    for row in rows:
        groups[key(row)].append(row)
    return dict(groups)


def boxes_by_game(
    sport: Sport,
    lineups: Iterable[Lineup],
    events: Iterable[FootballEventRow],
    season_start: Mapping[int, int],
    basketball: Iterable[BasketballLineRow] = (),
    volleyball: Iterable[VolleyballLineRow] = (),
    periods: Mapping[int, Sequence[PeriodRow]] = MappingProxyType({}),
    officials: Mapping[int, Sequence[Official]] = MappingProxyType({}),
) -> dict[int, BoxscoreRows]:
    """One `BoxscoreRows` per game that has player rows (rows keep their order), with what it
    works out already worked out. ``season_start``: game ID -> the start year of its season.
    Who took part needs only the lineups and the events; the rest is for a game's answers."""
    by_game = grouped(events, lambda row: row.game_id)
    basketball_lines = grouped(basketball, lambda row: row.game_id)
    volleyball_lines = grouped(volleyball, lambda row: row.game_id)
    return {
        game_id: BoxscoreRows(
            lineups=rows,
            events=by_game.get(game_id, []),
            basketball={stat.line: stat for stat in basketball_lines.get(game_id, ())},
            volleyball={points.line: points for points in volleyball_lines.get(game_id, ())},
            periods=periods.get(game_id, []),
            officials=officials.get(game_id, []),
            season_start=season_start.get(game_id),
        ).filled(sport)
        for game_id, rows in grouped(lineups, lambda row: row.game_id).items()
    }


def _recorded_names(stat_rows: Iterable[_StatRow], names: Iterable[str]) -> set[str]:
    """The ``names`` that at least `MIN_RECORDED_LINES` of the rows have a non-zero value in: the
    one rule of "recorded", so one stray value is not a record."""
    counts = dict.fromkeys(names, 0)
    for stat_row in stat_rows:
        for name in counts:
            counts[name] += bool(getattr(stat_row, name))
    return {name for name, count in counts.items() if count >= MIN_RECORDED_LINES}


def _played_stat_rows(sport: Sport, rows: BoxscoreRows) -> list[_StatRow]:
    """The stat rows of the played Maccabi lines of the game (basketball or volleyball)."""
    by_line: Mapping[int, _StatRow] = (
        rows.basketball if sport is Sport.BASKETBALL else rows.volleyball
    )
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


def _any_has(stat_rows: Iterable[_StatRow], names: Iterable[str]) -> set[str]:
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


def starters_known(rows: BoxscoreRows) -> bool:
    """Football: the game says who started, because some Maccabi line is marked a starter. Else
    "0 starts" would be a guess, not a fact (T73)."""
    return any(line.side == "maccabi" and line.starter is True for line in rows.lineups)


def is_enough(known: int, games: int) -> bool:
    """A stat known in ``known`` of ``games`` games is shown: the half rule, once (T79). A sum
    adds every stored value; this says whether it may be shown at all."""
    return known >= games * MIN_SHARE_RECORDED


def shown_goals(goals: int, known_games: int, games: int) -> int | None:
    """Football goals of a row (a season, a career, a card): null when known in under
    `MIN_SHARE_RECORDED` of its ``games``, else the sum. The one rule of the season squad and the
    player page; ``known_games < games`` is the partial mark."""
    return goals if is_enough(known_games, games) else None
