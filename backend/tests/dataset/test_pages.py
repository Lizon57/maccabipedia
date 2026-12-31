"""What a build prints about the site's addresses (T132): pages gone and new IDs."""

import json
import shutil
from pathlib import Path
from typing import Any

import pytest

from maccabipedia.api.store.store import Store
from maccabipedia.dataset import build, pages
from tests.conftest import Built
from tests.dataset.helpers import edit_file, read, read_static


def rewrite(path: Path, rows: list[dict[str, Any]]) -> None:
    path.write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")


def two_copies(source: Path, tmp_path: Path) -> tuple[Path, Path]:
    """``source`` is a data folder; its ``static/``, twice."""
    for name in ("old", "new"):
        shutil.copytree(source / "static", tmp_path / name)
    return tmp_path / "old", tmp_path / "new"


def test_a_page_of_each_kind_that_is_gone_is_named_with_its_address(
    sample: Path, sample_store: Store, tmp_path: Path
) -> None:
    old, new = two_copies(sample, tmp_path)
    listed = sample_store.pages()
    people = read(new / "people.json")
    player = next(p for p in people if p["id"] == listed.players[0])
    stub = next(p for p in people if p["is_stub"])
    player_name = player["name"]
    player["name"] = "לא ידוע"  # a placeholder has no page
    rewrite(new / "people.json", [p for p in people if p is not stub or p["id"] in listed.players])

    teams = {team["id"]: team for team in read(new / "football" / "teams.json")}
    club_id = listed.sports[0].opponents[0]
    club = next(team for team in teams.values() if team["group_id"] == club_id)
    for file in (new / "football" / "games").glob("*.json"):
        rewrite(file, [g for g in read(file) if teams[g["opponent_id"]]["group_id"] != club_id])

    song = read(new / "football" / "songs.json")
    rewrite(new / "football" / "songs.json", song[1:])

    game_file = new / "basketball" / "games" / "1976-77.json"
    lost = read(game_file)
    rewrite(game_file, [])
    rewrite(new / "basketball" / "achievements.json", [])

    lines = pages.gone_lines(old, new)

    assert lines[0] == f"pages gone: {len(lines) - 1}"
    assert f"  /players/{player['id']}: player {player_name}" in lines
    assert f"  /football/opponents/{club_id}: club {club['group_name']}" in lines
    assert "  /basketball/seasons/1976-77: season 1976/77" in lines
    assert f"  /basketball/games/{lost[0]['id']}: game {lost[0]['wiki_page_name']}" in lines
    assert f"  /songs/{song[0]['id']}: song {song[0]['name']}" in lines
    assert not any(f"/players/{stub['id']}:" in line for line in lines)  # a stub has no page


def test_a_season_with_only_titles_or_only_games_has_a_page(sample: Path, tmp_path: Path) -> None:
    old, new = two_copies(sample, tmp_path)
    seasons = read(old / "seasons.json")
    seasons += [
        {"id": 901, "label": "1901/02", "start_year": 1901},
        {"id": 902, "label": "1902/03", "start_year": 1902},
    ]
    rewrite(old / "seasons.json", seasons)
    titles = read(old / "football" / "achievements.json")
    competitions = read(old / "football" / "competitions.json")
    official = {c["id"] for c in competitions if c["is_official"]}
    title = next(row for row in titles if row["competition_id"] in official)
    rewrite(old / "football" / "achievements.json", [*titles, {**title, "season_id": 901}])
    game = {**read(old / "football" / "games" / "1976-77.json")[0], "id": 903, "season_id": 902}
    rewrite(old / "football" / "games" / "1902-03.json", [game])

    lines = pages.gone_lines(old, new)

    assert "  /football/seasons/1901-02: season 1901/02" in lines
    assert "  /football/seasons/1902-03: season 1902/03" in lines


def test_a_player_and_club_whose_only_official_game_stops_counting_are_gone(
    sample: Path, tmp_path: Path
) -> None:
    old, new = two_copies(sample, tmp_path)
    football = old / "football"
    competitions = read(football / "competitions.json")
    own = {**competitions[0], "id": 990, "name": "own", "is_official": True}
    teams = read(football / "teams.json")
    club = {**teams[0], "id": 991, "name": "Once", "group_id": 991, "group_name": "Once"}
    games = read(football / "games" / "1976-77.json")
    game = {**games[0], "id": 992, "competition_id": 990, "opponent_id": 991}
    people = read(old / "people.json")
    person = {**people[0], "id": 993, "name": "Only Once", "is_stub": False, "stub_sport": None}
    lineups = read(football / "lineups" / "1976-77.json")
    line = {**lineups[0], "game_id": 992, "side": "maccabi", "person_id": 993, "starter": True}
    for folder, is_official in ((old, True), (new, False)):
        rewrite(folder / "people.json", [*people, person])
        rows = [*competitions, {**own, "is_official": is_official}]
        rewrite(folder / "football" / "competitions.json", rows)
        rewrite(folder / "football" / "teams.json", [*teams, club])
        rewrite(folder / "football" / "games" / "1976-77.json", [*games, game])
        rewrite(folder / "football" / "lineups" / "1976-77.json", [*lineups, line])

    assert pages.gone_lines(old, new) == [
        "pages gone: 3",
        "  /players/993: player Only Once",
        "  /football/opponents/991: club Once",
        "  /football/competitions/8: competition own",
    ]


def test_a_manifest_of_another_shape_compares_nothing(sample: Path, tmp_path: Path) -> None:
    old, new = two_copies(sample, tmp_path)
    (old / "manifest.json").write_text("[]", encoding="utf-8")
    (line,) = pages.gone_lines(old, new)
    assert line.endswith("nothing was compared")


def test_a_lost_season_file_compares_nothing(sample: Path, tmp_path: Path) -> None:
    old, new = two_copies(sample, tmp_path)
    (old / "football" / "lineups" / "1976-77.json").unlink()
    (line,) = pages.gone_lines(old, new)
    assert line.startswith("pages gone: the earlier data cannot be read")
    assert line.endswith("nothing was compared")


def test_new_data_that_cannot_be_read_is_one_line(built: Built, tmp_path: Path) -> None:
    old, new = two_copies(built.path, tmp_path)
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
    old, new = two_copies(built.path, tmp_path)
    (old / "people.json").write_text("{", encoding="utf-8")
    (line,) = pages.gone_lines(old, new)
    assert line.startswith("pages gone: the earlier data cannot be read")


def test_a_long_list_of_new_ids_of_a_kind_is_cut() -> None:
    added = {f"stub:football:n{number}": number for number in range(25)}
    header, line = pages.new_id_lines(added)
    assert header == "new IDs: 25"
    assert line.startswith("  stub (25): 0 football:n0, ") and line.endswith(", and 5 more")
