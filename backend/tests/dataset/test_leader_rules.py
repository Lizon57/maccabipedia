"""The rules of the season leaders (T42) over hand-made rows: what counts as recorded, the order."""

from typing import Any

from maccabipedia.domain.appearances import appearances
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.known import ASSISTS_FROM, CARDS_FROM, BoxscoreRows
from maccabipedia.domain.leaders import (
    LISTS,
    MIN_SHARE_NAMED,
    Tally,
    is_named,
    ordered,
    recorded_lists,
    value_of,
)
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


def test_football_lists_are_recorded_when_known_and_appearances_by_a_player() -> None:
    game = make_game(score_maccabi=0, score_opponent=1)
    recent = max(ASSISTS_FROM, CARDS_FROM)
    bench = BoxscoreRows(lineups=[lineup(1, A, starter=False)], season_start=recent)
    # a score of 0 needs no goal event: the goals are known
    got = recorded_lists(Sport.FOOTBALL, game, bench, took_part=False)
    assert got == {"goals", "assists", "yellow"}
    played = BoxscoreRows(lineups=[lineup(1, A)], season_start=recent)
    assert "appearances" in recorded_lists(Sport.FOOTBALL, game, played, took_part=True)
    opponent_only = BoxscoreRows(lineups=[lineup(1, A, side="opponent")], season_start=recent)
    assert recorded_lists(Sport.FOOTBALL, game, opponent_only, took_part=False) == frozenset()


def test_old_football_games_leave_out_the_lists_they_do_not_know() -> None:
    lineups = [lineup(1, A)]
    scored = make_game(score_maccabi=2, score_opponent=0)
    rows = BoxscoreRows(lineups=lineups, season_start=1950)
    assert recorded_lists(Sport.FOOTBALL, scored, rows, took_part=True) == {"appearances"}
    old = min(ASSISTS_FROM, CARDS_FROM) - 1
    before_both = make_game(score_maccabi=0, score_opponent=0)
    rows = BoxscoreRows(lineups=lineups, season_start=old)
    assert recorded_lists(Sport.FOOTBALL, before_both, rows, took_part=True) == {
        "appearances",
        "goals",
    }
    event = FootballEvent(game_id=1, line=1, event="yellow", how=None, minute=3)
    stored = BoxscoreRows(lineups=lineups, events=[event], season_start=old)
    played = appearances(Sport.FOOTBALL, before_both, stored)
    assert value_of(Sport.FOOTBALL, "yellow", played[A]) == 0  # stored, but not known then


def test_a_season_names_leaders_only_when_the_list_is_recorded_in_enough_games() -> None:
    assert MIN_SHARE_NAMED == 0.8
    assert is_named(8, 10) and is_named(10, 10)
    assert not is_named(7, 10)
    assert not is_named(0, 0)


def test_one_stray_basketball_value_is_no_record() -> None:
    rows = BoxscoreRows(
        lineups=[lineup(1, A), lineup(2, B), lineup(3, C)],
        basketball={
            1: stats(1, points=9, blocks=3, steals=2),  # blocks: one line; steals: two lines
            2: stats(2, points=4, steals=1),
            3: stats(3),
        },
    )
    got = recorded_lists(Sport.BASKETBALL, make_game(), rows, took_part=True)
    assert got == {"appearances", "points", "steals"}


def test_values_own_goals_and_unknown_points() -> None:
    game = make_game(score_maccabi=2, score_opponent=0)
    rows = BoxscoreRows(
        season_start=2000,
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
    tally.add(game, lines, appearances(Sport.VOLLEYBALL, game, lines), took_part=True)
    tally.add(game, None, {}, took_part=False)  # a game with no boxscore: counted, nothing recorded
    assert tally.games == 2
    assert tally.recorded == {"appearances": 1, "points": 0}
    assert tally.totals["appearances"] == {A: 1, B: 1}


def test_places_are_best_first_a_tie_by_name_zero_rows_left_out() -> None:
    names = {A: "גד", B: "אבי", C: "דן"}
    assert ordered({A: 5, B: 5, C: 0}, names) == [(B, 5), (A, 5)]
    assert ordered({A: 1, B: 7, C: 3}, names) == [(B, 7), (C, 3), (A, 1)]
