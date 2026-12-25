"""Season leaders (T42): who led a season in each stat. Pure, over the appearances of games.

A list is **recorded** in a game when the game has the data for it (unknown is not zero): football's
appearances when a Maccabi line took part, its goals, assists and yellows when the game has any
Maccabi line; basketball's stats and both sports' points when `MIN_RECORDED_LINES` played Maccabi
lines have some (`appearances`). A sum adds every stored value, recorded game or not, as the squad
does, so a leader's number agrees with his card; the list says in how many games it was recorded.
"""

from collections.abc import Collection, Mapping
from dataclasses import dataclass, field

from maccabipedia.domain import appearances
from maccabipedia.domain.appearances import Appearance, BoxscoreRows
from maccabipedia.domain.enums import Sport

# The lists of each sport, in the order the page shows them.
LISTS: Mapping[Sport, tuple[str, ...]] = {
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
_BASKETBALL_LINE_LISTS = frozenset(
    {"assists", "rebounds", "blocks", "steals", "turnovers", "fouls"}
)
_FOOTBALL_EVENT_LISTS = ("goals", "assists", "yellow")


def value_of(sport: Sport, stat: str, appearance: Appearance) -> int:
    """One person's number in one list for one game (an unknown number is 0 here)."""
    if stat == "appearances":
        return int(appearance.took_part)
    if stat == "points":
        return appearance.points or 0
    if sport is Sport.FOOTBALL:
        return int(getattr(appearance, stat))  # goals, assists, yellow
    return appearance.stats[stat]


def recorded_lists(sport: Sport, rows: BoxscoreRows, took_part: bool) -> frozenset[str]:
    """The lists the game has data for. ``took_part``: some Maccabi line played."""
    recorded = {"appearances"} if took_part else set[str]()
    if sport is Sport.FOOTBALL:
        if any(line.side == "maccabi" for line in rows.lineups):
            recorded.update(_FOOTBALL_EVENT_LISTS)
        return frozenset(recorded)
    if appearances.points_recorded(sport, rows):
        recorded.add("points")
    if sport is Sport.BASKETBALL:
        recorded.update(appearances.recorded_stats(rows) & _BASKETBALL_LINE_LISTS)
    return frozenset(recorded)


@dataclass
class Tally:
    """One set of games (a kind of competition, or all of them)."""

    sport: Sport
    games: int = 0
    recorded: dict[str, int] = field(default_factory=dict)  # list -> games it is recorded in
    totals: dict[str, dict[int, int]] = field(default_factory=dict)  # list -> person -> sum

    def __post_init__(self) -> None:
        for stat in LISTS[self.sport]:
            self.recorded[stat] = 0
            self.totals[stat] = {}

    def add(
        self, rows: BoxscoreRows | None, found: Mapping[int, Appearance], took_part: bool
    ) -> None:
        """Add one official game. ``rows``: its boxscore rows, none when it has none; ``found``:
        its Maccabi people's appearances (the ones to count)."""
        self.games += 1
        if rows is None:
            return
        for stat in recorded_lists(self.sport, rows, took_part):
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
