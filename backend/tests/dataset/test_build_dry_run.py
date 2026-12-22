"""The dry-run build (T12): drops what it refuses and goes on, lists every refusal."""

import hashlib
import json
from pathlib import Path
from typing import Any

import pytest

from maccabipedia.dataset import build
from tests.dataset.fixtures import boxscores as fx
from tests.dataset.helpers import add_players, copy_fixture, edit_game
from tests.dataset.test_build import edit_file, entry_row

FOOTBALL_PAGE = 8254  # 1976/77
OTHER_FOOTBALL_PAGE = 8255
FOOTBALL_SEASON = "1976/77"


@pytest.fixture
def data_dir(tmp_path: Path) -> Path:
    return copy_fixture(tmp_path)


def static_bytes(data_dir: Path) -> dict[str, bytes]:
    static = data_dir / "static"
    return {p.relative_to(static).as_posix(): p.read_bytes() for p in static.rglob("*.json")}


def built_pages(data_dir: Path, sport: str = "football") -> set[int]:
    return {
        game["wiki_page_id"]
        for path in (data_dir / "static" / sport / "games").glob("*.json")
        for game in json.loads(path.read_text(encoding="utf-8"))
    }


def lines(data_dir: Path) -> list[list[str]]:
    text = (data_dir / "refusals.txt").read_text(encoding="utf-8").splitlines()
    return [line.split("\t") for line in text[1:]]


def test_a_clean_dry_run_equals_the_normal_build(data_dir: Path) -> None:
    build.build(data_dir)
    normal = static_bytes(data_dir)
    ids = (data_dir / "ids.json").read_bytes()
    build.run(data_dir, dry_run=True)  # nothing refused: no error
    assert static_bytes(data_dir) == normal
    assert (data_dir / "ids.json").read_bytes() == ids
    assert all(row[0] == "warning" for row in lines(data_dir))  # only the goal-count warnings


def test_a_refused_game_is_dropped_with_its_players_and_the_run_goes_on(data_dir: Path) -> None:
    add_players(
        data_dir,
        "football",
        FOOTBALL_SEASON,
        [
            fx.football_row(FOOTBALL_PAGE, "דני כהן", 1, 1),
            fx.football_row(OTHER_FOOTBALL_PAGE, "אבי", 1, 1),
        ],
    )
    edit_game(data_dir, "football", FOOTBALL_PAGE, HomeAway="nowhere")
    with pytest.raises(build.BuildError, match=r"1 item\(s\), listed in .*refusals\.txt"):
        build.run(data_dir, dry_run=True)
    found = lines(data_dir)
    refusals = [row for row in found if row[0] == "refusal"]
    assert len(refusals) == 1  # the game only: no second wave about its player rows
    _, stage, table, page_id, page_name, value = refusals[0]
    assert (stage, table, page_id) == ("games", "Football_Games", str(FOOTBALL_PAGE))
    assert page_name and "HomeAway" in value
    assert (data_dir / "static" / "manifest.json").exists()  # written, and the check ran on it
    assert built_pages(data_dir) >= {OTHER_FOOTBALL_PAGE}
    assert FOOTBALL_PAGE not in built_pages(data_dir)
    lineups = [
        row
        for path in (data_dir / "static/football/lineups").glob("*.json")
        for row in json.loads(path.read_text(encoding="utf-8"))
    ]
    assert len(lineups) == 1  # the other game's player; the refused game's went with it


def test_the_normal_build_still_refuses_and_writes_nothing(data_dir: Path) -> None:
    edit_game(data_dir, "football", FOOTBALL_PAGE, HomeAway="nowhere")
    with pytest.raises(build.BuildError, match="HomeAway"):
        build.build(data_dir)
    assert not (data_dir / "static").exists()
    assert not (data_dir / "refusals.txt").exists()


def test_a_refused_row_of_every_kind_is_listed_once(data_dir: Path) -> None:
    add_players(
        data_dir,
        "football",
        FOOTBALL_SEASON,
        [fx.football_row(OTHER_FOOTBALL_PAGE, "דני כהן", 1, 14, 141, minute=5)],  # unknown event
    )
    with pytest.raises(build.BuildError):
        build.run(data_dir, dry_run=True)
    found = [row for row in lines(data_dir) if row[0] == "refusal"]
    assert [(r[1], r[2], r[3]) for r in found] == [
        ("boxscores", "Games_Events", str(OTHER_FOOTBALL_PAGE))
    ]
    assert "14/141" in found[0][5]
    assert OTHER_FOOTBALL_PAGE in built_pages(data_dir)  # the game stays, without its players


def test_a_row_the_read_stage_refuses_takes_its_players_with_it(data_dir: Path) -> None:
    add_players(
        data_dir, "football", FOOTBALL_SEASON, [fx.football_row(FOOTBALL_PAGE, "דני", 1, 1)]
    )
    edit_game(data_dir, "football", FOOTBALL_PAGE, Opponent="x&amp;amp;amp;amp;quot;y")
    with pytest.raises(build.BuildError):
        build.run(data_dir, dry_run=True)
    found = [row for row in lines(data_dir) if row[0] == "refusal"]
    assert [(r[1], r[2], r[3]) for r in found] == [("read", "Football_Games", str(FOOTBALL_PAGE))]
    assert FOOTBALL_PAGE not in built_pages(data_dir)


def static_rows(data_dir: Path, relative: str) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = json.loads((data_dir / "static" / relative).read_text("utf-8"))
    return rows


def refusal_rows(data_dir: Path, kind: str = "refusal") -> list[list[str]]:
    return [row for row in lines(data_dir) if row[0] == kind]


def edit_lookup(data_dir: Path, table: str, name: str, **changes: Any) -> None:
    """Change one lookup row (found by its OriginalName) and keep the manifest's hash right."""
    cargo = data_dir / "raw" / "cargo"
    manifest = json.loads((cargo / "manifest.json").read_text(encoding="utf-8"))
    entry = next(e for e in manifest["files"] if e["table"] == table)
    path = cargo / entry["path"]
    rows = json.loads(path.read_text(encoding="utf-8"))
    next(r for r in rows if r["OriginalName"] == name).update(changes)
    text = json.dumps(rows, ensure_ascii=False, indent=1) + "\n"
    path.write_text(text, encoding="utf-8", newline="\n")
    entry["sha256"] = hashlib.sha256(text.encode("utf-8")).hexdigest()
    (cargo / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n"
    )


def test_a_date_more_than_a_year_outside_the_season_is_refused(data_dir: Path) -> None:
    edit_game(data_dir, "football", FOOTBALL_PAGE, Date="1974-05-01")  # 1976/77: from 1975
    with pytest.raises(build.BuildError):
        build.run(data_dir, dry_run=True)
    found = refusal_rows(data_dir)
    assert [(r[1], r[2], r[3]) for r in found] == [("games", "Football_Games", str(FOOTBALL_PAGE))]
    assert "1974-05-01" in found[0][5]
    assert FOOTBALL_PAGE not in built_pages(data_dir)
    with pytest.raises(build.BuildError, match="1974-05-01"):  # the normal build refuses it too
        build.build(data_dir)


def test_a_date_a_year_outside_the_label_is_kept_with_a_warning(data_dir: Path) -> None:
    edit_game(data_dir, "football", FOOTBALL_PAGE, Date="1975-12-31")
    build.run(data_dir, dry_run=True)  # nothing refused
    assert FOOTBALL_PAGE in built_pages(data_dir)
    warned = [r for r in refusal_rows(data_dir, "warning") if "Date" in r[5]]
    assert [r[1] for r in warned] == ["games"]
    assert any("1975-12-31" in r[5] for r in warned)


def test_a_game_refused_for_its_competition_leaves_no_team_and_no_second_wave(
    data_dir: Path,
) -> None:
    add_players(
        data_dir, "football", FOOTBALL_SEASON, [fx.football_row(FOOTBALL_PAGE, "דני", 1, 1)]
    )
    edit_game(
        data_dir,
        "football",
        FOOTBALL_PAGE,
        Competition="תחרות שאין לה שורה",
        Opponent="קבוצה שרק היא משחקת",
    )
    with pytest.raises(build.BuildError):
        build.run(data_dir, dry_run=True)
    found = refusal_rows(data_dir)
    assert [(r[1], r[3]) for r in found] == [("drafts", str(FOOTBALL_PAGE))]  # no player-row wave
    names = {row["name"] for row in static_rows(data_dir, "football/teams.json")}
    assert "קבוצה שרק היא משחקת" not in names  # the refused game's opponent has no draft


def test_titles_of_a_season_whose_games_were_all_refused_are_left_out_with_a_line(
    data_dir: Path,
) -> None:
    for page in (8935, 8953, 8958, 8963):  # every game of 1993/94
        edit_game(data_dir, "football", page, HomeAway="nowhere")
    with pytest.raises(build.BuildError):
        build.run(data_dir, dry_run=True)
    labels = {row["label"] for row in static_rows(data_dir, "seasons.json")}
    assert "1993/94" not in labels
    titles = [r for r in refusal_rows(data_dir) if "title entry is left out" in r[5]]
    assert len(titles) == 4  # one line per dropped title entry
    assert len(refusal_rows(data_dir)) == 4 + 4  # the four games and those four lines


def test_a_lookup_row_with_a_bad_flag_takes_its_competition_and_games_with_it(
    data_dir: Path,
) -> None:
    edit_lookup(data_dir, "Competitions", "גביע הטוטו", Official=None)  # game 8958 and a title
    with pytest.raises(build.BuildError):
        build.run(data_dir, dry_run=True)
    found = refusal_rows(data_dir)
    assert sum("Official" in r[5] for r in found) == 1  # the row, listed once
    assert len(found) == 2  # that and the summary line: nothing else about the competition
    assert any("competition" in r[5] and "2 game(s) and 1 title" in r[5] for r in found)
    competitions = {row["name"] for row in static_rows(data_dir, "football/competitions.json")}
    assert "גביע הטוטו" not in competitions
    assert 8958 not in built_pages(data_dir)
    assert {8935, 8953, 8963} <= built_pages(data_dir)


def test_two_bad_lookup_rows_both_show_even_when_one_has_no_games(data_dir: Path) -> None:
    edit_lookup(data_dir, "Competitions", "גביע הטוטו", Official=None)  # games and a title
    edit_lookup(data_dir, "Competitions", "גביע לייבו", Trophy=7)  # no game, one title entry
    with pytest.raises(build.BuildError):
        build.run(data_dir, dry_run=True)
    summaries = [r[5] for r in refusal_rows(data_dir) if "its lookup row is refused" in r[5]]
    assert len(summaries) == 2
    assert any("גביע הטוטו" in text and "2 game(s) and 1 title" in text for text in summaries)
    assert any("גביע לייבו" in text and "0 game(s) and 1 title" in text for text in summaries)


def test_the_strict_build_lists_what_the_dry_run_refuses_and_writes_nothing(
    data_dir: Path,
) -> None:
    # One bad input per stage after the read stage (strict stops after that one, see below):
    edit_game(data_dir, "football", 8255, HomeAway="nowhere")  # games
    edit_file(  # achievements
        data_dir,
        "achievements/f_achievements/1993-94.json",
        lambda rows: rows.append(entry_row("1993/94", "", "גמר")),
    )
    edit_game(data_dir, "football", 8256, Competition="תחרות שאין לה שורה")  # drafts
    add_players(  # boxscores
        data_dir, "football", FOOTBALL_SEASON, [fx.football_row(8261, "דני", 1, 14, 141, minute=5)]
    )
    with pytest.raises(build.BuildError) as strict:
        build.build(data_dir)
    assert not (data_dir / "static").exists()  # the strict build writes nothing
    assert not (data_dir / "ids.json.new").exists()
    report = build.build(data_dir, dry_run=True)
    refused = [r for r in report.refusals if r.kind == "refusal"]
    assert strict.value.problems == [r.value for r in refused]
    assert [r.stage for r in refused] == ["games", "achievements", "drafts", "boxscores"]


def test_the_strict_build_stops_after_a_read_problem_with_only_that_problem(
    data_dir: Path,
) -> None:
    # A lookup row whose text cannot be decoded: 1 problem (not the 14 a run-on would list).
    edit_lookup(data_dir, "Competitions", "ליגה לאומית", CurrentName="x&amp;amp;amp;amp;quot;y")
    with pytest.raises(build.BuildError) as strict:
        build.build(data_dir)
    assert len(strict.value.problems) == 1
    assert strict.value.problems[0].startswith("Competitions 46642: ")
    assert not (data_dir / "static").exists()
    refused = [r for r in build.build(data_dir, dry_run=True).refusals if r.kind == "refusal"]
    assert len(refused) > 1  # the dry run goes on and lists what follows


def test_the_strict_build_lists_only_the_read_problems_of_a_damaged_file(data_dir: Path) -> None:
    # Hash and row count differ from the manifest, 1 of 9 rows left: 2 problems. Without the stop
    # the players of the lost games would add 2 more ("a page that is not a football game").
    add_players(
        data_dir,
        "football",
        FOOTBALL_SEASON,
        [fx.football_row(OTHER_FOOTBALL_PAGE, "דני", 1, 1), fx.football_row(8256, "אבי", 1, 1)],
    )
    path = "games/f_games/1976-77.json"
    file = data_dir / "raw" / "cargo" / path
    file.write_text(json.dumps(json.loads(file.read_text("utf-8"))[:1]), encoding="utf-8")
    with pytest.raises(build.BuildError) as strict:
        build.build(data_dir)
    assert strict.value.problems == [
        f"{path}: sha256 differs from the raw manifest",
        f"{path}: 1 rows, manifest says 9",
    ]
