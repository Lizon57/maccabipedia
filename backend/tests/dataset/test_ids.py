from pathlib import Path

from maccabipedia.dataset.ids import (
    IdRegistry,
    competition_key,
    game_key,
    season_key,
    team_key,
    venue_key,
)
from maccabipedia.domain.enums import Sport


def test_new_keys_get_ids_in_sorted_order_whatever_the_input_order() -> None:
    first = IdRegistry()
    first.assign(["b", "a", "c"])
    second = IdRegistry()
    second.assign(["c", "b", "a"])
    assert [first.id_of(k) for k in "abc"] == [1, 2, 3]
    assert first.dumps() == second.dumps()


def test_a_new_key_does_not_move_old_ids(tmp_path: Path) -> None:
    path = tmp_path / "ids.json"
    registry = IdRegistry()
    registry.assign(["m", "z"])
    path.write_text(registry.dumps(), encoding="utf-8", newline="\n")

    again = IdRegistry.load(path)
    again.assign(["a", "m", "z"])
    assert again.id_of("m") == 1
    assert again.id_of("z") == 2
    assert again.id_of("a") == 3


def test_stable_across_runs(tmp_path: Path) -> None:
    path = tmp_path / "ids.json"
    registry = IdRegistry()
    registry.assign(["x", "y"])
    path.write_text(registry.dumps(), encoding="utf-8", newline="\n")
    first = path.read_bytes()
    again = IdRegistry.load(path)
    again.assign(["x", "y"])
    path.write_text(again.dumps(), encoding="utf-8", newline="\n")
    assert path.read_bytes() == first
    assert first.endswith(b"\n")
    assert b"\r" not in first


def test_missing_file_is_an_empty_registry(tmp_path: Path) -> None:
    assert len(IdRegistry.load(tmp_path / "none.json")) == 0


def test_one_id_space_across_sports() -> None:
    registry = IdRegistry()
    keys = [
        game_key(8979),
        season_key("1976/77"),
        venue_key("אולם"),
        team_key(Sport.FOOTBALL, "מכבי"),
        team_key(Sport.BASKETBALL, "מכבי"),
        competition_key(Sport.FOOTBALL, "גביע"),
        competition_key(Sport.BASKETBALL, "גביע"),
    ]
    registry.assign(keys)
    ids = [registry.id_of(k) for k in keys]
    assert len(set(ids)) == len(keys)
    assert keys[3] == "team:football:מכבי"
    assert keys[0] == "game:wiki:8979"
