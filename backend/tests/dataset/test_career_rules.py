"""The career rules of the player page (T29): periods, titles, order of rows."""

from typing import Any

from maccabipedia.domain import career
from maccabipedia.domain.models import Competition
from maccabipedia.domain.season_slug import season_years
from maccabipedia.domain.shelf import TitleKind


def keys(*labels: str) -> list[career.SeasonKey]:
    return [season_years(label) for label in labels]


def test_a_gap_over_a_known_season_splits_a_period() -> None:
    known = keys("1990/91", "1991/92", "1992/93", "1993/94")
    played = keys("1990/91", "1991/92", "1993/94")  # he missed 1992/93, a known season
    assert career.split_periods(played, known) == [keys("1990/91", "1991/92"), keys("1993/94")]


def test_a_gap_with_no_known_season_does_not_split() -> None:
    # 1992/93 has games but no full lineup (not known), 1993/94 has no games at all
    known = keys("1990/91", "1991/92", "1994/95")
    played = keys("1991/92", "1994/95")
    assert career.split_periods(played, known) == [keys("1991/92", "1994/95")]
    assert career.split_periods([], known) == []


def test_a_year_with_no_season_in_the_sport_never_splits() -> None:
    # football: nothing was played in 1936 or 1948; the single-year label 1937 sorts after 1936/37
    known = keys("1935/36", "1937", "1949/50")
    played = keys("1935/36", "1937", "1949/50")
    assert career.split_periods(played, known) == [played]


def test_periods_are_in_time_order_whatever_the_input_order() -> None:
    known = keys("2000/01", "2001/02", "2002/03", "2003/04", "2004/05")
    played = keys("2004/05", "2000/01", "2002/03", "2000/01")
    assert career.split_periods(played, known) == [
        keys("2000/01"),
        keys("2002/03"),
        keys("2004/05"),
    ]


def test_he_is_current_when_no_known_season_follows_his_last() -> None:
    known = keys("2023/24", "2024/25")
    assert career.is_current(season_years("2024/25"), known)
    assert not career.is_current(season_years("2023/24"), known)
    assert career.is_current(season_years("2025/26"), known)  # a season that is not known yet


def test_a_season_is_known_when_one_of_its_games_has_a_full_lineup() -> None:
    partial = {
        season_years("1990/91"): [True, False, True],
        season_years("1991/92"): [True, True],
        season_years("1992/93"): [],
    }
    assert career.known_seasons_of(partial) == {season_years("1990/91")}


def competition(
    name: str,
    *,
    league: bool = False,
    cup: bool = False,
    international: bool = False,
    rank: int | None = 1,
    current: str | None = None,
    second_tier: bool = False,
) -> Competition:
    values: dict[str, Any] = {
        "id": 1,
        "name": name,
        "current_name": current,
        "is_league": league,
        "is_cup": cup,
        "is_international": international,
        "is_official": True,
        "is_second_tier": second_tier,
        "shelf_rank": rank,
        "group_id": 1,
    }
    return Competition.model_validate(values)


def test_every_league_is_one_championship_row_and_the_rest_group_by_current_name() -> None:
    top = competition("ליגת העל", league=True, rank=1)
    second = competition("ליגה לאומית", league=True, rank=2, current="ליגת העל")
    state_cup = competition("גביע המדינה", cup=True, rank=5)
    old_cup = competition("הגביע הארץ ישראלי", cup=True, rank=6, current="גביע המדינה")
    won = [
        ("2013/14", state_cup),
        ("1990/91", second),
        ("2018/19", top),
        ("1950/51", old_cup),
    ]
    season_key = {label: season_years(label) for label, _ in won}
    rows = career.title_rows(won, season_key)
    assert [(r.title, r.name, r.seasons) for r in rows] == [
        (TitleKind.CHAMPIONSHIP, "אליפות", ("1990/91", "2018/19")),
        (TitleKind.TROPHY, "גביע המדינה", ("1950/51", "2013/14")),
    ]


def test_every_second_tier_league_is_one_promotion_row_after_the_other_titles() -> None:
    cup = competition("גביע המדינה", cup=True, rank=5)
    b = competition("ליגה ב", league=True, rank=4, second_tier=True)
    a = competition("ליגה ארצית", league=True, rank=3, second_tier=True)
    top = competition("ליגת העל", league=True, rank=1)
    won = [("1973/74", a), ("1972/73", b), ("1980/81", cup), ("1990/91", top)]
    rows = career.title_rows(won, {label: season_years(label) for label, _ in won})
    assert [(r.title, r.name, r.seasons) for r in rows] == [
        (TitleKind.CHAMPIONSHIP, "אליפות", ("1990/91",)),
        (TitleKind.TROPHY, "גביע המדינה", ("1980/81",)),
        (TitleKind.PROMOTION, "עליית ליגה", ("1972/73", "1973/74")),
    ]


def test_trophy_rows_go_cup_international_other_then_the_shelf_rank() -> None:
    other_a = competition("אלוף האלופים", rank=9)
    other_b = competition("גביע הטוטו", rank=8)
    europe = competition("יורוליג", international=True, rank=10)
    cup = competition("גביע המדינה", cup=True, rank=5)
    winner = competition("גביע ווינר סל", rank=6)
    won = [(f"200{i}/0{i + 1}", c) for i, c in enumerate([other_a, europe, other_b, winner, cup])]
    rows = career.title_rows(won, {label: season_years(label) for label, _ in won})
    assert [r.name for r in rows] == [
        "גביע המדינה",
        "גביע אירופה",  # the Euroleague's own name is not the fans' word
        "גביע ווינר והליגה",
        "גביע הטוטו",
        "אלוף האלופים",
    ]


def test_no_titles_is_no_rows() -> None:
    assert career.title_rows([], {}) == []


def test_the_opponents_are_the_ones_with_most_games_then_by_name() -> None:
    games = {i: 1 for i in range(1, 21)}
    games[7] = 5
    games[3] = 2
    names = {i: f"n{i:02d}" for i in games}
    top = career.top_opponents(games, names)
    assert top[:2] == [7, 3]  # most games first
    assert len(top) == career.OPPONENT_ROWS
    assert top[2:] == [1, 2, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14, 15]  # a tie: by name
