"""Season leaders (T42): who led a season in each stat. Pure, over the appearances of games.

A list is **recorded** in a game when the game has the data for it (unknown is not zero): football's
appearances when a Maccabi line took part, its goals when the game's goals are known
(`known.goals_known`), its assists and yellows when the game is after `ASSISTS_FROM` and
`CARDS_FROM` and has a Maccabi line; basketball's stats and points by `known.recorded_stats`,
volleyball's points when `MIN_RECORDED_LINES` played Maccabi lines have some. A points sum adds
the points of the lines he played in the games whose points are known (`Appearance.points`), as
the squad card does, so a leader's number agrees with his card; the list says in how many games it
was recorded.

A season page names a leader only when the list is recorded in `MIN_SHARE_NAMED` of the kind's
games (`is_named`); the opponent page keeps its lists with the count of games.
"""

from collections.abc import Collection, Mapping
from dataclasses import dataclass, field
from typing import Literal

from maccabipedia.domain import known
from maccabipedia.domain.appearances import Appearance
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.known import BoxscoreRows
from maccabipedia.domain.models import Game

LeaderStatName = Literal[
    "appearances",
    "goals",
    "assists",
    "yellow",
    "points",
    "rebounds",
    "blocks",
    "steals",
    "turnovers",
    "fouls",
]
# The lists of each sport, in the order the page shows them.
LISTS: Mapping[Sport, tuple[LeaderStatName, ...]] = {
    Sport.FOOTBALL: ("appearances", "goals", "assists", "yellow"),
    Sport.BASKETBALL: (
        "appearances",
        "points",
        "assists",
        "rebounds",
        "blocks",
        "steals",
        "turnovers",
        "fouls",
    ),
    Sport.VOLLEYBALL: ("appearances", "points"),
}
_BASKETBALL_LINE_LISTS: tuple[LeaderStatName, ...] = (
    "assists",
    "rebounds",
    "blocks",
    "steals",
    "turnovers",
    "fouls",
)
MIN_SHARE_NAMED = 0.8  # a season names a list's leaders when it is recorded in this share of games


def is_named(recorded: int, games: int) -> bool:
    """Season page: the list is recorded in enough of the kind's games to name its leaders. Below
    this the page says there is not enough data (not that there is none)."""
    return games > 0 and recorded >= games * MIN_SHARE_NAMED


def value_of(sport: Sport, stat: LeaderStatName, appearance: Appearance) -> int:
    """One person's number in one list for one game (an unknown number is 0 here)."""
    if stat == "appearances":
        return int(appearance.took_part)
    if stat == "points":
        return appearance.points or 0
    if sport is Sport.FOOTBALL:  # goals, assists, yellow: of the games the stat is known in
        if stat == "assists":
            return appearance.assists if appearance.assists_known else 0
        if stat == "yellow":
            return appearance.yellow if appearance.cards_known else 0
        return appearance.goals
    return appearance.stats[stat]


def recorded_lists(
    sport: Sport, game: Game, rows: BoxscoreRows, took_part: bool
) -> frozenset[LeaderStatName]:
    """The lists the game has data for. ``took_part``: some Maccabi line played."""
    recorded: set[LeaderStatName] = {"appearances"} if took_part else set()
    if sport is Sport.FOOTBALL:
        if any(line.side == "maccabi" for line in rows.lineups):
            if known.goals_known(game, rows):
                recorded.add("goals")
            if known.assists_known(rows):
                recorded.add("assists")
            if known.cards_known(rows):
                recorded.add("yellow")
        return frozenset(recorded)
    if known.points_recorded(sport, rows):
        recorded.add("points")
    if sport is Sport.BASKETBALL:
        stats = known.recorded_stats(rows)
        recorded.update(stat for stat in _BASKETBALL_LINE_LISTS if stat in stats)
    return frozenset(recorded)


@dataclass
class Tally:
    """One set of games (a kind of competition, or all of them)."""

    sport: Sport
    games: int = 0
    # list -> games it is recorded in
    recorded: dict[LeaderStatName, int] = field(default_factory=dict)
    # list -> person -> sum
    totals: dict[LeaderStatName, dict[int, int]] = field(default_factory=dict)

    def __post_init__(self) -> None:
        for stat in LISTS[self.sport]:
            self.recorded[stat] = 0
            self.totals[stat] = {}

    def add(
        self,
        game: Game,
        rows: BoxscoreRows | None,
        found: Mapping[int, Appearance],
        took_part: bool,
    ) -> None:
        """Add one official game. ``rows``: its boxscore rows, none when it has none; ``found``:
        its Maccabi people's appearances (the ones to count)."""
        self.games += 1
        if rows is None:
            return
        for stat in recorded_lists(self.sport, game, rows, took_part):
            self.recorded[stat] += 1
        for person, appearance in found.items():
            for stat, totals in self.totals.items():
                value = value_of(self.sport, stat, appearance)
                if value:
                    totals[person] = totals.get(person, 0) + value


def ordered(totals: Mapping[int, int], names: Mapping[int, str]) -> list[tuple[int, int]]:
    """``(person, value)`` of every person above 0: the best first, a tie by name (then ID), so a
    tie cut at a row count is stable."""
    return sorted(
        ((person, value) for person, value in totals.items() if value > 0),
        key=lambda item: (-item[1], names[item[0]], item[0]),
    )


def took_part_in(found: Collection[Appearance]) -> bool:
    """Some Maccabi person of the game played."""
    return any(appearance.took_part for appearance in found)
