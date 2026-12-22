from maccabipedia.domain.rules import (
    goal_counts_for,
    has_extra_time,
    other_side,
    running_scores,
    unknown_stats,
    volleyball_total_points,
)


def test_an_own_goal_counts_for_the_other_side() -> None:
    assert goal_counts_for("maccabi", "own_goal") == "opponent"
    assert goal_counts_for("opponent", "own_goal") == "maccabi"
    assert goal_counts_for("maccabi", "penalty") == "maccabi"
    assert goal_counts_for("opponent", None) == "opponent"
    assert other_side("maccabi") == "opponent"


def test_running_scores_follow_the_minutes_not_the_wiki_order() -> None:
    goals = [("opponent", 70), ("maccabi", 10), ("maccabi", 50)]  # listed by player
    assert running_scores(goals, (2, 1)) == [(2, 1), (1, 0), (2, 0)]


def test_running_scores_keep_the_wiki_order_inside_one_minute() -> None:
    goals = [("opponent", 30), ("maccabi", 30)]
    assert running_scores(goals, (1, 1)) == [(0, 1), (1, 1)]


def test_running_scores_are_unknown_when_a_goal_has_no_minute() -> None:
    assert running_scores([("maccabi", 10), ("maccabi", None)], (2, 0)) is None


def test_running_scores_are_unknown_when_the_goals_do_not_add_up() -> None:
    assert running_scores([("maccabi", 10)], (2, 0)) is None
    assert running_scores([("maccabi", 10)], None) is None  # no played score (awarded)


def test_a_game_with_no_goals_adds_up_to_nil_nil() -> None:
    assert running_scores([], (0, 0)) == []
    assert running_scores([], (1, 0)) is None


def test_extra_time_is_a_minute_above_100() -> None:
    assert has_extra_time([10, None, 119])
    assert not has_extra_time([10, None, 100])
    assert not has_extra_time([])


def test_a_stat_that_is_zero_or_null_on_every_played_line_is_unknown() -> None:
    played = [
        {"points": 10, "assists": 0, "steals": None},
        {"points": 0, "assists": None, "steals": 0},
    ]
    assert unknown_stats(played) == {"assists", "steals"}
    assert unknown_stats([]) == frozenset()


def test_volleyball_points_are_the_sum_of_the_sets() -> None:
    assert volleyball_total_points([(25, 20), (20, 25), (15, 13)]) == (60, 58)
    assert volleyball_total_points([]) == (0, 0)
