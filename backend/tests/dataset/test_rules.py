import json

import pytest

from maccabipedia.dataset.enums import Awarded, Penalties, Result, Sport
from maccabipedia.dataset.models import Game
from maccabipedia.dataset.rules import (
    AWARDED_DEFAULT,
    awarded_score,
    awarded_winner_agrees,
    default_awarded_score,
    derive_result,
    is_clean_sheet,
    shown_score,
)

SPORTS = list(Sport)


def make_game(**overrides: object) -> Game:
    fields: dict[str, object] = {
        "id": 1,
        "season_id": 1,
        "played_on": "1977-01-01",
        "kickoff": None,
        "competition_id": 1,
        "fixture": None,
        "opponent_id": 1,
        "home_away": 1,
        "venue_id": None,
        "crowd": None,
        "score_maccabi": None,
        "score_opponent": None,
        "penalties": None,
        "awarded": None,
        "awarded_maccabi": None,
        "awarded_opponent": None,
        "wiki_page_id": 1,
        "wiki_page_name": "x",
    }
    fields.update(overrides)
    return Game.model_validate_json(json.dumps(fields))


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


def test_defaults_are_the_agreed_constants() -> None:
    assert AWARDED_DEFAULT == {
        Sport.FOOTBALL: (3, 0),
        Sport.BASKETBALL: (20, 0),
        Sport.VOLLEYBALL: (3, 0),
    }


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
