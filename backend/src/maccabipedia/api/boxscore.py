"""Boxscore rows -> the `Boxscore` response model. Store-agnostic and pure (D65).

A store collects one game's rows into `BoxscoreRows` and calls `boxscore`. The derived facts
(the side an own goal counts for, the running score, extra time, an unknown basketball stat,
the volleyball points total) come only from `domain/rules.py`.
"""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field

from maccabipedia.api.schemas import (
    BasketballLine,
    Boxscore,
    FootballEvent,
    Period,
    PersonRef,
    PlayerLine,
    Score,
    Side,
    SideName,
)
from maccabipedia.domain import rules
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import BasketballLine as BasketballLineRow
from maccabipedia.domain.models import FootballEvent as FootballEventRow
from maccabipedia.domain.models import Lineup, Official, Person
from maccabipedia.domain.models import Period as PeriodRow
from maccabipedia.domain.models import VolleyballLine as VolleyballLineRow
from maccabipedia.text.names import is_placeholder_name

MACCABI_NAME = "מכבי תל אביב"
SIDES: tuple[SideName, SideName] = ("maccabi", "opponent")
BASKETBALL_STATS = tuple(
    name for name in BasketballLineRow.model_fields if name not in ("game_id", "line")
)


@dataclass(frozen=True)
class BoxscoreRows:
    """Every boxscore row of one game, as the dataset stores them."""

    lineups: Sequence[Lineup]
    events: Sequence[FootballEventRow] = ()
    basketball: Mapping[int, BasketballLineRow] = field(default_factory=dict)  # by line
    volleyball: Mapping[int, VolleyballLineRow] = field(default_factory=dict)  # by line
    periods: Sequence[PeriodRow] = ()
    officials: Sequence[Official] = ()


def _person(person: Person) -> PersonRef:
    return PersonRef(id=person.id, name=person.name, placeholder=is_placeholder_name(person.name))


def _basketball_lines(
    lineups: Sequence[Lineup], stats: Mapping[int, BasketballLineRow]
) -> dict[int, BasketballLine]:
    """Each line's stats; a stat nobody recorded (0 or null on every played line) is null."""
    played = [
        stats[line.line].model_dump(include=set(BASKETBALL_STATS))
        for line in lineups
        if line.played and line.line in stats
    ]
    unknown = rules.unknown_stats(played)
    return {
        line.line: BasketballLine.model_validate(
            {
                name: None if name in unknown else getattr(stats[line.line], name)
                for name in BASKETBALL_STATS
            }
        )
        for line in lineups
        if line.line in stats
    }


def _events(
    rows: BoxscoreRows, side_of: Mapping[int, SideName], played: tuple[int, int] | None
) -> list[FootballEvent]:
    """The events in the wiki's order, goals with the side they count for and the score after."""
    goals = [
        (rules.goal_counts_for(side_of[event.line], event.how), event.minute)
        for event in rows.events
        if event.event == "goal"
    ]
    scores = rules.running_scores(goals, played)
    found: list[FootballEvent] = []
    goal_index = 0
    for event in rows.events:
        counts_for: SideName | None = None
        score_after: Score | None = None
        if event.event == "goal":
            counts_for = "maccabi" if goals[goal_index][0] == "maccabi" else "opponent"
            if scores is not None:
                score_after = Score(maccabi=scores[goal_index][0], opponent=scores[goal_index][1])
            goal_index += 1
        found.append(
            FootballEvent(
                line=event.line,
                side=side_of[event.line],
                event=event.event,
                how=event.how,
                minute=event.minute,
                counts_for=counts_for,
                score_after=score_after,
            )
        )
    return found


def boxscore(
    sport: Sport,
    rows: BoxscoreRows,
    opponent_name: str,
    played: tuple[int, int] | None,
    people: Mapping[int, Person],
) -> Boxscore | None:
    """The game's boxscore; null when the game has no player rows."""
    if not rows.lineups:
        return None
    side_of: dict[int, SideName] = {line.line: line.side for line in rows.lineups}
    basketball = (
        _basketball_lines(rows.lineups, rows.basketball) if sport is Sport.BASKETBALL else {}
    )
    coaches = {official.side: official for official in rows.officials}
    periods = [
        Period(kind=p.kind, number=p.number, maccabi=p.maccabi, opponent=p.opponent)
        for p in rows.periods
    ]
    sides: list[Side] = []
    for side in SIDES:
        coach = coaches.get(side)
        total: int | None = None
        if sport is Sport.VOLLEYBALL and rows.periods:
            totals = rules.volleyball_total_points((p.maccabi, p.opponent) for p in rows.periods)
            total = totals[0] if side == "maccabi" else totals[1]
        sides.append(
            Side(
                side=side,
                team_name=MACCABI_NAME if side == "maccabi" else opponent_name,
                coach=None if coach is None else _person(people[coach.person_id]),
                total_points=total,
                players=[
                    PlayerLine(
                        line=line.line,
                        person=_person(people[line.person_id]),
                        number=line.number,
                        starter=line.starter,
                        captain=line.captain,
                        goalkeeper=line.goalkeeper,
                        played=line.played,
                        basketball=basketball.get(line.line),
                        points=(
                            rows.volleyball[line.line].points
                            if sport is Sport.VOLLEYBALL and line.line in rows.volleyball
                            else None
                        ),
                    )
                    for line in rows.lineups
                    if line.side == side
                ],
            )
        )
    football = sport is Sport.FOOTBALL
    return Boxscore(
        sides=sides,
        periods=periods,
        events=_events(rows, side_of, played) if football else [],
        extra_time=rules.has_extra_time(e.minute for e in rows.events) if football else None,
    )
