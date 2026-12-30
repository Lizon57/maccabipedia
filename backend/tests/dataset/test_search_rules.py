"""The game search's stage and margin rules (T13)."""

from dataclasses import dataclass

import pytest

from maccabipedia.domain.enums import Awarded, Penalties, Sport
from maccabipedia.domain.search import margin_of, margins_of, sport_margins, stage_of


@pytest.mark.parametrize(
    ("fixture", "stage"),
    [
        ("גמר", "final"),
        ("גמר - משחק 3", "final"),
        ("גמר פלייאוף - משחק 1", "final"),
        ("פלייאוף - גמר - משחק 2", "final"),
        ("חצי גמר", "semi"),
        ("חצי גמר פלייאוף - משחק 1", "semi"),
        ("פלייאוף - חצי גמר - משחק 2", "semi"),
        ("רבע גמר - מחזור 4", "quarter"),
        ("רבע הגמר - משחק 1", "quarter"),
        ("שמינית גמר - משחק 1", "last16"),
        ("פלייאוף שמינית גמר - משחק 2", "last16"),
        ("שמינית הגמר - משחק 1", "last16"),
        # Groups, whatever their name, and rounds earlier than the last 16.
        ("בית הגמר - מחזור 3", None),
        ("בית גמר - מחזור 1", None),
        ("בית חצי הגמר - מחזור 1", None),
        ("32 האחרונות - משחק 1", None),
        ("טופ 16 - מחזור 1", None),
        ("פלייאוף - מקום 3-4 - משחק 5", None),
        ("משחק על המקום השלישי", None),
        ("מחזור 16", None),
        (None, None),
    ],
)
def test_the_stage_a_fixture_names(fixture: str | None, stage: str | None) -> None:
    assert stage_of(fixture) == stage


@dataclass(frozen=True)
class Played:
    score_maccabi: int | None
    score_opponent: int | None
    penalties: Penalties | None = None
    awarded: Awarded | None = None


@pytest.mark.parametrize(
    ("sport", "game", "margins"),
    [
        (Sport.FOOTBALL, Played(2, 1), ("close",)),
        (Sport.FOOTBALL, Played(0, 1), ("close",)),
        (Sport.FOOTBALL, Played(2, 0), ()),
        (Sport.FOOTBALL, Played(1, 1), ()),
        (Sport.FOOTBALL, Played(0, 3), ("big",)),
        (Sport.FOOTBALL, Played(5, 0), ("big", "huge")),
        (Sport.BASKETBALL, Played(80, 75), ("close",)),
        (Sport.BASKETBALL, Played(80, 74), ()),
        (Sport.BASKETBALL, Played(70, 90), ("big",)),
        (Sport.BASKETBALL, Played(100, 70), ("big", "huge")),
        (Sport.VOLLEYBALL, Played(3, 2), ("close",)),
        (Sport.VOLLEYBALL, Played(1, 3), ()),
        (Sport.VOLLEYBALL, Played(3, 0), ("big",)),
        # A shoot-out's game is level, whatever the night's score; awarded and unknown have none.
        (Sport.FOOTBALL, Played(0, 2, penalties=Penalties.WON), ()),
        (Sport.FOOTBALL, Played(3, 0, awarded=Awarded.WIN), ()),
        (Sport.FOOTBALL, Played(None, None), ()),
    ],
)
def test_the_margins_a_game_is_of(sport: Sport, game: Played, margins: tuple[str, ...]) -> None:
    assert margins_of(game, sport) == margins


def test_a_shoot_out_win_has_margin_0_and_an_awarded_game_none() -> None:
    assert margin_of(Played(1, 1, penalties=Penalties.WON)) == 0
    assert margin_of(Played(3, 0, awarded=Awarded.WIN)) is None


def test_volleyball_has_no_huge_margin() -> None:
    assert sport_margins(Sport.VOLLEYBALL) == ("close", "big")
    assert sport_margins(Sport.FOOTBALL) == ("close", "big", "huge")
