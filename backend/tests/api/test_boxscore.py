"""`api/boxscore.py`: dataset rows -> the `Boxscore` response (T15)."""

import pytest

from maccabipedia.api.boxscore import boxscore
from maccabipedia.api.schemas.game import Boxscore
from maccabipedia.domain.appearances import BoxscoreRows
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import (
    BasketballLine,
    FootballEvent,
    Lineup,
    Official,
    Period,
    Person,
    VolleyballLine,
)

PEOPLE = {
    1: Person(id=1, name="דני כהן", is_stub=False, stub_sport=None),
    2: Person(id=2, name="לא-ידוע-האקן", is_stub=True, stub_sport=Sport.FOOTBALL),
    3: Person(id=3, name="רון בר", is_stub=True, stub_sport=Sport.FOOTBALL),
    4: Person(id=4, name="מאמן מכבי", is_stub=False, stub_sport=None),
}


def lineup(line: int, side: str, person: int, **fields: object) -> Lineup:
    base: dict[str, object] = {
        "game_id": 7,
        "line": line,
        "side": side,
        "person_id": person,
        "number": None,
        "starter": None,
        "captain": False,
        "goalkeeper": None,
        "played": None,
    }
    return Lineup.model_validate({**base, **fields})


def event(line: int, kind: str, minute: int | None, how: str | None = None) -> FootballEvent:
    return FootballEvent(game_id=7, line=line, event=kind, how=how, minute=minute)  # type: ignore[arg-type]


FOOTBALL_LINES = [
    lineup(1, "maccabi", 1, starter=True, goalkeeper=False),
    lineup(2, "opponent", 3, starter=True, goalkeeper=False),
    lineup(3, "opponent", 2, starter=False, goalkeeper=False),
]


def football(events: list[FootballEvent], played: tuple[int, int] | None) -> Boxscore:
    rows = BoxscoreRows(lineups=FOOTBALL_LINES, events=events)
    box = boxscore(Sport.FOOTBALL, rows, "הפועל חולון", played, PEOPLE, frozenset())
    assert box is not None
    return box


def test_a_game_with_no_player_rows_has_no_boxscore() -> None:
    assert (
        boxscore(Sport.FOOTBALL, BoxscoreRows(lineups=[]), "x", (1, 0), PEOPLE, frozenset()) is None
    )


def test_a_known_coach_alone_makes_a_boxscore_with_empty_sides() -> None:
    rows = BoxscoreRows(
        lineups=[], officials=[Official(game_id=7, person_id=4, role="head_coach", side="maccabi")]
    )
    box = boxscore(Sport.FOOTBALL, rows, "x", (1, 0), PEOPLE, frozenset())
    assert box is not None
    assert [s.players for s in box.sides] == [[], []]
    assert [s.coach.name if s.coach else None for s in box.sides] == ["מאמן מכבי", None]
    assert box.extra_time is None and box.events == []


def test_periods_alone_make_a_boxscore_and_total_the_sets() -> None:
    periods = [Period(game_id=7, kind="set", number=1, maccabi=25, opponent=20)]
    rows = BoxscoreRows(lineups=[], periods=periods)
    box = boxscore(Sport.VOLLEYBALL, rows, "x", None, PEOPLE, frozenset())
    assert box is not None and len(box.periods) == 1
    assert [s.total_points for s in box.sides] == [25, 20]


def test_an_awarded_game_with_no_player_rows_has_no_boxscore_even_with_a_coach() -> None:
    rows = BoxscoreRows(
        lineups=[], officials=[Official(game_id=7, person_id=4, role="head_coach", side="maccabi")]
    )
    assert boxscore(Sport.FOOTBALL, rows, "x", (3, 0), PEOPLE, frozenset(), awarded=True) is None


def test_football_sides_lines_events_and_the_running_score() -> None:
    events = [event(2, "goal", 70, "own_goal"), event(1, "goal", 10), event(1, "yellow", 30)]
    box = football(events, (2, 0))
    assert [(s.side, s.team_name) for s in box.sides] == [
        ("maccabi", "מכבי תל אביב"),
        ("opponent", "הפועל חולון"),
    ]
    assert [p.line for s in box.sides for p in s.players] == [1, 2, 3]
    goals = [e for e in box.events if e.event == "goal"]
    assert [(e.side, e.counts_for) for e in goals] == [
        ("opponent", "maccabi"),
        ("maccabi", "maccabi"),
    ]
    assert [e.score_after and (e.score_after.maccabi, e.score_after.opponent) for e in goals] == [
        (2, 0),
        (1, 0),
    ]
    assert box.events[2].counts_for is None and box.events[2].score_after is None
    assert box.extra_time is False
    assert [p.person.placeholder for p in box.sides[1].players] == [False, True]


def test_extra_time_comes_from_a_minute_above_100() -> None:
    assert football([event(1, "goal", 119)], (1, 0)).extra_time is True


def basketball_rows(points: tuple[int | None, int | None]) -> BoxscoreRows:
    def stats(line: int, value: int | None, assists: int | None) -> BasketballLine:
        return BasketballLine(
            game_id=7,
            line=line,
            minutes=20,
            points=value,
            two_made=0,
            two_att=0,
            three_made=None,
            three_att=None,
            ft_made=0,
            ft_att=0,
            rebounds=1,
            assists=assists,
            steals=0,
            blocks=0,
            turnovers=0,
            fouls=0,
        )

    return BoxscoreRows(
        lineups=[
            lineup(1, "maccabi", 1, played=True),
            lineup(2, "maccabi", 3, played=True),  # a second Maccabi line: 2 lines make a record
            lineup(3, "opponent", 2, played=False),
        ],
        basketball={1: stats(1, points[0], 0), 2: stats(2, points[1], 0), 3: stats(3, 0, 7)},
        periods=[Period(game_id=7, kind="quarter", number=1, maccabi=10, opponent=9)],
        officials=[Official(game_id=7, person_id=4, role="head_coach", side="maccabi")],
    )


def test_a_basketball_stat_the_game_did_not_record_is_null_everywhere() -> None:
    box = boxscore(Sport.BASKETBALL, basketball_rows((10, 8)), "x", (10, 8), PEOPLE, frozenset())
    assert box is not None
    stats = [p.basketball for s in box.sides for p in s.players]
    assert all(s is not None and s.assists is None for s in stats)  # 7 on a non-player is ignored
    assert all(s is not None and s.steals is None and s.three_made is None for s in stats)
    first = stats[0]
    assert first is not None and (first.points, first.rebounds, first.minutes) == (10, 1, 20)
    assert box.events == [] and box.extra_time is None
    assert [(p.kind, p.number) for p in box.periods] == [("quarter", 1)]
    assert box.sides[0].coach is not None and box.sides[0].coach.name == "מאמן מכבי"
    assert box.sides[1].coach is None


def test_volleyball_totals_come_from_the_sets_and_points_stay_null_without_them() -> None:
    rows = BoxscoreRows(
        lineups=[lineup(1, "maccabi", 1, played=True), lineup(2, "opponent", 3, played=True)],
        volleyball={
            1: VolleyballLine(game_id=7, line=1, points=12),
            2: VolleyballLine(game_id=7, line=2, points=None),
        },
        periods=[
            Period(game_id=7, kind="set", number=1, maccabi=25, opponent=20),
            Period(game_id=7, kind="golden_set", number=1, maccabi=15, opponent=12),
        ],
    )
    box = boxscore(Sport.VOLLEYBALL, rows, "x", (2, 0), PEOPLE, frozenset())
    assert box is not None
    assert [s.total_points for s in box.sides] == [40, 32]
    assert [p.points for s in box.sides for p in s.players] == [12, None]
    assert all(p.basketball is None for s in box.sides for p in s.players)
    bare = boxscore(
        Sport.VOLLEYBALL, BoxscoreRows(lineups=rows.lineups), "x", None, PEOPLE, frozenset()
    )
    assert bare is not None and [s.total_points for s in bare.sides] == [None, None]


@pytest.mark.parametrize("sport", [Sport.BASKETBALL, Sport.VOLLEYBALL])
def test_a_side_is_never_missing_even_with_no_players(sport: Sport) -> None:
    rows = BoxscoreRows(lineups=[lineup(1, "maccabi", 1)])
    box = boxscore(sport, rows, "x", None, PEOPLE, frozenset())
    assert box is not None and [len(s.players) for s in box.sides] == [1, 0]
