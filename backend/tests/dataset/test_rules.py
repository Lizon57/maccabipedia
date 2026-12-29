import pytest

from maccabipedia.corrections.result_opt_differs import RESULT_OPT_DIFFERS
from maccabipedia.domain.enums import Awarded, CompetitionKind, Penalties, Result, Sport
from maccabipedia.domain.models import Competition
from maccabipedia.domain.rules import (
    AWARDED_DEFAULT,
    awarded_score,
    awarded_winner_agrees,
    competition_kind,
    default_awarded_score,
    derive_result,
    is_clean_sheet,
    official_games,
    shown_score,
)
from tests.dataset.helpers import make_game

SPORTS = list(Sport)


@pytest.mark.parametrize("sport", SPORTS)
def test_awarded_score_turns_the_default_to_maccabis_side(sport: Sport) -> None:
    winner, loser = AWARDED_DEFAULT[sport]
    assert awarded_score(make_game(awarded=1), sport) == (winner, loser)
    assert awarded_score(make_game(awarded=2), sport) == (loser, winner)
    assert default_awarded_score(sport, Awarded.LOSS) == (loser, winner)


@pytest.mark.parametrize("sport", SPORTS)
def test_awarded_score_override_and_none(sport: Sport) -> None:
    game = make_game(awarded=1, awarded_maccabi=2, awarded_opponent=1)
    assert awarded_score(game, sport) == (2, 1)
    assert awarded_score(make_game(), sport) is None


@pytest.mark.parametrize("sport", SPORTS)
def test_shown_score(sport: Sport) -> None:
    played = make_game(score_maccabi=1, score_opponent=0)
    assert shown_score(played, sport) == (1, 0)
    assert shown_score(make_game(), sport) is None
    awarded = make_game(awarded=2)
    winner, loser = AWARDED_DEFAULT[sport]
    assert shown_score(awarded, sport) == (loser, winner)


def test_derive_result() -> None:
    assert derive_result(make_game(score_maccabi=2, score_opponent=1)) is Result.WIN
    assert derive_result(make_game(score_maccabi=1, score_opponent=2)) is Result.LOSS
    assert derive_result(make_game(score_maccabi=1, score_opponent=1)) is Result.DRAW
    tie = {"score_maccabi": 3, "score_opponent": 3}
    assert derive_result(make_game(penalties=Penalties.WON, **tie)) is Result.WIN
    assert derive_result(make_game(penalties=Penalties.LOST, **tie)) is Result.LOSS
    assert derive_result(make_game()) is None


def test_awarded_beats_the_score() -> None:
    assert derive_result(make_game(awarded=1, score_maccabi=0, score_opponent=5)) is Result.WIN
    assert derive_result(make_game(awarded=2, score_maccabi=5, score_opponent=0)) is Result.LOSS
    assert derive_result(make_game(awarded=1)) is Result.WIN


def test_awarded_winner_agrees() -> None:
    assert awarded_winner_agrees(Awarded.WIN, 2, 1)
    assert not awarded_winner_agrees(Awarded.WIN, 1, 2)
    assert not awarded_winner_agrees(Awarded.WIN, 1, 1)
    assert awarded_winner_agrees(Awarded.LOSS, 0, 20)
    assert not awarded_winner_agrees(Awarded.LOSS, 20, 0)


@pytest.mark.parametrize("sport", SPORTS)
def test_is_clean_sheet(sport: Sport) -> None:
    assert is_clean_sheet(make_game(score_maccabi=2, score_opponent=0), sport)
    assert is_clean_sheet(make_game(score_maccabi=0, score_opponent=0), sport)
    assert not is_clean_sheet(make_game(score_maccabi=2, score_opponent=1), sport)
    assert not is_clean_sheet(make_game(), sport)  # no score
    # An awarded win shows the awarded score (opponent 0), an awarded loss does not.
    assert is_clean_sheet(make_game(awarded=1), sport)
    assert not is_clean_sheet(make_game(awarded=2), sport)
    # The awarded override decides, not the played score.
    assert not is_clean_sheet(
        make_game(
            awarded=1, awarded_maccabi=2, awarded_opponent=1, score_maccabi=3, score_opponent=0
        ),
        sport,
    )


def test_a_shoot_out_decides_even_when_the_played_score_is_not_a_tie() -> None:
    # T12 Q3, football pages 8149 and 10045: lost 1:2, level on aggregate, won the shoot-out.
    played = {"score_maccabi": 1, "score_opponent": 2}
    assert derive_result(make_game(penalties=Penalties.WON, **played)) is Result.WIN
    assert derive_result(
        make_game(penalties=Penalties.LOST, score_maccabi=2, score_opponent=1)
    ) is (Result.LOSS)
    assert derive_result(make_game(penalties=Penalties.WON)) is None  # no score: no result


def test_the_golden_set_game_stays_a_loss_and_is_the_one_known_difference() -> None:
    # T12 Q3 + D96, volleyball 37467: lost the sets 1:3, won the golden set (the wiki: a win).
    assert derive_result(make_game(score_maccabi=1, score_opponent=3)) is Result.LOSS
    assert (Sport.VOLLEYBALL, 37467) in RESULT_OPT_DIFFERS
    assert len(RESULT_OPT_DIFFERS) == 1


@pytest.mark.parametrize(
    ("league", "cup", "international", "kind"),
    [
        (True, False, False, CompetitionKind.LEAGUE),
        (False, True, False, CompetitionKind.CUP),
        (False, False, True, CompetitionKind.INTERNATIONAL),
        (False, False, False, CompetitionKind.OTHER),
        # Forced overlaps, none on the wiki today: international, then league, then cup.
        (True, False, True, CompetitionKind.INTERNATIONAL),
        (False, True, True, CompetitionKind.INTERNATIONAL),
        (True, True, False, CompetitionKind.LEAGUE),
        (True, True, True, CompetitionKind.INTERNATIONAL),
    ],
)
def test_competition_kind(
    league: bool, cup: bool, international: bool, kind: CompetitionKind
) -> None:
    competition = Competition(
        id=1,
        name="x",
        current_name=None,
        is_league=league,
        is_cup=cup,
        is_international=international,
        is_official=True,
        is_second_tier=False,
        shelf_rank=None,
        group_id=1,
    )
    assert competition_kind(competition) is kind


def test_official_games_keeps_the_official_ones_in_their_order() -> None:
    official, friendly = (
        Competition(
            id=id,
            name="x",
            current_name=None,
            is_league=True,
            is_cup=False,
            is_international=False,
            is_official=is_official,
            is_second_tier=False,
            shelf_rank=None,
            group_id=id,
        )
        for id, is_official in ((1, True), (2, False))
    )
    games = [make_game(id=i, competition_id=c) for i, c in ((5, 1), (6, 2), (7, 1))]
    assert [g.id for g in official_games(games, {1: official, 2: friendly})] == [5, 7]
