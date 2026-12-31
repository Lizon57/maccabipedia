"""Boxscore rows -> the `Boxscore` response model. Store-agnostic and pure (D65).

It takes the sport's facts, the game and its `BoxscoreRows`. The derived facts
(the side an own goal counts for, the running score, extra time, an unknown basketball stat,
the volleyball points total) come only from `domain/rules.py`.
"""

from collections.abc import Mapping

from maccabipedia.api.parts.assemble import person_ref
from maccabipedia.api.parts.facts import SportFacts
from maccabipedia.api.schemas.common import Score
from maccabipedia.api.schemas.game import (
    BasketballLine,
    Boxscore,
    FootballEvent,
    Period,
    PlayerLine,
    Side,
)
from maccabipedia.domain import rules
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.known import BASKETBALL_STATS, BoxscoreRows, recorded_stats
from maccabipedia.domain.models import Game, SideName
from maccabipedia.text.names import MACCABI_NAME

SIDES: tuple[SideName, SideName] = ("maccabi", "opponent")


def _basketball_lines(rows: BoxscoreRows) -> dict[int, BasketballLine]:
    """Each line's stats; a stat the game did not record (`known.recorded_stats`, the one
    rule of "known") is null. Minutes are known when any played line has them."""
    lineups, stats = rows.lineups, rows.basketball
    known = recorded_stats(rows)
    if any(stats[line.line].minutes for line in lineups if line.played and line.line in stats):
        known |= {"minutes"}
    unknown = set(BASKETBALL_STATS) - known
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
            counts_for = goals[goal_index][0]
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


def boxscore(facts: SportFacts, game: Game, rows: BoxscoreRows) -> Boxscore | None:
    """The game's boxscore; players may be empty (a known coach or period still shows).

    Null when the game has nothing at all, or is awarded and has no player rows.
    """
    if not rows.lineups and (game.awarded is not None or not (rows.periods or rows.officials)):
        return None
    sport, people, pages = facts.sport, facts.people, facts.pages.players
    opponent_name = facts.refs.teams[game.opponent_id].name
    side_of: dict[int, SideName] = {line.line: line.side for line in rows.lineups}
    basketball = _basketball_lines(rows) if sport is Sport.BASKETBALL else {}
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
                # an opponent's coach never has a page
                coach=None
                if coach is None
                else person_ref(
                    people[coach.person_id], facts.pages.coaches if side == "maccabi" else ()
                ),
                total_points=total,
                players=[
                    PlayerLine(
                        line=line.line,
                        person=person_ref(people[line.person_id], pages),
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
        events=_events(rows, side_of, rules.played_score(game)) if football else [],
        extra_time=(
            rules.has_extra_time(e.minute for e in rows.events)
            if football and rows.lineups
            else None
        ),
    )
