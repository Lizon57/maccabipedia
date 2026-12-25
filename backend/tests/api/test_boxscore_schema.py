import pytest
from pydantic import ValidationError

from maccabipedia.api.schemas.game import Boxscore, GameDetail
from tests.api.boxscore_samples import basketball_boxscore, football_boxscore, volleyball_boxscore


@pytest.mark.parametrize("make", [football_boxscore, basketball_boxscore, volleyball_boxscore])
def test_a_boxscore_of_every_sport_round_trips_through_json(make: type) -> None:
    boxscore = make()
    assert Boxscore.model_validate_json(boxscore.model_dump_json()) == boxscore
    assert [side.side for side in boxscore.sides] == ["maccabi", "opponent"]


def test_an_unknown_event_or_period_kind_is_rejected() -> None:
    data = football_boxscore().model_dump()
    data["events"][0]["event"] = "corner"
    with pytest.raises(ValidationError):
        Boxscore.model_validate(data)
    data = basketball_boxscore().model_dump()
    data["periods"][0]["kind"] = "third"
    with pytest.raises(ValidationError):
        Boxscore.model_validate(data)


def test_the_boxscore_is_required_but_nullable_on_a_game() -> None:
    schema = GameDetail.model_json_schema()
    assert "boxscore" in schema["required"]
    kinds = {
        option.get("type") or option.get("$ref")
        for option in schema["properties"]["boxscore"]["anyOf"]
    }
    assert "null" in kinds
