"""``falls.compare``: what counts as a fall (T72)."""

from maccabipedia.falls import ANY_LOSS, NINETY, compare


def test_any_loss_is_a_fall_and_a_gain_is_not() -> None:
    falls, notes = compare(
        {"a": 45, "b": 3, "c": 2, "d": 0},
        {"a": 44, "b": 3, "c": 9, "e": 7},
        ANY_LOSS,
        "games",
    )
    assert falls == ["a: 44 games (was 45)"]
    assert notes == []  # b is equal, c grew, d had nothing, e is new


def test_a_name_that_is_missing_is_gone() -> None:
    falls, _ = compare({"football 2019/20": 45}, {"football 2020/21": 40}, ANY_LOSS, "games")
    assert falls == ["football 2019/20: gone (was 45 games)"]  # a renamed label is the same


def test_ninety_percent_is_kept_and_a_smaller_loss_is_a_note() -> None:
    falls, notes = compare({"x": 20, "y": 20, "z": 10}, {"x": 18, "y": 17, "z": 9}, NINETY)
    assert notes == ["x: 18 rows (was 20)", "z: 9 rows (was 10)"]  # exactly 90% is kept
    assert falls == ["y: 17 rows (was 20)"]


def test_gone_is_a_fall_at_ninety_too_and_lines_are_sorted() -> None:
    falls, _ = compare({"b": 5, "a": 5}, {}, NINETY)
    assert falls == ["a: gone (was 5 rows)", "b: gone (was 5 rows)"]
