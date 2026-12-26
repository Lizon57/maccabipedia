"""The squad rules (T30): who took part, numbers, captains, top scorers, coach records."""

from datetime import date

import pytest

from maccabipedia.domain import appearances, squad
from maccabipedia.domain.enums import Position, Sport
from maccabipedia.domain.models import Lineup
from tests.dataset.helpers import make_game


def line(**overrides: object) -> Lineup:
    fields: dict[str, object] = {
        "game_id": 1,
        "line": 1,
        "side": "maccabi",
        "person_id": 1,
        "number": None,
        "starter": None,
        "captain": False,
        "goalkeeper": None,
        "played": None,
    }
    fields.update(overrides)
    return Lineup.model_validate(fields)


def test_every_sport_has_its_own_position_codes() -> None:
    assert [squad.position_of_code(Sport.FOOTBALL, c) for c in (1, 2, 3, 4)] == [
        Position.GOALKEEPER,
        Position.DEFENDER,
        Position.MIDFIELDER,
        Position.ATTACKER,
    ]
    assert squad.position_of_code(Sport.BASKETBALL, 3) is Position.FORWARD
    assert squad.position_of_code(Sport.BASKETBALL, 5) is Position.CENTER
    assert squad.position_of_code(Sport.VOLLEYBALL, 5) is Position.OPPOSITE
    assert squad.position_of_code(Sport.VOLLEYBALL, None) is None
    for sport, code in ((Sport.BASKETBALL, 2), (Sport.FOOTBALL, 5), (Sport.VOLLEYBALL, 6)):
        with pytest.raises(ValueError, match="unknown MainPosition"):
            squad.position_of_code(sport, code)


def test_a_football_player_took_part_when_he_started_came_on_or_has_a_goal_or_assist() -> None:
    football = Sport.FOOTBALL
    assert appearances.took_part(football, line(starter=True), [])
    assert not appearances.took_part(football, line(starter=False), [])  # an unused substitute
    assert appearances.took_part(football, line(starter=False), ["sub_in"])
    assert not appearances.took_part(football, line(starter=False), ["yellow", "sub_out"])
    # 69 old lines have no starter flag: a goal or an assist shows he played
    assert appearances.took_part(football, line(starter=None), ["goal"])
    assert appearances.took_part(football, line(starter=None), ["assist"])
    assert not appearances.took_part(football, line(starter=None), ["yellow"])


def test_the_other_sports_use_the_played_flag() -> None:
    for sport in (Sport.BASKETBALL, Sport.VOLLEYBALL):
        assert appearances.took_part(sport, line(played=True), [])
        assert not appearances.took_part(sport, line(played=False), [])


def test_only_a_starting_maccabi_goalkeeper_gets_the_clean_sheet() -> None:
    assert appearances.is_starting_goalkeeper(line(goalkeeper=True, starter=True))
    assert not appearances.is_starting_goalkeeper(line(goalkeeper=True, starter=False))
    assert not appearances.is_starting_goalkeeper(line(goalkeeper=False, starter=True))
    assert not appearances.is_starting_goalkeeper(
        line(goalkeeper=True, starter=True, side="opponent")
    )
    assert not appearances.is_starting_goalkeeper(line(goalkeeper=True, starter=None))


D1, D2, D3 = date(2021, 8, 1), date(2021, 8, 8), date(2021, 8, 15)


def test_the_number_is_the_one_worn_in_most_games() -> None:
    worn = [(D1, 1, 7), (D2, 2, 9), (D3, 3, 9)]
    assert squad.main_number(Sport.FOOTBALL, worn) == 9


def test_a_tie_in_numbers_goes_to_the_one_worn_first() -> None:
    worn = [(D3, 3, 9), (D1, 1, 7), (D2, 2, 9), (D2, 5, 7)]  # 7 and 9: two games each
    assert squad.main_number(Sport.BASKETBALL, worn) == 7  # worn since D1
    assert squad.main_number(Sport.BASKETBALL, [(D2, 2, 9), (D1, 2, 7)]) == 7  # same game: id
    assert squad.main_number(Sport.BASKETBALL, [(D1, 4, 9), (D1, 3, 7)]) == 7  # same day: game id


def test_a_game_counts_once_for_a_number_and_unknown_numbers_count_for_nothing() -> None:
    worn = [(D1, 1, 7), (D1, 1, 7), (D2, 2, 9), (D3, 3, None), (D3, 4, None)]
    assert squad.main_number(Sport.VOLLEYBALL, worn) == 7  # 7 and 9 tie one game each: earliest
    assert squad.main_number(Sport.VOLLEYBALL, [(D1, 1, None)]) is None
    assert squad.main_number(Sport.VOLLEYBALL, []) is None


def test_number_0_is_real_in_basketball_and_unknown_in_football() -> None:
    worn = [(D1, 1, 0), (D2, 2, 0), (D3, 3, 5)]
    assert squad.main_number(Sport.BASKETBALL, worn) == 0
    assert squad.main_number(Sport.FOOTBALL, worn) == 5
    assert squad.main_number(Sport.FOOTBALL, [(D1, 1, 0)]) is None
    assert squad.main_number(Sport.VOLLEYBALL, [(D1, 1, 0)]) == 0


def test_a_captain_is_stored_or_has_the_armband_in_more_than_five_games() -> None:
    assert squad.season_captains([], {1: 6, 2: 5, 3: 1}) == {1}
    assert squad.season_captains([2], {1: 6, 2: 1}) == {1, 2}
    assert squad.season_captains([], {}) == set()


def test_the_top_scorer_has_the_most_above_zero_and_a_tie_marks_all() -> None:
    assert squad.top_scorers({1: 17, 2: 17, 3: 9}, named=True) == {1, 2}
    assert squad.top_scorers({1: 3}, named=True) == {1}
    assert squad.top_scorers({1: 0, 2: 0}, named=True) == set()  # nobody scored
    assert squad.top_scorers({1: None, 2: None}, named=True) == set()  # nothing known
    assert squad.top_scorers({1: None, 2: 4}, named=True) == {2}
    assert squad.top_scorers({}, named=True) == set()
    assert squad.top_scorers({1: 17, 2: 9}, named=False) == set()  # too few games recorded


def test_a_lineup_is_missing_only_in_a_played_game_with_a_score() -> None:
    assert squad.needs_lineup(make_game(score_maccabi=1, score_opponent=0))
    assert not squad.needs_lineup(make_game())  # no score
    assert not squad.needs_lineup(make_game(score_maccabi=0, score_opponent=0, awarded=1))
    assert not squad.needs_lineup(make_game(score_maccabi=1))


@pytest.mark.parametrize(
    ("sport", "lines", "partial"),
    [
        (Sport.FOOTBALL, 11, False),
        (Sport.FOOTBALL, 10, True),
        (Sport.BASKETBALL, 5, False),
        (Sport.BASKETBALL, 4, True),
        (Sport.VOLLEYBALL, 6, False),
        (Sport.VOLLEYBALL, 3, True),
        (Sport.VOLLEYBALL, 0, True),
    ],
)
def test_a_lineup_is_partial_under_a_teams_size(sport: Sport, lines: int, partial: bool) -> None:
    assert squad.lineup_is_partial(sport, lines) is partial


def test_players_are_ordered_by_position_games_scored_then_name() -> None:
    keys = {
        "keeper": squad.player_sort_key(Position.GOALKEEPER, 3, 0, "ב"),
        "defender, more games": squad.player_sort_key(Position.DEFENDER, 40, None, "ת"),
        "defender": squad.player_sort_key(Position.DEFENDER, 10, 5, "ת"),
        "defender, scored less": squad.player_sort_key(Position.DEFENDER, 10, 2, "א"),
        "defender, unknown": squad.player_sort_key(Position.DEFENDER, 10, None, "א"),
        "defender, by name": squad.player_sort_key(Position.DEFENDER, 10, None, "ב"),
        "no position": squad.player_sort_key(None, 50, 99, "א"),
    }
    assert sorted(keys, key=lambda name: keys[name]) == [
        "keeper",
        "defender, more games",
        "defender",
        "defender, scored less",
        "defender, unknown",
        "defender, by name",
        "no position",
    ]


def test_coaches_are_counted_with_the_sites_result_rule() -> None:
    games = [
        (make_game(played_on="2021-08-01", score_maccabi=2, score_opponent=0), 7),
        (make_game(played_on="2021-08-08", score_maccabi=1, score_opponent=1), 7),
        # a draw on the field, won on penalties: a win, as the hero counts it
        (make_game(played_on="2021-08-15", score_maccabi=1, score_opponent=1, penalties=1), 7),
        (make_game(played_on="2021-08-22", score_maccabi=0, score_opponent=1), 8),
        (make_game(played_on="2021-08-29", score_maccabi=0, score_opponent=0, awarded=1), 8),
        (make_game(played_on="2021-09-05"), 8),  # no score: counted as a game only
    ]
    tallies = squad.tally_coaches(games)
    first, second = tallies[7], tallies[8]
    assert (first.first_game, first.last_game) == (date(2021, 8, 1), date(2021, 8, 15))
    assert (first.games, first.wins, first.draws, first.losses) == (3, 2, 1, 0)
    assert (second.first_game, second.last_game) == (date(2021, 8, 22), date(2021, 9, 5))
    assert (second.games, second.wins, second.draws, second.losses) == (3, 1, 0, 1)


def test_a_coach_back_after_another_keeps_his_first_and_last_game() -> None:
    games = [
        (make_game(played_on="2021-08-22", score_maccabi=1, score_opponent=0), 7),
        (make_game(played_on="2021-08-01", score_maccabi=1, score_opponent=0), 7),
    ]
    tally = squad.tally_coaches(games)[7]
    assert (tally.first_game, tally.last_game) == (date(2021, 8, 1), date(2021, 8, 22))


def test_worn_numbers_come_most_worn_first() -> None:
    # A number above 99 is dropped by the build (`test_boxscore_edges`), so none arrives here.
    worn = [
        (D1, 1, 7),
        (D1, 2, 7),
        (D2, 3, 9),
        (D1, 7, 99),  # the largest real number
    ]
    assert squad.worn_numbers(Sport.BASKETBALL, worn) == [7, 99, 9]  # 99 and 9 tie: earliest
    assert squad.main_number(Sport.BASKETBALL, worn) == 7
    assert squad.main_number(Sport.VOLLEYBALL, []) is None
    assert squad.worn_numbers(Sport.FOOTBALL, [(D1, 1, 0), (D1, 2, 0), (D2, 3, 4)]) == [4]
