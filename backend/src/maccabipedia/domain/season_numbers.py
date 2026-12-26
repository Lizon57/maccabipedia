"""The season's numbers (T79): what Maccabi did over a set of official games, in one shape.

Pure. A **number** is one stat over the games of a tab: how many games record it, its total and
its average per game, and (a pair) the opponent's side. The rules, once:

- A total adds **every stored value**, as "שיאנים" and the player page do, so a team's total is
  never below its players'; the **average** uses the recorded games only.
- A stat is shown when it is recorded in half of the games or more (`appearances.is_enough`),
  else its total is null. The result numbers (`score`, `clean_sheets`) come from the shown
  score, not from a boxscore, so they show whenever one game has a score; the page says how many
  do not.
- A name recorded in no game of the season (`unrecorded`), or in half of the games of no tab
  (`sparse`), is left out of every tab.
- Cards (football) are known from `appearances.CARDS_FROM`, in a game with a Maccabi line.
  Basketball stats are known by `appearances.recorded_stats`. Volleyball points are known in a
  game that has stored sets (the build writes all of a game's sets or none).
"""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass

from maccabipedia.domain import appearances, rules
from maccabipedia.domain.appearances import BoxscoreRows
from maccabipedia.domain.enums import Result, Sport
from maccabipedia.domain.models import FootballEvent, Game, Period

SCORE = "score"  # goals, points or sets: the pair of the sport's score
CLEAN_SHEETS = "clean_sheets"
POINTS = "points"  # volleyball: the small points of the sets, a pair
BASKETBALL_NAMES = ("assists", "rebounds", "blocks", "steals", "turnovers", "fouls")

# Every number of a sport, in the order the answer lists them.
NAMES: Mapping[Sport, tuple[str, ...]] = {
    Sport.FOOTBALL: (SCORE, CLEAN_SHEETS, "yellow", "red"),
    Sport.BASKETBALL: (SCORE, *BASKETBALL_NAMES),
    Sport.VOLLEYBALL: (SCORE, POINTS),
}
PAIRS = frozenset({SCORE, POINTS})
RESULT_NAMES = frozenset({SCORE, CLEAN_SHEETS})  # worked out from the shown score


@dataclass(frozen=True)
class Fact:
    """One stat in one game: ``value`` is what is stored (0 when nothing), ``recorded`` whether
    the game knows it."""

    recorded: bool
    value: int = 0
    against: int = 0


@dataclass(frozen=True)
class Number:
    name: str
    recorded: int  # games that record it
    total: int | None  # null: recorded in too few games to show
    average: float | None  # per recorded game; null when the total is null
    against: int | None  # pairs only
    against_average: float | None


def _has_maccabi_line(rows: BoxscoreRows) -> bool:
    return any(line.side == "maccabi" for line in rows.lineups)


def _basketball_sum(rows: BoxscoreRows, name: str) -> int:
    """Every stored value of the Maccabi lines that played (the rule of `appearances`)."""
    total = 0
    for line in rows.lineups:
        stat_row = rows.basketball.get(line.line)
        if line.side == "maccabi" and line.played and stat_row is not None:
            total += getattr(stat_row, name) or 0
    return total


def game_facts(
    sport: Sport, game: Game, rows: BoxscoreRows | None, periods: Sequence[Period]
) -> dict[str, Fact]:
    """What one official game says of each of the sport's numbers. ``periods``: its stored
    quarters or sets (volleyball reads them for the points)."""
    shown = rules.shown_score(game, sport)
    facts: dict[str, Fact] = {
        SCORE: Fact(True, *shown) if shown else Fact(False),
    }
    if sport is Sport.FOOTBALL:
        facts[CLEAN_SHEETS] = Fact(shown is not None, int(rules.is_clean_sheet(game, sport)))
        mine: list[FootballEvent] = []
        cards = rows is not None and _has_maccabi_line(rows) and appearances.cards_known(rows)
        if rows is not None and cards:
            maccabi = {line.line for line in rows.lineups if line.side == "maccabi"}
            mine = [event for event in rows.events if event.line in maccabi]
        facts["yellow"] = Fact(cards, sum(e.event == "yellow" for e in mine))
        facts["red"] = Fact(cards, sum(e.event in ("red", "second_yellow") for e in mine))
    elif sport is Sport.BASKETBALL and rows is not None:
        recorded = appearances.recorded_stats(rows)
        for name in BASKETBALL_NAMES:
            facts[name] = Fact(name in recorded, _basketball_sum(rows, name))
    elif sport is Sport.VOLLEYBALL and periods:
        ours, theirs = rules.volleyball_total_points((p.maccabi, p.opponent) for p in periods)
        facts[POINTS] = Fact(True, ours, theirs)
    return facts


def _number(name: str, games: int, facts: Sequence[Mapping[str, Fact]]) -> Number:
    mine = [fact for found in facts if (fact := found.get(name)) is not None]
    known = [fact for fact in mine if fact.recorded]
    recorded = len(known)
    pair = name in PAIRS
    if name in RESULT_NAMES:
        shown = recorded > 0
    else:
        shown = appearances.is_enough(recorded, games) and recorded > 0
    if not shown:
        return Number(name, recorded, None, None, None, None)
    total = sum(fact.value for fact in mine)
    against = sum(fact.against for fact in mine) if pair else None
    # Only a pair and a stat taken from boxscores have an average; clean sheets are a share.
    average = None if name == CLEAN_SHEETS else sum(f.value for f in known) / recorded
    against_average = sum(f.against for f in known) / recorded if pair else None
    return Number(name, recorded, total, average, against, against_average)


def numbers_of(sport: Sport, games: int, facts: Sequence[Mapping[str, Fact]]) -> dict[str, Number]:
    """Every number of the sport over the ``games`` of one tab, ``facts`` being those games'
    facts (a game with none of a stat is simply not recorded in it)."""
    return {name: _number(name, games, facts) for name in NAMES[sport]}


def left_out(sport: Sport, tabs: Mapping[str, Mapping[str, Number]]) -> tuple[list[str], list[str]]:
    """``(unrecorded, sparse)``: the names recorded in no game of the season, and those recorded
    in some but in half of the games of no tab. Result numbers are never left out."""
    unrecorded: list[str] = []
    sparse: list[str] = []
    for name in NAMES[sport]:
        if name in RESULT_NAMES:
            continue
        if all(tab[name].recorded == 0 for tab in tabs.values()):
            unrecorded.append(name)
        elif all(tab[name].total is None for tab in tabs.values()):
            sparse.append(name)
    return unrecorded, sparse


def shows_draws(sport: Sport, results: Sequence[Result | None]) -> bool:
    """Football always; basketball only when the season has a draw; volleyball never."""
    if sport is Sport.FOOTBALL:
        return True
    return sport is Sport.BASKETBALL and Result.DRAW in results
