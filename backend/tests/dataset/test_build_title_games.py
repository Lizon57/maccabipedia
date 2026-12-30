"""The title games (T35): the wiki's categories mark a game, and the gaps list says what is odd."""

import json
from pathlib import Path
from typing import Any

import pytest

from maccabipedia.dataset import build
from maccabipedia.dataset.report import BuildError
from tests.conftest import Built
from tests.dataset.helpers import add_raw_file, edit_file, games

MARKED = {"football": 8254, "basketball": 52229, "volleyball": 40218}
FOOTBALL_LEAGUE_1976 = "achievements/f_achievements/1976-77.json"


def drop_title_games(data_dir: Path, sport: str, rows: list[dict[str, Any]] | None) -> None:
    """Remove a sport's title games from the raw manifest (None), or leave it with these rows."""
    prefix = sport[0]
    path = f"lookups/{prefix}_title_games.json"
    if rows is not None:
        add_raw_file(data_dir, path, "title_games", sport, rows)
        return
    manifest_path = data_dir / "raw" / "cargo" / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest["files"] = [f for f in manifest["files"] if f["path"] != path]
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + "\n", "utf-8")


def test_only_the_marked_games_won_a_title(built: Built) -> None:
    for sport, page_id in MARKED.items():
        built_games = games(built.path, sport)
        assert [p for p, game in built_games.items() if game["won_title"]] == [page_id]
        assert len(built_games) > 1


def test_a_marked_page_that_is_not_ours_is_one_warning_a_sport(built: Built) -> None:
    outside = [w for w in built.report.warnings if "not among our games" in w]
    assert outside == [f"{sport}: 1 of 2 title games are not among our games" for sport in MARKED]


@pytest.mark.parametrize(
    ("rows", "message"),
    [
        (None, "the raw manifest has no file lookups/b_title_games.json"),
        ([], "basketball: title games are missing or empty"),
    ],
)
def test_a_missing_or_empty_title_games_file_stops_the_build(
    data_dir: Path, rows: list[dict[str, Any]] | None, message: str
) -> None:
    drop_title_games(data_dir, "basketball", rows)
    with pytest.raises(BuildError, match=message):
        build.build(data_dir)


def test_a_title_won_with_no_marked_game_is_a_gap(built: Built) -> None:
    assert "football 1976/77 'גביע המדינה': title won, no game is marked as the title game" in (
        built.report.warnings
    )
    assert not [w for w in built.report.warnings if "ליגה לאומית'" in w and "title won" in w]


def test_a_marked_game_with_no_title_is_a_gap(data_dir: Path) -> None:
    def stage_reached(rows: list[dict[str, Any]]) -> None:
        rows[0]["Achievement"] = "מקום 2"

    edit_file(data_dir, FOOTBALL_LEAGUE_1976, stage_reached)
    report = build.build(data_dir)
    assert (
        "football 8254: marked as a title game, but no title of 'ליגה לאומית' is won in 1976/77"
        in report.warnings
    )
