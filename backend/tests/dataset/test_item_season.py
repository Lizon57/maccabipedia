"""The season of a date (T57, `domain/item_season.py`): one case per step of the rule."""

from datetime import date

import pytest

from maccabipedia.domain.item_season import SeasonCalendar

# Seasons that do not touch, in 2001-2004; 2002/03 ends in May, 2003/04 starts in September.
CALENDAR = SeasonCalendar(
    [
        (date(2001, 9, 1), "2001/02"),
        (date(2002, 5, 20), "2001/02"),
        (date(2002, 9, 1), "2002/03"),
        (date(2003, 5, 10), "2002/03"),
        (date(2003, 9, 1), "2003/04"),
        (date(2004, 5, 10), "2003/04"),
        (date(2010, 9, 1), "2010/11"),
        (date(2011, 5, 1), "2010/11"),
    ]
)


@pytest.mark.parametrize(
    ("day", "label"),
    [
        (date(2001, 9, 1), "2001/02"),  # a day of ours
        (date(2002, 1, 1), "2001/02"),  # inside the first-to-last span
        (date(2003, 5, 10), "2002/03"),  # the last game's day
        (date(2002, 7, 1), "2001/02"),  # a gap, before August: the earlier season has 2002
        (date(2002, 8, 15), "2002/03"),  # a gap, from August: the later season has 2002
        (date(2003, 6, 30), "2002/03"),  # both neighbours have 2003, before August: earlier
        (date(2004, 7, 1), "2003/04"),  # after the last season that has the year
        (date(2010, 7, 1), "2010/11"),  # before the first of the year's seasons: the later one
    ],
)
def test_the_season_of_a_date(day: date, label: str) -> None:
    assert CALENDAR.season_of(day) == label


@pytest.mark.parametrize("day", [date(2005, 1, 1), date(1990, 1, 1), date(2007, 7, 7)])
def test_a_date_no_neighbouring_season_has_the_year_of_is_in_none(day: date) -> None:
    assert CALENDAR.season_of(day) is None


def test_a_day_with_games_of_two_seasons_goes_by_the_spans() -> None:
    # a multi-year season spans a normal one: the day is inside both, so the August rule picks
    calendar = SeasonCalendar(
        [
            (date(1966, 9, 1), "1966/68"),
            (date(1968, 5, 1), "1966/68"),
            (date(1967, 9, 1), "1967/68"),
            (date(1968, 4, 1), "1967/68"),
            (date(1967, 12, 1), "1966/68"),
            (date(1967, 12, 1), "1967/68"),  # a day with games of both
        ]
    )
    assert calendar.season_of(date(1967, 12, 1)) == "1967/68"  # both inside, from August: later
    assert calendar.season_of(date(1968, 2, 1)) == "1966/68"  # both inside, before August: earlier


def test_a_season_with_no_games_is_not_a_candidate() -> None:
    assert SeasonCalendar([]).season_of(date(2002, 1, 1)) is None
