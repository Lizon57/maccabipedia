import pytest

from maccabipedia.corrections.shelf_order import SHELF_ORDER
from maccabipedia.domain import shelf
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Achievement, Competition
from maccabipedia.domain.shelf import TitleKind
from maccabipedia.text.names import match_key


def competition(
    id_: int,
    name: str,
    *,
    official: bool = True,
    league: bool = False,
    second_tier: bool = False,
    rank: int | None = None,
) -> Competition:
    return Competition(
        id=id_,
        name=name,
        current_name=None,
        is_league=league,
        is_cup=not league,
        is_international=False,
        is_official=official,
        is_second_tier=second_tier,
        shelf_rank=rank,
        group_id=id_,
    )


def entry(competition_id: int, result: str | None = None) -> Achievement:
    return Achievement(
        season_id=1,
        competition_id=competition_id,
        edition=None,
        result=result,
        wiki_page_id=10,
        wiki_page_name="עונת 1976/77",
    )


@pytest.mark.parametrize("sport", list(Sport))
def test_every_sport_has_an_order_with_unique_names(sport: Sport) -> None:
    names = SHELF_ORDER[sport]
    assert names
    assert len({match_key(name) for name in names}) == len(names)


def test_ranks_are_one_based_positions_matched_by_match_key() -> None:
    assert shelf.shelf_rank(Sport.FOOTBALL, "ליגת העל") == 1
    # Football's Cargo table strips quotes; a quoted or unquoted name is the same competition.
    assert shelf.shelf_rank(Sport.BASKETBALL, "גביע צ'אנס") == shelf.shelf_rank(
        Sport.BASKETBALL, "גביע צאנס"
    )
    assert shelf.shelf_rank(Sport.VOLLEYBALL, "CEV CUP") == shelf.shelf_rank(
        Sport.VOLLEYBALL, "CEV Cup"
    )
    assert shelf.shelf_rank(Sport.FOOTBALL, "ידידות") is None
    assert shelf.shelf_rank(Sport.FOOTBALL, "גביע לייבו") is None  # unofficial: never ranked


def test_the_league_comes_before_the_state_cup_before_europe() -> None:
    ranks = [
        shelf.shelf_rank(Sport.FOOTBALL, name)
        for name in ("ליגה לאומית", "גביע המדינה", "גביע הטוטו", "ליגת האלופות")
    ]
    assert all(rank is not None for rank in ranks)
    assert [rank for rank in ranks if rank is not None] == sorted(
        rank for rank in ranks if rank is not None
    )


def test_won_and_unknown_values() -> None:
    assert shelf.clean_result("זכיה") == "זכיה"
    assert shelf.is_won("זכיה")
    assert shelf.clean_result(None) is None
    assert shelf.clean_result("") is None
    assert shelf.clean_result("  ") is None
    assert shelf.clean_result("לא ידוע") is None
    assert shelf.clean_result("גמר") == "גמר"
    assert not shelf.is_won("גמר")
    assert not shelf.is_won(None)


@pytest.mark.parametrize("value", ["זכייה*", "זכייה (משותפת)", "זכייה", "אליפות", "מקום 1"])
def test_a_title_written_another_way_is_refused(value: str) -> None:
    with pytest.raises(ValueError, match="looks like a title"):
        shelf.clean_result(value)


def test_a_value_that_is_not_text_is_refused() -> None:
    with pytest.raises(ValueError, match="not text"):
        shelf.clean_result(1)


@pytest.mark.parametrize(
    "value", ["מקום 1-2", "גמר*", "סיבוב ח'", "מקום 3", "שלב הבתים - מקום 4", "חצי גמר (לא שוחק)"]
)
def test_other_stages_pass(value: str) -> None:
    assert shelf.clean_result(value) == shelf.clean_result(shelf.clean_result(value))
    assert shelf.clean_result(value) is not None


def test_title_kind_for_a_league_a_second_tier_league_and_a_cup() -> None:
    top = competition(1, "ליגת העל", league=True)
    second = competition(2, "ליגה ב", league=True, second_tier=True)
    cup = competition(3, "גביע המדינה")
    assert shelf.title_kind("זכיה", top) is TitleKind.CHAMPIONSHIP
    assert shelf.title_kind("זכיה", second) is TitleKind.PROMOTION
    assert shelf.title_kind("זכיה", cup) is TitleKind.TROPHY
    assert shelf.title_kind("גמר", top) is None
    assert shelf.title_kind(None, cup) is None
    assert shelf.won_kind(second) is TitleKind.PROMOTION


def test_season_shelf_drops_an_unofficial_won_entry_and_keeps_an_official_one() -> None:
    competitions = {
        1: competition(1, "גביע המדינה", rank=5),
        2: competition(2, "גביע לייבו", official=False),
        3: competition(3, "גביע הטוטו", rank=8),
    }
    rows = [entry(2, "זכיה"), entry(1, "זכיה"), entry(3, None)]
    result = shelf.season_shelf(rows, competitions)
    assert [row.competition_id for row in result] == [1, 3]


def test_season_shelf_keeps_an_official_entry_even_with_no_games() -> None:
    # The shelf looks only at the entries and the competitions, never at games.
    competitions = {7: competition(7, "גביע הטוטו", rank=8)}
    assert shelf.season_shelf([entry(7, "גמר")], competitions) == [entry(7, "גמר")]


def test_season_shelf_follows_the_rank_never_the_input_order() -> None:
    competitions = {
        1: competition(1, "ליגה לאומית", league=True, rank=2),
        2: competition(2, "גביע המדינה", rank=5),
        3: competition(3, "גביע האינטרטוטו", rank=15),
    }
    for rows in (
        [entry(3), entry(2), entry(1)],
        [entry(1), entry(3), entry(2)],
        [entry(2), entry(1), entry(3)],
    ):
        assert [row.competition_id for row in shelf.season_shelf(rows, competitions)] == [1, 2, 3]


def test_season_shelf_puts_an_unranked_official_competition_last() -> None:
    competitions = {1: competition(1, "x"), 2: competition(2, "y", rank=3)}
    result = shelf.season_shelf([entry(1), entry(2)], competitions)
    assert [row.competition_id for row in result] == [2, 1]
