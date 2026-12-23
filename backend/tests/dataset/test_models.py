import json
from pathlib import Path

import pytest
from pydantic import TypeAdapter, ValidationError

from maccabipedia.dataset.tables.common import unescape_row
from maccabipedia.dataset.tables.game_rows import SPORT_COLUMNS, decode_games
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Game, Team

FIXTURES = Path(__file__).parent / "fixtures" / "data" / "raw" / "cargo"

GAME = {
    "id": 1,
    "season_id": 1,
    "played_on": "1994-05-17",
    "kickoff": "17:00",
    "competition_id": 1,
    "fixture": "חצי גמר",
    "opponent_id": 2,
    "home_away": 3,
    "venue_id": 3,
    "crowd": 25000,
    "score_maccabi": 3,
    "score_opponent": 3,
    "penalties": 1,
    "awarded": None,
    "awarded_maccabi": None,
    "awarded_opponent": None,
    "won_title": False,
    "wiki_page_id": 8979,
    "wiki_page_name": "משחק",
}


def test_game_field_order_is_the_file_order() -> None:
    game = Game.model_validate_json(json.dumps(GAME))
    assert list(game.model_dump(mode="json")) == list(GAME)
    assert game.model_dump(mode="json") == GAME


@pytest.mark.parametrize("extra", ["sport", "weekday", "match_day"])
def test_no_field_outside_the_model(extra: str) -> None:
    with pytest.raises(ValidationError):
        Game.model_validate_json(json.dumps({**GAME, extra: 1}))


@pytest.mark.parametrize(
    "change", [{"home_away": 5}, {"awarded": 3}, {"penalties": 0}, {"kickoff": "7:00"}]
)
def test_out_of_range_values_fail(change: dict[str, object]) -> None:
    with pytest.raises(ValidationError):
        Game.model_validate_json(json.dumps({**GAME, **change}))


def test_strict_types() -> None:
    with pytest.raises(ValidationError):
        Game.model_validate_json(json.dumps({**GAME, "crowd": "25000"}))


def test_team_requires_every_field() -> None:
    with pytest.raises(ValidationError):
        Team.model_validate_json('{"id": 1, "name": "x"}')


def test_fixture_games_decode_for_every_sport() -> None:
    expected = {Sport.FOOTBALL: 17, Sport.BASKETBALL: 16, Sport.VOLLEYBALL: 15}
    tables = {
        Sport.FOOTBALL: "Football_Games",
        Sport.BASKETBALL: "Basketball_Games",
        Sport.VOLLEYBALL: "Volleyball_Games",
    }
    for sport in tables:
        rows = [
            row
            for path in sorted((FIXTURES / "games" / f"{sport.value[0]}_games").glob("*.json"))
            for row in map(unescape_row, json.loads(path.read_text("utf-8")))
        ]
        games, problems, _ = decode_games(rows, sport)
        assert problems == []
        assert len(games) == expected[sport]
        assert SPORT_COLUMNS[sport].score_maccabi in rows[0]
    adapter = TypeAdapter(list[Team])
    assert adapter.validate_json("[]") == []
