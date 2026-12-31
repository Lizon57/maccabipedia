"""Edge rules of the boxscore tables (T15), each pinned by a test that fails when it breaks."""

from maccabipedia.dataset.tables import officials, periods
from maccabipedia.dataset.tables.player_rows import (
    decode_basketball,
    decode_football,
    decode_volleyball,
)
from maccabipedia.domain.rules import has_extra_time
from tests.dataset.fixtures import boxscores as fx

PAGE = 8971


def test_the_lineup_rows_number_beats_the_event_rows_number() -> None:
    # Page 8971: one player with two numbers; the lineup row's wins, whatever the order.
    rows = [
        fx.football_row(PAGE, "דני כהן", 1, 3, 31, minute=10, number=7),  # an event row first
        fx.football_row(PAGE, "דני כהן", 1, 1, number=9),  # the lineup row
        fx.football_row(PAGE, "דני כהן", 1, 7, 73, minute=50, number=11),
    ]
    problems: list[str] = []
    players = decode_football(rows, problems).players
    assert problems == []
    assert [p.number for p in players] == [9]


def test_maccabis_lines_come_first_even_when_the_opponent_is_listed_first() -> None:
    rows = [
        fx.football_row(PAGE, "יריב א", 0, 1, number=1),
        fx.football_row(PAGE, "יריב ב", 0, 1, number=2),
        fx.football_row(PAGE, "מכבי א", 1, 1, number=1),
        fx.football_row(PAGE, "מכבי ב", 1, 1, number=2),
    ]
    players = decode_football(rows, []).players
    assert [(p.line, p.side, p.name) for p in players] == [
        (1, "maccabi", "מכבי א"),
        (2, "maccabi", "מכבי ב"),
        (3, "opponent", "יריב א"),
        (4, "opponent", "יריב ב"),
    ]


def _quarters(*scores: tuple[int, int], total: tuple[int, int]) -> dict[str, int]:
    row: dict[str, int] = {"TotalPointsMaccabi": total[0], "TotalPointsOpponent": total[1]}
    for ordinal, (maccabi, opponent) in zip(periods.BASKETBALL_ORDINALS, scores, strict=False):
        row[f"{ordinal}QuarterPointsMaccabi"] = maccabi
        row[f"{ordinal}QuarterPointsOpponent"] = opponent
    return row


def test_a_basketball_game_with_a_gap_between_quarters_gets_no_periods() -> None:
    row = _quarters((20, 10), (20, 10), (20, 10), (20, 10), total=(80, 40))
    del row["SecondQuarterPointsMaccabi"], row["SecondQuarterPointsOpponent"]
    found, warning = periods.basketball(1, row)
    assert found == []
    assert warning is not None and "gap" in warning


def test_a_basketball_overtime_with_a_gap_gets_no_periods() -> None:
    row = _quarters((20, 10), (20, 10), (20, 10), (20, 10), total=(85, 45))
    row["SecondOvertimePointsMaccabi"] = 5
    row["SecondOvertimePointsOpponent"] = 5
    found, warning = periods.basketball(1, row)
    assert found == [] and warning is not None and "gap" in warning


def test_volleyball_sets_with_a_gap_get_no_periods() -> None:
    row = {
        "FirstSetPointsMaccabi": 25,
        "FirstSetPointsOpponent": 20,
        "ThirdSetPointsMaccabi": 25,
        "ThirdSetPointsOpponent": 20,
        "TotalSetsMaccabi": 2,
        "TotalSetsOpponent": 0,
    }
    found, warning = periods.volleyball(1, row)
    assert found == [] and warning is not None and "gap" in warning


def test_volleyball_sets_must_add_up_to_the_sets_count() -> None:
    sets = {
        "FirstSetPointsMaccabi": 25,
        "FirstSetPointsOpponent": 20,
        "SecondSetPointsMaccabi": 25,
        "SecondSetPointsOpponent": 20,
    }
    good, warning = periods.volleyball(1, {**sets, "TotalSetsMaccabi": 2, "TotalSetsOpponent": 0})
    assert warning is None and [(p.maccabi, p.opponent) for p in good] == [(25, 20), (25, 20)]
    bad, warning = periods.volleyball(1, {**sets, "TotalSetsMaccabi": 1, "TotalSetsOpponent": 1})
    assert bad == [] and warning is not None and "sets count" in warning


def test_an_unknown_coach_has_no_row_and_a_known_one_does() -> None:
    row = {"CoachMaccabi": "לא ידוע", "CoachOpponent": "דני כהן"}
    assert [(c.side, c.name) for c in officials.coaches(1, row)] == [("opponent", "דני כהן")]
    assert officials.coaches(1, {"CoachMaccabi": "", "CoachOpponent": None}) == []


def test_extra_time_starts_above_100_and_a_105_minute_game_has_it() -> None:
    # Pages 8958 and 27382 peak at exactly 105: they have extra time.
    assert not has_extra_time([100])
    assert has_extra_time([101])
    assert has_extra_time([105])


def test_the_golden_set_is_not_a_set_but_its_points_are_in_the_total() -> None:
    # Pages 32036 and 37467: TotalSets leave the golden set out, TotalPoints include it.
    for raw, golden, sets, points in (
        (fx.GOLDEN_SET, (15, 12), (3, 1), (111, 101)),
        (fx.GOLDEN_SET_LOST, (15, 8), (1, 3), (95, 104)),
    ):
        found, warning = periods.volleyball(1, raw)
        assert warning is None
        assert [p.kind for p in found] == ["set"] * 4 + ["golden_set"]
        assert (found[-1].maccabi, found[-1].opponent) == golden
        assert (raw["TotalSetsMaccabi"], raw["TotalSetsOpponent"]) == sets
        assert (raw["TotalPointsMaccabi"], raw["TotalPointsOpponent"]) == points
        assert periods.points_problem(1, raw, found) is None


def test_a_disallowed_goal_is_known_and_not_stored() -> None:
    # EventType 13 (15 rows on the wiki): no goal, no event, no problem.
    rows = [
        fx.football_row(PAGE, "דני כהן", 1, 1, number=9),
        fx.football_row(PAGE, "דני כהן", 1, 13, 131, minute=30),
    ]
    problems: list[str] = []
    decoded = decode_football(rows, problems)
    assert problems == []
    assert decoded.events == []
    assert [p.name for p in decoded.players] == ["דני כהן"]


def test_an_empty_volleyball_player_line_is_dropped_with_a_warning() -> None:
    rows = [
        fx.volleyball_row(PAGE, "דני כהן", 1, 7, number=3),
        fx.volleyball_row(PAGE, "", 1),  # an unfilled template line
        {**fx.volleyball_row(PAGE, "", 2), "PlayerName": None},
    ]
    problems: list[str] = []
    decoded = decode_volleyball(rows, problems)
    assert problems == []
    assert [p.name for p in decoded.players] == ["דני כהן"]
    assert [s.line for s in decoded.stats] == [1]
    assert decoded.warnings == [
        f"volleyball {PAGE}: row 2 is empty, left out",
        f"volleyball {PAGE}: row 3 is empty, left out",
    ]


def test_a_nameless_volleyball_line_with_a_value_is_still_refused() -> None:
    for extra in ({"points": 4}, {"number": 8}):
        row = fx.volleyball_row(PAGE, "", 1, **extra)
        problems: list[str] = []
        assert decode_volleyball([row], problems).players == []
        assert any("PlayerName is missing" in p for p in problems)


def test_a_bad_volleyball_player_score_is_one_problem() -> None:
    row = {**fx.volleyball_row(PAGE, "דני כהן", 1, 7, number=3), "PlayerScore": "שבע"}
    problems: list[str] = []
    decode_volleyball([row], problems)
    assert [p for p in problems if "PlayerScore" in p] == [
        f"{PAGE} row 1: PlayerScore is not an integer: 'שבע'"
    ]


def test_a_shirt_number_above_99_is_dropped_with_one_warning_per_game_and_number() -> None:
    rows = [
        fx.football_row(PAGE, "דני כהן", 1, 1, number=100),
        fx.football_row(PAGE, "דני כהן", 1, 3, 31, minute=10, number=100),  # same game, same number
        fx.football_row(PAGE, "לוי", 1, 1, number=99),  # the highest number that is no warning
    ]
    problems: list[str] = []
    decoded = decode_football(rows, problems)
    assert problems == []
    assert [p.number for p in decoded.players] == [None, 99]
    assert decoded.warnings == [f"football {PAGE}: shirt number 100 is above 99, dropped"]


def test_a_basketball_and_a_volleyball_number_above_99_is_dropped_too() -> None:
    basketball = decode_basketball([fx.basketball_row(PAGE, "דני", 1, number=113)], [])
    assert [p.number for p in basketball.players] == [None]
    assert basketball.warnings == [f"basketball {PAGE}: shirt number 113 is above 99, dropped"]
    volleyball = decode_volleyball([fx.volleyball_row(PAGE, "דני", 1, 3, number=100)], [])
    assert [p.number for p in volleyball.players] == [None]
    assert volleyball.warnings == [f"volleyball {PAGE}: shirt number 100 is above 99, dropped"]


def test_rebounds_are_unknown_for_a_side_that_has_only_zeros_and_no_other_stat() -> None:
    # Game 9887: `TotalRebounds` is 0 on every line of the opponent, whose other stats are empty.
    empty = {
        "TotalRebounds": 0,
        "Steals": None,
        "Blocks": None,
        "Turnovers": None,
        "TotalPersonalFouls": None,
    }

    def rebounds(**second_opponent: int) -> list[int | None]:
        rows = [
            {**fx.basketball_row(PAGE, "מכבי א", 1), "TotalRebounds": 0},
            {**fx.basketball_row(PAGE, "מכבי ב", 1), "TotalRebounds": 4},
            {**fx.basketball_row(PAGE, "יריב א", 0), **empty},
            {**fx.basketball_row(PAGE, "יריב ב", 0), **empty, **second_opponent},
        ]
        problems: list[str] = []
        stats = decode_basketball(rows, problems).stats
        assert problems == []
        return [line.values["rebounds"] for line in stats]

    assert rebounds() == [0, 4, None, None]
    # one real value of the side, a 0 among them, and its zeros are zeros
    assert rebounds(TotalRebounds=3) == [0, 4, 0, 3]
    assert rebounds(Steals=0) == [0, 4, 0, 0]
