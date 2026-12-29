"""What a build prints about the site's addresses (T132): pages gone and new IDs."""

import json
import shutil
from pathlib import Path
from typing import Any

import pytest

from maccabipedia.dataset import build, pages
from tests.conftest import Built
from tests.dataset.helpers import edit_file, read, read_static


def rewrite(path: Path, rows: list[dict[str, Any]]) -> None:
    path.write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")


def two_copies(built: Built, tmp_path: Path) -> tuple[Path, Path]:
    for name in ("old", "new"):
        shutil.copytree(built.path / "static", tmp_path / name)
    return tmp_path / "old", tmp_path / "new"


def test_a_page_of_each_kind_that_is_gone_is_named_with_its_address(
    built: Built, tmp_path: Path
) -> None:
    old, new = two_copies(built, tmp_path)
    people = read(new / "people.json")
    player = next(p for p in people if not p["is_stub"])
    stub = next(p for p in people if p["is_stub"])
    rewrite(new / "people.json", [p for p in people if p not in (player, stub)])
    teams = read(new / "football" / "teams.json")
    club = teams[0]
    rewrite(
        new / "football" / "teams.json",
        [t for t in teams if t["group_id"] != club["group_id"]],
    )
    game_file = new / "basketball" / "games" / "1976-77.json"
    lost = read(game_file)
    rewrite(game_file, [])  # the season keeps its page only if a title mentions it
    rewrite(new / "basketball" / "achievements.json", [])
    # the raw fixture has no song: the earlier data gets one that the new data lacks
    rewrite(old / "volleyball" / "songs.json", [{"id": 900, "name": "song x"}])

    lines = pages.gone_lines(old, new)

    assert lines[0] == f"pages gone: {len(lines) - 1}"
    assert f"  /players/{player['id']}: player {player['name']}" in lines
    assert f"  /football/opponents/{club['group_id']}: club {club['group_name']}" in lines
    assert "  /basketball/seasons/1976-77: season 1976/77" in lines
    assert f"  /basketball/games/{lost[0]['id']}: game {lost[0]['wiki_page_name']}" in lines
    assert "  /songs/900: song song x" in lines
    assert not any(f"/players/{stub['id']}:" in line for line in lines)  # a stub has no page
    assert not any("/football/seasons/1976-77" in line for line in lines)  # its games stay


def test_a_season_with_only_titles_or_only_games_has_a_page(built: Built, tmp_path: Path) -> None:
    old, new = two_copies(built, tmp_path)
    seasons = read(old / "seasons.json")
    seasons += [{"id": 901, "label": "1901/02"}, {"id": 902, "label": "1902/03"}]
    rewrite(old / "seasons.json", seasons)
    titles = read(old / "football" / "achievements.json")
    rewrite(old / "football" / "achievements.json", [*titles, {"season_id": 901}])
    game = {"id": 903, "season_id": 902, "wiki_page_name": "game x"}
    rewrite(old / "football" / "games" / "1902-03.json", [game])

    lines = pages.gone_lines(old, new)

    assert "  /football/seasons/1901-02: season 1901/02" in lines
    assert "  /football/seasons/1902-03: season 1902/03" in lines


def test_new_data_that_cannot_be_read_is_one_line(built: Built, tmp_path: Path) -> None:
    old, new = two_copies(built, tmp_path)
    rewrite(new / "football" / "achievements.json", [{"season_id": 999999}])
    (line,) = pages.gone_lines(old, new)
    assert line.startswith("pages gone: the new data cannot be read")


def test_a_build_that_changes_nothing_prints_one_line_for_each_list(
    data_dir: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    first = build.run(data_dir)
    assert first.page_lines[0] == "pages gone: no earlier data to compare with"
    assert first.page_lines[1].startswith("new IDs: ")
    capsys.readouterr()

    again = build.run(data_dir)

    assert again.page_lines == ["pages gone: none", "new IDs: none"]
    assert "pages gone: none\nnew IDs: none\n" in capsys.readouterr().out


def test_a_game_that_left_the_wiki_and_one_that_came_are_listed(data_dir: Path) -> None:
    build.build(data_dir)
    games = read_static(data_dir, "football/games/1976-77.json")
    gone = games[0]

    def replace_page(rows: list[dict[str, Any]]) -> None:
        row = next(r for r in rows if r["_pageID"] == gone["wiki_page_id"])
        row["_pageID"] = 999999

    edit_file(data_dir, "games/f_games/1976-77.json", replace_page)

    report = build.build(data_dir)

    address = f"/football/games/{gone['id']}"
    assert f"  {address}: game {gone['wiki_page_name']}" in report.page_lines
    number = read(data_dir / "ids.json")["game:wiki:999999"]
    assert f"  game (1): {number} wiki:999999" in report.page_lines


def test_unreadable_earlier_data_is_one_line(built: Built, tmp_path: Path) -> None:
    old, new = two_copies(built, tmp_path)
    (old / "people.json").write_text("{", encoding="utf-8")
    (line,) = pages.gone_lines(old, new)
    assert line.startswith("pages gone: the earlier data cannot be read")


def test_a_long_list_of_new_ids_of_a_kind_is_cut() -> None:
    added = {f"stub:football:n{number}": number for number in range(25)}
    header, line = pages.new_id_lines(added)
    assert header == "new IDs: 25"
    assert line.startswith("  stub (25): 0 football:n0, ") and line.endswith(", and 5 more")
