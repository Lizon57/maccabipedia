"""The window and the headings of a season table (T78): always at most seven rows (owner)."""

import pytest

from maccabipedia.domain import league_table as lt
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import (
    Achievement,
    Competition,
    SeasonTable,
    SeasonTableGroup,
    SeasonTableRow,
)
from maccabipedia.text.names import MACCABI_NAME


def make_row(name: str, **numbers: int | None) -> SeasonTableRow:
    values: dict[str, int | None] = {
        "played": 10,
        "won": 5,
        "drawn": 2,
        "lost": 3,
        "scored": 10,
        "conceded": 8,
        "sets_won": None,
        "sets_lost": None,
        "points": 17,
    }
    values.update(numbers)
    return SeasonTableRow(name=name, team_id=None, **values)


def make_table(
    total: int,
    maccabi: int,
    *,
    groups: tuple[tuple[int, str, str], ...] = (),
    relegated: int = 0,
    test_teams: int = 0,
    first_place: int = 1,
) -> SeasonTable:
    return SeasonTable(
        season_id=1,
        competition_id=1,
        stage=None,
        order=1,
        first_place=first_place,
        rows=[make_row(MACCABI_NAME if i == maccabi else f"team {i}") for i in range(total)],
        groups=[
            SeasonTableGroup(first_row=row, kind=kind, name=name)  # type: ignore[arg-type]
            for row, kind, name in groups
        ],
        relegated=relegated,
        test_teams=test_teams,
        notes=[],
        wiki_page_id=1,
        wiki_page_name="t",
    )


# --- the window: Maccabi in place 1, 3, 4, the middle, second from last, last; a short table ---


@pytest.mark.parametrize(
    ("total", "maccabi", "shown"),
    [
        (18, 0, (0, 7)),  # first: the first seven
        (18, 2, (0, 7)),  # third: three above would be -1, so the first seven
        (18, 3, (0, 7)),  # fourth: three above, three below
        (18, 9, (6, 13)),  # the middle: three each side
        (18, 16, (11, 18)),  # second from last: the last seven
        (18, 17, (11, 18)),  # last: the last seven
        (14, 6, (3, 10)),
        (8, 7, (1, 8)),
        (7, 3, (0, 7)),  # seven: whole
        (7, 6, (0, 7)),
        (4, 1, (0, 4)),  # under seven: whole
        (1, 0, (0, 1)),
    ],
)
def test_at_most_seven_rows_with_maccabi_in_them(
    total: int, maccabi: int, shown: tuple[int, int]
) -> None:
    start, stop = lt.window(total, maccabi)
    assert (start, stop) == shown
    assert stop - start <= lt.WINDOW and start <= maccabi < stop
    if total > lt.WINDOW and 3 <= maccabi < total - 3:
        assert (maccabi - start, stop - 1 - maccabi) == (3, 3)  # three each side, when it can be


def test_every_place_of_every_table_size_has_a_window_with_maccabi_in_it() -> None:
    for total in range(1, 40):
        for maccabi in range(total):
            start, stop = lt.window(total, maccabi)
            assert 0 <= start <= maccabi < stop <= total and stop - start == min(total, 7)


# --- the headings ---------------------------------------------------------------------------


def places(cut: lt.Cut) -> list[tuple[int, str]]:
    return [(h.row, h.kind) for h in cut.headings]


def test_a_league_says_who_went_down_and_who_plays_the_test_games() -> None:
    table = make_table(14, 11, relegated=2, test_teams=1)
    cut = lt.cut(table, True, True)
    assert (cut.start, cut.stop) == (7, 14)
    assert places(cut) == [(4, "test"), (5, "relegated")]


def test_the_test_games_heading_is_for_a_league_only() -> None:
    # A European group of 6: places 4-6 are no test games, whatever the wiki's parameter says
    table = make_table(6, 1, relegated=2, test_teams=1)
    assert [h.kind for h in lt.headings(table, False, True)] == ["advanced", "not_advanced"]
    assert [h.kind for h in lt.headings(table, True, True)] == ["test", "relegated"]


def test_elsewhere_the_last_teams_did_not_go_on_and_the_rest_did() -> None:
    table = make_table(16, 7, relegated=8)
    cut = lt.cut(table, False, True)
    assert (cut.start, cut.stop) == (4, 11)
    assert places(cut) == [(0, "advanced"), (4, "not_advanced")]


def test_a_playoff_table_has_no_went_on_heading_above_its_playoffs() -> None:
    table = make_table(
        18, 11, groups=((0, "playoff", "פלייאוף"), (6, "play_in", "פליי-אין")), relegated=8
    )
    every = lt.headings(table, False, True)
    assert [(h.row, h.kind) for h in every] == [
        (0, "playoff"),
        (6, "play_in"),
        (10, "not_advanced"),
    ]


def test_a_season_still_running_has_nothing_above_the_line() -> None:
    table = make_table(16, 4, relegated=8)
    assert [h.kind for h in lt.headings(table, False, False)] == ["not_advanced"]
    assert [h.kind for h in lt.headings(make_table(16, 4, relegated=2), True, False)] == [
        "relegated"
    ]


def test_a_table_with_no_one_going_down_has_no_headings_but_its_playoffs() -> None:
    assert lt.headings(make_table(4, 1), False, True) == []
    assert lt.headings(make_table(4, 1), True, False) == []


def test_the_running_groups_heading_moves_to_the_first_row() -> None:
    table = make_table(
        18, 11, groups=((0, "playoff", "פלייאוף"), (6, "play_in", "פליי-אין")), relegated=8
    )
    cut = lt.cut(table, False, True)
    assert (cut.start, cut.stop) == (8, 15)
    assert [(h.row, h.kind) for h in cut.headings] == [(0, "play_in"), (2, "not_advanced")]


def test_a_heading_on_the_first_shown_row_is_not_given_twice() -> None:
    table = make_table(14, 8, groups=((0, "playoff", "עליון"), (5, "playoff", "תחתון")))
    cut = lt.cut(table, True, True)
    assert (cut.start, cut.stop) == (5, 12)
    assert [(h.row, h.name) for h in cut.headings] == [(0, "תחתון")]


def test_the_first_seven_show_their_headings_in_place() -> None:
    table = make_table(
        14, 0, groups=((0, "playoff", "עליון"), (8, "playoff", "תחתון")), relegated=2
    )
    cut = lt.cut(table, True, True)
    assert [(h.row, h.kind) for h in cut.headings] == [(0, "playoff")]


def test_the_playoff_heading_keeps_the_wikis_name_and_the_others_have_none() -> None:
    table = make_table(14, 6, groups=((0, "playoff", "פלייאוף עליון"),), relegated=2)
    assert [h.name for h in lt.headings(table, True, True)] == ["פלייאוף עליון", None]


# --- finished, columns ----------------------------------------------------------------------


def make_competition(competition_id: int, group_id: int) -> Competition:
    return Competition(
        id=competition_id,
        name="c",
        current_name=None,
        is_league=True,
        is_cup=False,
        is_international=False,
        is_official=True,
        is_second_tier=False,
        shelf_rank=1,
        group_id=group_id,
    )


def make_achievement(competition_id: int, result: str | None) -> Achievement:
    return Achievement(
        season_id=5,
        competition_id=competition_id,
        edition=None,
        result=result,
        wiki_page_id=1,
        wiki_page_name="t",
    )


def test_a_table_is_unfinished_only_in_the_newest_season_with_no_result() -> None:
    competitions = {1: make_competition(1, 1), 2: make_competition(2, 2)}
    league = competitions[1]
    assert lt.is_finished(4, 5, league, [], competitions)  # an older season is over
    assert not lt.is_finished(5, 5, league, [], competitions)
    assert not lt.is_finished(5, 5, league, [make_achievement(1, None)], competitions)
    assert not lt.is_finished(5, 5, league, [make_achievement(2, "זכיה")], competitions)
    assert lt.is_finished(5, 5, league, [make_achievement(1, "מקום 2")], competitions)


def test_a_result_of_the_same_competition_under_another_name_counts() -> None:
    competitions = {1: make_competition(1, 1), 3: make_competition(3, 1)}
    assert lt.is_finished(5, 5, competitions[1], [make_achievement(3, "זכיה")], competitions)


def test_a_column_nobody_has_a_number_for_is_left_out() -> None:
    rows = [make_row("a", drawn=None, points=None), make_row("b", drawn=None, points=None)]
    table = make_table(2, 0).model_copy(update={"rows": rows})
    assert lt.columns(table, Sport.BASKETBALL) == ["played", "won", "lost", "scored", "difference"]


def test_the_difference_is_worked_from_scores_and_volleyball_has_none() -> None:
    rows = [make_row("a", scored=None, conceded=None, sets_won=3, sets_lost=1)]
    table = make_table(1, 0).model_copy(update={"rows": rows})
    assert lt.columns(table, Sport.VOLLEYBALL) == [
        "played",
        "won",
        "drawn",
        "lost",
        "sets",
        "points",
    ]
    only = make_table(1, 0)
    assert "difference" in lt.columns(only, Sport.FOOTBALL)
    assert "difference" not in lt.columns(only, Sport.VOLLEYBALL)
