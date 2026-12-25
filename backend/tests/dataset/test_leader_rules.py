"""The rules of the season leaders (T42) over hand-made rows: what counts as recorded, the order."""

from typing import Any

from maccabipedia.domain.appearances import BoxscoreRows, appearances
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.leaders import LISTS, Tally, ordered, recorded_lists, value_of
from maccabipedia.domain.models import BasketballLine, FootballEvent, Lineup
from tests.dataset.helpers import make_game

A, B, C = 1, 2, 3


def lineup(line: int, person: int, **fields: Any) -> Lineup:
    values: dict[str, Any] = {
        "game_id": 1,
        "line": line,
        "side": "maccabi",
        "person_id": person,
        "number": None,
        "starter": True,
        "captain": False,
        "goalkeeper": None,
        "played": True,
    }
    return Lineup.model_validate({**values, **fields})


def stats(line: int, **fields: int | None) -> BasketballLine:
    values: dict[str, Any] = {name: 0 for name in BasketballLine.model_fields}
    values.update(game_id=1, line=line)
    return BasketballLine.model_validate({**values, **fields})


def test_the_lists_of_each_sport() -> None:
    assert LISTS[Sport.FOOTBALL] == ("appearances", "goals", "assists", "yellow")
    assert LISTS[Sport.VOLLEYBALL] == ("appearances", "points")
    assert len(LISTS[Sport.BASKETBALL]) == 8


def test_football_event_lists_are_recorded_by_any_maccabi_line_and_appearances_by_a_player() -> (
    None
):
    bench = BoxscoreRows(lineups=[lineup(1, A, starter=False)])
    assert recorded_lists(Sport.FOOTBALL, bench, took_part=False) == {"goals", "assists", "yellow"}
    played = BoxscoreRows(lineups=[lineup(1, A)])
    assert "appearances" in recorded_lists(Sport.FOOTBALL, played, took_part=True)
    opponent_only = BoxscoreRows(lineups=[lineup(1, A, side="opponent")])
    assert recorded_lists(Sport.FOOTBALL, opponent_only, took_part=False) == frozenset()


def test_one_stray_basketball_value_is_no_record() -> None:
    rows = BoxscoreRows(
        lineups=[lineup(1, A), lineup(2, B), lineup(3, C)],
        basketball={
            1: stats(1, points=9, blocks=3, steals=2),  # blocks: one line; steals: two lines
            2: stats(2, points=4, steals=1),
            3: stats(3),
        },
    )
    got = recorded_lists(Sport.BASKETBALL, rows, took_part=True)
    assert got == {"appearances", "points", "steals"}


def test_values_own_goals_and_unknown_points() -> None:
    game = make_game(score_maccabi=2, score_opponent=0)
    rows = BoxscoreRows(
        lineups=[lineup(1, A)],
        events=[
            FootballEvent(game_id=1, line=1, event="goal", how=None, minute=5),
            FootballEvent(game_id=1, line=1, event="goal", how="own_goal", minute=9),
            FootballEvent(game_id=1, line=1, event="yellow", how=None, minute=30),
        ],
    )
    got = appearances(Sport.FOOTBALL, game, rows)[A]
    assert [value_of(Sport.FOOTBALL, stat, got) for stat in LISTS[Sport.FOOTBALL]] == [1, 1, 0, 1]


def test_a_tally_sums_every_stored_value_and_counts_the_games_it_is_recorded_in() -> None:
    tally = Tally(Sport.VOLLEYBALL)
    game = make_game()
    lines = BoxscoreRows(lineups=[lineup(1, A), lineup(2, B)])
    tally.add(lines, appearances(Sport.VOLLEYBALL, game, lines), took_part=True)
    tally.add(None, {}, took_part=False)  # a game with no boxscore: counted, nothing recorded
    assert tally.games == 2
    assert tally.recorded == {"appearances": 1, "points": 0}
    assert tally.totals["appearances"] == {A: 1, B: 1}


def test_places_are_best_first_a_tie_by_name_zero_rows_left_out() -> None:
    names = {A: "גד", B: "אבי", C: "דן"}
    assert ordered({A: 5, B: 5, C: 0}, names) == [(B, 5), (A, 5)]
    assert ordered({A: 1, B: 7, C: 3}, names) == [(B, 7), (C, 3), (A, 1)]
