"""The boxscore tables of the build (T15): football events, basketball and volleyball lines."""

from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest

from maccabipedia.dataset import build, validate
from maccabipedia.dataset.report import BuildError, BuildReport
from maccabipedia.static_files import CheckError
from tests.conftest import Built, assert_unchanged, digest_files
from tests.dataset.fixtures import boxscores as fx
from tests.dataset.helpers import (
    add_players,
    copy_fixture,
    edit_game,
    game_id,
    read_static,
    rows_of,
)

FOOTBALL_PAGE = 8254  # 1976/77, 4:2
BASKETBALL_PAGE = 55558  # 2025/26
BASKETBALL_OLD_PAGE = 52229  # 1976/77
VOLLEYBALL_PAGE = 36517  # 2022/23


def football_rows() -> list[dict[str, Any]]:
    page = FOOTBALL_PAGE
    return [
        fx.football_row(page, "דני כהן", 1, 1, 111, number=1),  # starter, goalkeeper
        fx.football_row(page, "דני כהן", 1, 9),  # captain
        fx.football_row(page, "יוסי לוי", 1, 1, number=9),
        fx.football_row(page, "אבי דהן", 1, 2, number=0),  # bench, number 0 = unknown
        fx.football_row(page, "אבי דהן", 1, 5, minute=60),  # sub in
        fx.football_row(page, "יוסי לוי", 1, 6, minute=60),  # sub out
        fx.football_row(page, "יוסי לוי", 1, 3, 35, minute=10),  # penalty goal ...
        fx.football_row(page, "יוסי לוי", 1, 8, 81, minute=10),  # ... and its companion row
        fx.football_row(page, "יוסי לוי", 1, 3, 32, minute=20),
        fx.football_row(page, "אבי דהן", 1, 3, 31, minute=70),
        fx.football_row(page, "אבי דהן", 1, 4, 41, minute=70),
        fx.football_row(page, "יוסי לוי", 1, 3, 38, minute=80),  # subtype 38 (corner)
        fx.football_row(page, "רון בר", 0, 2, 211, number=7),
        fx.football_row(
            page, "רון בר", 0, 3, 33, minute=40
        ),  # the opponent's own goal counts for Maccabi
        fx.football_row(page, "יוסי לוי", 0, 3, 31, minute=50),  # same name, other side
        fx.football_row(page, "יוסי לוי", 0, 3, 31, minute=0),  # unknown minute
        fx.football_row(page, "שחקן מחוץ", 0, 7, 73, minute=88),  # only events: red card
        fx.football_row(page, "דני כהן", 1, 7, 74, minute=30),
        fx.football_row(page, "דני כהן", 1, 7, 72, minute=44),
    ]


def build_static(data_dir: Path) -> BuildReport:
    report = build.build(data_dir)
    validate.check(data_dir)
    return report


@pytest.fixture(scope="module")
def football_built(tmp_path_factory: pytest.TempPathFactory) -> Iterator[Built]:
    """The fixture with the football rows added and built once; the two tests that only read it
    share it, read only and checked at teardown like `built` (a test that changes rows or files
    keeps its own ``data_dir``)."""
    path = copy_fixture(tmp_path_factory.mktemp("football-built"))
    add_players(path, "football", "1976/77", football_rows())
    report = build.build(path)
    validate.check(path)
    before = digest_files(path)
    yield Built(path, report)
    assert_unchanged(path, before, "football_built")


def test_football_lineups_events_and_people(football_built: Built) -> None:
    data_dir = football_built.path
    lineups = read_static(data_dir, "football/lineups/1976-77.json")
    # Maccabi's lines first, then the opponent's, in the wiki's order; unique across the game
    assert [(row["line"], row["side"]) for row in lineups] == [
        *[(n, "maccabi") for n in (1, 2, 3)],
        *[(n, "opponent") for n in (4, 5, 6)],
    ]
    keeper = lineups[0]
    assert (keeper["number"], keeper["starter"], keeper["captain"], keeper["goalkeeper"]) == (
        1,
        True,
        True,
        True,
    )
    bench = next(row for row in lineups if row["starter"] is False and row["side"] == "maccabi")
    assert bench["number"] is None  # number 0 is unknown
    assert all(row["played"] is None for row in lineups)  # football derives it
    only_events = lineups[-1]
    assert only_events["starter"] is None and only_events["person_id"] > 0
    people = {p["id"]: p for p in read_static(data_dir, "people.json")}
    sides = {row["person_id"]: row["side"] for row in lineups}
    for person_id, side in sides.items():
        assert people[person_id]["is_stub"] == (side == "opponent")
    # one name on both sides: two people, one a stub
    same = [p for p in people.values() if p["name"] == "יוסי לוי"]
    assert sorted(p["is_stub"] for p in same) == [False, True]
    assert all(p["stub_sport"] == "football" for p in same if p["is_stub"])


def test_football_events_keep_the_wiki_order_and_map_subtypes(football_built: Built) -> None:
    data_dir, report = football_built.path, football_built.report
    events = read_static(data_dir, "football/events/1976-77.json")
    shown = [(e["event"], e["how"], e["minute"]) for e in events]
    assert shown[:3] == [("sub_in", None, 60), ("sub_out", None, 60), ("goal", "penalty", 10)]
    assert ("goal", "header", 20) in shown
    assert ("goal", "own_goal", 40) in shown
    assert ("goal", None, 80) in shown  # subtype 38
    assert ("goal", None, None) in shown  # minute 0 is unknown
    assert ("assist", None, 70) in shown
    assert [e for e in shown if e[0] in ("yellow", "second_yellow", "red")] == [
        ("red", None, 88),
        ("yellow", None, 30),
        ("second_yellow", None, 44),
    ]
    assert len([e for e in shown if e[0] == "goal"]) == 7  # the 8/81 companion is no goal
    # goals do not add up to 4:2: reported, never a failure
    assert any(w.startswith(f"football {FOOTBALL_PAGE}: goals") for w in report.warnings)


def test_an_unknown_football_event_stops_with_the_page_id(data_dir: Path) -> None:
    rows = [*football_rows(), fx.football_row(FOOTBALL_PAGE, "דני כהן", 1, 14, 141, minute=5)]
    add_players(data_dir, "football", "1976/77", rows)
    with pytest.raises(BuildError, match=rf"{FOOTBALL_PAGE} .*unknown EventType/SubType 14/141"):
        build.build(data_dir)
    rows = [*football_rows(), fx.football_row(FOOTBALL_PAGE, "דני כהן", 1, 3, 77, minute=5)]
    add_players(data_dir, "football", "1976/77", rows)
    with pytest.raises(BuildError, match="3/77"):
        build.build(data_dir)


def test_player_rows_of_another_page_stop_the_build(data_dir: Path) -> None:
    add_players(data_dir, "football", "1976/77", [fx.football_row(1, "דני כהן", 1, 1)])
    with pytest.raises(BuildError, match="1: player rows of a page that is not a football"):
        build.build(data_dir)


def test_coaches_become_officials_and_the_opponents_coach_a_stub(built: Built) -> None:
    data_dir = built.path
    officials = read_static(data_dir, "football/officials/1976-77.json")
    people = {p["id"]: p for p in read_static(data_dir, "people.json")}
    game = next(row for row in officials if row["side"] == "opponent")
    assert people[game["person_id"]]["is_stub"] is True
    assert {row["role"] for row in officials} == {"head_coach"}
    maccabi = [row for row in officials if row["side"] == "maccabi"]
    assert all(not people[row["person_id"]]["is_stub"] for row in maccabi)


def test_basketball_lines_rules_and_three_overtimes(data_dir: Path) -> None:
    edit_game(data_dir, "basketball", BASKETBALL_PAGE, **fx.THREE_OVERTIMES)
    page = BASKETBALL_PAGE
    rows = [
        fx.basketball_row(page, "א א", 1, points=12, starter=1, number=4),
        fx.basketball_row(page, "ב ב", 1, points=None, minutes=8),  # null points with minutes
        fx.basketball_row(page, "ג ג", 1, points=None, minutes=None, played=0),
        fx.basketball_row(page, "ד ד", 0, points=5, minutes=20),  # no starters on this side
    ]
    rows[0]["IsCaptain"] = 1  # the only captain
    add_players(data_dir, "basketball", "2025/26", rows)
    report = build_static(data_dir)
    lines = read_static(data_dir, "basketball/lineups/2025-26.json")
    assert [row["starter"] for row in lines] == [True, False, False, None]
    assert [row["played"] for row in lines] == [True, True, False, True]
    assert [row["captain"] for row in lines] == [True, False, False, False]
    stats = read_static(data_dir, "basketball/player_lines/2025-26.json")
    assert [row["points"] for row in stats] == [12, 0, None, 5]  # null with minutes -> 0
    periods = rows_of(
        read_static(data_dir, "basketball/periods/2025-26.json"), game_id(data_dir, BASKETBALL_PAGE)
    )
    assert [(p["kind"], p["number"]) for p in periods] == [
        *[("quarter", n) for n in (1, 2, 3, 4)],
        *[("overtime", n) for n in (1, 2, 3)],
    ]
    assert not [w for w in report.warnings if str(page) in w]


def test_basketball_halves_only_and_periods_that_do_not_add_up(data_dir: Path) -> None:
    edit_game(data_dir, "basketball", BASKETBALL_OLD_PAGE, **fx.HALVES_ONLY)
    edit_game(
        data_dir,
        "basketball",
        BASKETBALL_PAGE,
        **{**fx.THREE_OVERTIMES, "TotalPointsMaccabi": 99, "ResultOpt": 3},
    )
    add_players(
        data_dir,
        "basketball",
        "1976/77",
        [fx.basketball_row(BASKETBALL_OLD_PAGE, "א א", 1)],
    )
    report = build_static(data_dir)
    periods = rows_of(
        read_static(data_dir, "basketball/periods/1976-77.json"),
        game_id(data_dir, BASKETBALL_OLD_PAGE),
    )
    assert [(p["kind"], p["number"], p["maccabi"], p["opponent"]) for p in periods] == [
        ("half", 1, 56, 40),
        ("half", 2, 63, 53),
    ]
    assert any(str(BASKETBALL_PAGE) in w and "do not add up" in w for w in report.warnings)
    found = read_static(data_dir, "basketball/periods/2025-26.json")
    assert not rows_of(found, game_id(data_dir, BASKETBALL_PAGE))


def test_volleyball_points_golden_set_and_a_side_with_no_points(data_dir: Path) -> None:
    edit_game(data_dir, "volleyball", VOLLEYBALL_PAGE, **fx.GOLDEN_SET)
    page = VOLLEYBALL_PAGE
    rows = [
        fx.volleyball_row(page, "א א", 1, 20, number=3),
        fx.volleyball_row(page, "ב ב", 1, None),  # a side with points: no entry means none
        fx.volleyball_row(page, "ג ג", 2, None),  # a side with no points at all
        fx.volleyball_row(
            page, "ג ג", 2, None, number=-1
        ),  # the same name twice, as the wiki has it
    ]
    add_players(data_dir, "volleyball", "2022/23", rows)
    report = build_static(data_dir)
    assert not any(f"volleyball {page}" in w for w in report.warnings)
    stats = read_static(data_dir, "volleyball/player_lines/2022-23.json")
    assert [row["points"] for row in stats] == [20, 0, None, None]
    lines = read_static(data_dir, "volleyball/lineups/2022-23.json")
    assert [row["number"] for row in lines] == [3, None, None, None]
    assert all(row["starter"] is None and row["goalkeeper"] is None for row in lines)
    periods = rows_of(
        read_static(data_dir, "volleyball/periods/2022-23.json"), game_id(data_dir, VOLLEYBALL_PAGE)
    )
    assert [(p["kind"], p["number"]) for p in periods] == [
        *[("set", n) for n in (1, 2, 3, 4)],
        ("golden_set", 1),
    ]


def test_volleyball_points_that_disagree_with_the_sets_warn_and_drop_the_periods(
    data_dir: Path,
) -> None:
    edit_game(
        data_dir, "volleyball", VOLLEYBALL_PAGE, **{**fx.GOLDEN_SET, "TotalPointsMaccabi": 99}
    )
    add_players(
        data_dir, "volleyball", "2022/23", [fx.volleyball_row(VOLLEYBALL_PAGE, "א א", 1, 5)]
    )
    report = build_static(data_dir)
    assert any(f"volleyball {VOLLEYBALL_PAGE}: sets add up to" in w for w in report.warnings)
    periods = read_static(data_dir, "volleyball/periods/2022-23.json")
    assert not rows_of(periods, game_id(data_dir, VOLLEYBALL_PAGE))


def test_shirt_numbers_zero_is_a_shirt_in_basketball_and_unknown_in_football(
    data_dir: Path,
) -> None:
    add_players(
        data_dir,
        "basketball",
        "2025/26",
        [
            fx.basketball_row(BASKETBALL_PAGE, "א א", 1, number=0),
            fx.basketball_row(BASKETBALL_PAGE, "ב ב", 1, number=-1),
            fx.basketball_row(BASKETBALL_PAGE, "ג ג", 1, number=7),
        ],
    )
    add_players(
        data_dir,
        "football",
        "1976/77",
        [
            fx.football_row(FOOTBALL_PAGE, "א א", 1, 1, number=0),
            fx.football_row(FOOTBALL_PAGE, "ב ב", 1, 1, number=-1),
            fx.football_row(FOOTBALL_PAGE, "ג ג", 1, 1, number=7),
        ],
    )
    build_static(data_dir)
    basketball = read_static(data_dir, "basketball/lineups/2025-26.json")
    assert [row["number"] for row in basketball] == [0, None, 7]
    football = read_static(data_dir, "football/lineups/1976-77.json")
    assert [row["number"] for row in football] == [None, None, 7]


def test_every_goal_subtype_of_the_table_builds_and_one_outside_it_stops(data_dir: Path) -> None:
    rows = [fx.football_row(FOOTBALL_PAGE, "א א", 1, 3, sub, minute=5) for sub in range(30, 40)]
    add_players(data_dir, "football", "1976/77", rows)
    build_static(data_dir)
    hows = [e["how"] for e in read_static(data_dir, "football/events/1976-77.json")]
    assert hows == [
        None,
        None,
        "header",
        "own_goal",
        "free_kick",
        "penalty",
        None,
        None,
        None,
        None,
    ]
    add_players(data_dir, "football", "1976/77", [fx.football_row(FOOTBALL_PAGE, "א א", 1, 3, 40)])
    with pytest.raises(BuildError, match="3/40"):
        build.build(data_dir)


def test_awarded_games_have_no_periods(built: Built) -> None:
    data_dir = built.path
    awarded = {"basketball": 64608, "volleyball": 9000021}
    for sport, page in awarded.items():
        for path in (data_dir / "static" / sport / "periods").glob("*.json"):
            assert not rows_of(
                read_static(data_dir, f"{sport}/periods/{path.name}"), game_id(data_dir, page)
            )


def test_the_boxscore_build_is_byte_identical_twice(data_dir: Path) -> None:
    add_players(data_dir, "football", "1976/77", football_rows())
    build_static(data_dir)
    first = {p: p.read_bytes() for p in sorted((data_dir / "static").rglob("*.json"))}
    ids = (data_dir / "ids.json").read_bytes()
    build.build(data_dir)
    assert (data_dir / "ids.json").read_bytes() == ids
    assert {p: p.read_bytes() for p in sorted((data_dir / "static").rglob("*.json"))} == first


def test_validate_catches_an_event_on_a_missing_line(data_dir: Path) -> None:
    add_players(data_dir, "football", "1976/77", football_rows())
    build_static(data_dir)
    path = data_dir / "static" / "football" / "events" / "1976-77.json"
    text = path.read_text(encoding="utf-8").replace('"line": 1,', '"line": 99,', 1)
    path.write_text(text, encoding="utf-8", newline="\n")
    manifest = data_dir / "static" / "manifest.json"
    # the hash no longer matches either: both problems are listed
    with pytest.raises(CheckError, match="has no line 99"):
        validate.check(data_dir)
    assert manifest.exists()


def test_awarded_games_get_no_periods_even_when_the_wiki_has_period_columns(
    data_dir: Path,
) -> None:
    quarters = {
        f"{o}QuarterPoints{t}": v
        for o in ("First", "Second", "Third", "Fourth")
        for t, v in (("Maccabi", 20), ("Opponent", 10))
    }
    edit_game(
        data_dir, "basketball", 64608, **quarters, TotalPointsMaccabi=80, TotalPointsOpponent=40
    )
    build_static(data_dir)
    for path in (data_dir / "static" / "basketball" / "periods").glob("*.json"):
        assert not rows_of(
            read_static(data_dir, f"basketball/periods/{path.name}"), game_id(data_dir, 64608)
        )


def test_goal_warnings_count_an_own_goal_for_the_other_side(data_dir: Path) -> None:
    page = FOOTBALL_PAGE  # 4:2
    rows = [
        fx.football_row(page, "דני כהן", 1, 1, number=1),
        fx.football_row(page, "רון בר", 0, 1, number=7),
        fx.football_row(page, "דני כהן", 1, 3, 31, minute=10),
        fx.football_row(page, "רון בר", 0, 3, 33, minute=20),  # opponent's own goal: Maccabi's
    ]
    add_players(data_dir, "football", "1976/77", rows)
    report = build_static(data_dir)
    # 2 goals for Maccabi, 0 for the opponent: the warning says so against 4:2.
    assert any(
        f"football {page}: goals 2:0 do not add up to the score 4:2" in w for w in report.warnings
    )


def test_a_lost_match_with_a_golden_set_won_keeps_its_periods(data_dir: Path) -> None:
    edit_game(data_dir, "volleyball", VOLLEYBALL_PAGE, **fx.GOLDEN_SET_LOST)
    build_static(data_dir)
    found = rows_of(
        read_static(data_dir, "volleyball/periods/2022-23.json"), game_id(data_dir, VOLLEYBALL_PAGE)
    )
    assert [(p["kind"], p["maccabi"], p["opponent"]) for p in found][-1] == ("golden_set", 15, 8)
    assert len(found) == 5
