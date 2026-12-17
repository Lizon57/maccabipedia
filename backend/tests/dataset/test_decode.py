from typing import Any

import pytest

from maccabipedia.dataset.decode import (
    SPORT_COLUMNS,
    DecodeError,
    decode_game,
    decode_games,
    unescape_row,
)
from maccabipedia.dataset.enums import Awarded, HomeAway, Penalties, Sport
from maccabipedia.dataset.rules import AWARDED_DEFAULT

SPORTS = list(Sport)


def raw(sport: Sport, **overrides: Any) -> dict[str, Any]:
    """A plain, valid raw row; ``score=(m, o)`` sets the sport's score columns."""
    columns = SPORT_COLUMNS[sport]
    row: dict[str, Any] = {
        "_pageName": "משחק:one",
        "_pageID": "100",
        "Date": "1976-10-02",
        "Hour": "20:30",
        "Season": "1976/77",
        "Competition": "ליגה",
        "Leg": "מחזור 33",
        "Opponent": "ביתר ירושלים",
        "HomeAway": "בית",
        "Stadium": "אולם",
        "ResultOpt": "1",
        "Technical": "",
        "Crowd": "5000",
        columns.score_maccabi: "2",
        columns.score_opponent: "1",
    }
    if columns.penalties:
        row[columns.penalties] = "-1"
    score: tuple[int, int] | None = overrides.pop("score", None)
    if score is not None:
        row[columns.score_maccabi], row[columns.score_opponent] = (str(n) for n in score)
    row.update(overrides)
    return row


@pytest.mark.parametrize("sport", SPORTS)
def test_plain_row(sport: Sport) -> None:
    game = decode_game(raw(sport), sport)
    assert game.page_id == 100
    assert game.season_label == "1976/77"
    assert game.played_on.isoformat() == "1976-10-02"
    assert game.kickoff == "20:30"
    assert game.fixture == "מחזור 33"
    assert (game.score_maccabi, game.score_opponent) == (2, 1)
    assert game.awarded is None
    assert game.crowd == 5000
    assert game.result_opt == 1
    assert game.penalties is None


@pytest.mark.parametrize("sport", SPORTS)
def test_escaped_names_are_decoded(sport: Sport) -> None:
    row = raw(
        sport,
        _pageName="משחק:x &quot;y&quot;",
        Opponent="צסק&quot;א מוסקבה",
        Stadium="אצטדיון ימק&#34;א",
    )
    game = decode_game(unescape_row(row), sport)
    assert game.opponent_name == 'צסק"א מוסקבה'
    assert game.venue_name == 'אצטדיון ימק"א'
    assert game.page_name == 'משחק:x "y"'


@pytest.mark.parametrize("sport", SPORTS)
def test_blanks_become_null(sport: Sport) -> None:
    game = decode_game(raw(sport, Hour=None, Stadium="", Crowd=""), sport)
    assert (game.kickoff, game.venue_name, game.crowd) == (None, None, None)
    assert decode_game(raw(sport, Crowd="0"), sport).crowd is None


@pytest.mark.parametrize("sport", SPORTS)
@pytest.mark.parametrize(
    ("hour", "expected"),
    [
        ("9:30", "09:30"),
        ("17:00", "17:00"),
        ("17:00:00", "17:00"),
        ("00:00", None),
        ("", None),
    ],
)
def test_kickoff(sport: Sport, hour: str, expected: str | None) -> None:
    assert decode_game(raw(sport, Hour=hour), sport).kickoff == expected


@pytest.mark.parametrize("sport", SPORTS)
@pytest.mark.parametrize("hour", ["25:00", "12:75", "noon", "12"])
def test_bad_hour_fails(sport: Sport, hour: str) -> None:
    with pytest.raises(DecodeError, match="Hour"):
        decode_game(raw(sport, Hour=hour), sport)


@pytest.mark.parametrize("sport", SPORTS)
@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("בית", HomeAway.HOME),
        ("חוץ", HomeAway.AWAY),
        ("נייטרלי", HomeAway.NEUTRAL),
        ("רדיוס", HomeAway.RADIUS),
    ],
)
def test_home_away(sport: Sport, text: str, expected: HomeAway) -> None:
    assert decode_game(raw(sport, HomeAway=text), sport).home_away is expected


@pytest.mark.parametrize("sport", SPORTS)
@pytest.mark.parametrize("value", ["-1", "0", "", None])
def test_technical_none(sport: Sport, value: str | None) -> None:
    assert decode_game(raw(sport, Technical=value), sport).awarded is None


@pytest.mark.parametrize("sport", SPORTS)
def test_technical_win_and_loss(sport: Sport) -> None:
    winner, loser = AWARDED_DEFAULT[sport]
    win = decode_game(raw(sport, Technical="1", score=(winner, loser)), sport)
    loss = decode_game(raw(sport, Technical="2", score=(loser, winner)), sport)
    assert win.awarded is Awarded.WIN
    assert loss.awarded is Awarded.LOSS


@pytest.mark.parametrize("sport", SPORTS)
@pytest.mark.parametrize(
    ("column", "value"), [("HomeAway", "somewhere"), ("Technical", "3"), ("Hour", "xx")]
)
def test_unknown_value_fails(sport: Sport, column: str, value: str) -> None:
    with pytest.raises(DecodeError, match=column):
        decode_game(raw(sport, **{column: value}), sport)


@pytest.mark.parametrize("sport", SPORTS)
@pytest.mark.parametrize(
    ("leg", "expected"),
    [
        ("מחזור 33", "מחזור 33"),
        ("שלב הבתים - מחזור 2", "שלב הבתים - מחזור 2"),
        ("חצי גמר", "חצי גמר"),
        ("רבע גמר - משחק 2", "רבע גמר - משחק 2"),
        ("שלב לא ידוע - משחק 1", "שלב לא ידוע - משחק 1"),
        ("", None),
        (None, None),
    ],
)
def test_fixture(sport: Sport, leg: str | None, expected: str | None) -> None:
    assert decode_game(raw(sport, Leg=leg), sport).fixture == expected


@pytest.mark.parametrize("sport", SPORTS)
def test_errors_are_collected_by_page_id(sport: Sport) -> None:
    rows = [
        raw(sport, _pageID="7", HomeAway="nowhere"),
        raw(sport),
        raw(sport, _pageID="9", Technical="5", Hour="99:99"),
    ]
    with pytest.raises(DecodeError) as caught:
        decode_games(rows, sport)
    problems = caught.value.problems
    assert len(problems) == 3
    assert problems[0].startswith("7: ")
    assert all(p.startswith(("7: ", "9: ")) for p in problems)


@pytest.mark.parametrize("sport", SPORTS)
def test_decode_games_returns_all_good_rows(sport: Sport) -> None:
    rows = [raw(sport, _pageID="1"), raw(sport, _pageID="2")]
    assert [g.page_id for g in decode_games(rows, sport)] == [1, 2]


@pytest.mark.parametrize("value", ["-1", "", None])
def test_football_penalties_none(value: str | None) -> None:
    assert decode_game(raw(Sport.FOOTBALL, Penalties=value), Sport.FOOTBALL).penalties is None


def test_football_penalties_won_and_lost() -> None:
    won = decode_game(raw(Sport.FOOTBALL, Penalties="1", score=(1, 1)), Sport.FOOTBALL)
    lost = decode_game(raw(Sport.FOOTBALL, Penalties="2", score=(1, 1)), Sport.FOOTBALL)
    assert won.penalties is Penalties.WON
    assert lost.penalties is Penalties.LOST


def test_football_penalties_unknown_fails() -> None:
    with pytest.raises(DecodeError, match="Penalties"):
        decode_game(raw(Sport.FOOTBALL, Penalties="7"), Sport.FOOTBALL)


@pytest.mark.parametrize("sport", [Sport.BASKETBALL, Sport.VOLLEYBALL])
def test_other_sports_ignore_a_penalties_column(sport: Sport) -> None:
    assert decode_game(raw(sport, Penalties="1"), sport).penalties is None


@pytest.mark.parametrize("sport", [Sport.BASKETBALL, Sport.VOLLEYBALL])
def test_zero_zero_means_no_score(sport: Sport) -> None:
    game = decode_game(raw(sport, score=(0, 0), ResultOpt=""), sport)
    assert (game.score_maccabi, game.score_opponent) == (None, None)


def test_football_zero_zero_is_a_draw() -> None:
    game = decode_game(raw(Sport.FOOTBALL, score=(0, 0), ResultOpt="2"), Sport.FOOTBALL)
    assert (game.score_maccabi, game.score_opponent) == (0, 0)


@pytest.mark.parametrize("sport", SPORTS)
def test_awarded_default_score_leaves_no_override(sport: Sport) -> None:
    winner, loser = AWARDED_DEFAULT[sport]
    win = decode_game(raw(sport, Technical="1", score=(winner, loser)), sport)
    loss = decode_game(raw(sport, Technical="2", score=(loser, winner)), sport)
    for game in (win, loss):
        assert (game.score_maccabi, game.score_opponent) == (None, None)
        assert (game.awarded_maccabi, game.awarded_opponent) == (None, None)


@pytest.mark.parametrize("sport", SPORTS)
def test_awarded_other_score_becomes_the_override(sport: Sport) -> None:
    game = decode_game(raw(sport, Technical="1", score=(2, 1)), sport)
    assert (game.awarded_maccabi, game.awarded_opponent) == (2, 1)
    assert (game.score_maccabi, game.score_opponent) == (None, None)


@pytest.mark.parametrize("sport", SPORTS)
def test_awarded_score_contradicting_awarded_fails(sport: Sport) -> None:
    with pytest.raises(DecodeError, match="contradicts"):
        decode_game(raw(sport, Technical="1", score=(1, 2)), sport)


@pytest.mark.parametrize("sport", SPORTS)
def test_zero_zero_rule_never_touches_an_awarded_game(sport: Sport) -> None:
    # 0:0 on an awarded game is a contradiction, not a "never entered" score.
    with pytest.raises(DecodeError, match="contradicts"):
        decode_game(raw(sport, Technical="1", score=(0, 0)), sport)


@pytest.mark.parametrize("sport", SPORTS)
def test_one_score_missing_fails(sport: Sport) -> None:
    columns = SPORT_COLUMNS[sport]
    with pytest.raises(DecodeError, match="only one"):
        decode_game(raw(sport, **{columns.score_opponent: ""}), sport)


BAD_ENTITY = "x&amp;amp;amp;amp;quot;y"


@pytest.mark.parametrize("sport", SPORTS)
def test_an_undecodable_name_is_collected_by_page_id(sport: Sport) -> None:
    rows = [
        raw(sport, _pageID="5", Opponent=BAD_ENTITY),
        raw(sport, _pageID="6", Stadium=BAD_ENTITY),
    ]
    with pytest.raises(DecodeError) as caught:
        decode_games(rows, sport)
    assert [p.split(":")[0] for p in caught.value.problems] == ["5", "6"]
    assert "Opponent" in caught.value.problems[0]
    assert "Stadium" in caught.value.problems[1]


def test_unescape_row_refuses_an_entity_left_after_three_passes() -> None:
    with pytest.raises(ValueError, match="entity"):
        unescape_row({"Opponent": BAD_ENTITY})
    assert unescape_row({"a": "&quot;", "n": 1, "l": ["&amp;"], "x": None}) == {
        "a": '"',
        "n": 1,
        "l": ["&"],
        "x": None,
    }


@pytest.mark.parametrize("sport", SPORTS)
@pytest.mark.parametrize("precision", [None, 0, 1])
def test_day_precisions_are_accepted(sport: Sport, precision: int | None) -> None:
    row = raw(sport, Date__precision=precision)
    assert decode_game(row, sport).played_on.isoformat() == "1976-10-02"


@pytest.mark.parametrize("sport", SPORTS)
@pytest.mark.parametrize("precision", [2, 3, 7])
def test_any_other_date_precision_fails(sport: Sport, precision: int) -> None:
    with pytest.raises(DecodeError, match="precision"):
        decode_game(raw(sport, Date__precision=precision), sport)


@pytest.mark.parametrize("sport", SPORTS)
@pytest.mark.parametrize(
    "date_text",
    ["1994-05-17xyz", "1994-05", "1994", "1994-05-17 00:00:00", "17-05-1994", "1994-13-01"],
)
def test_a_date_must_be_exactly_a_day(sport: Sport, date_text: str) -> None:
    with pytest.raises(DecodeError, match="Date is not a date"):
        decode_game(raw(sport, Date=date_text), sport)
