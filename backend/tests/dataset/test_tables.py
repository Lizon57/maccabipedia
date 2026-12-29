"""The table registry (``tables.py``) and what the API start refuses with it."""

import json
import shutil
from pathlib import Path

import pytest

from maccabipedia.dataset import validate
from maccabipedia.domain.enums import Sport
from maccabipedia.static_files import CheckError
from maccabipedia.tables import EVENTS, SEASON_CAPTAINS, TEAMS, check_files, read_table


@pytest.fixture
def data(sample: Path, tmp_path: Path) -> Path:
    """A private copy of the sample's ``static/``."""
    shutil.copytree(sample / "static", tmp_path / "static")
    return tmp_path


def rewrite_manifest(data: Path, remove: str = "", add: str = "") -> None:
    """Drop the files under ``remove`` (a file or a folder) or add an empty one, on disk and in
    ``manifest.json``, so that the hashes still agree."""
    static = data / "static"
    manifest = json.loads((static / "manifest.json").read_text(encoding="utf-8"))
    hashes = manifest["file_sha256"]
    for name in [name for name in hashes if remove and name.startswith(remove)]:
        (static / name).unlink()
        del hashes[name]
        del manifest["row_counts"][name]
    if add:
        (static / add).write_bytes(b"[]\n")
        manifest["row_counts"][add] = 0
        hashes[add] = "37517e5f3dc66819f61f5a7bb8ace1921282415f10551d2defa5c3eb0985b570"
    (static / "manifest.json").write_text(json.dumps(manifest), encoding="utf-8")


def problems(data: Path) -> list[str]:
    with pytest.raises(CheckError) as caught:
        check_files(data)
    return caught.value.problems


def test_the_built_files_are_the_tables_files(sample: Path) -> None:
    check_files(sample)


@pytest.mark.parametrize("name", ["seasons.json", "football/albums.json"])
def test_a_missing_single_file_stops_the_start(data: Path, name: str) -> None:
    rewrite_manifest(data, remove=name)
    assert problems(data) == [f"{name}: file is missing (run `mp-data build`)"]


def test_a_season_table_with_no_file_stops_the_start(data: Path) -> None:
    rewrite_manifest(data, remove="volleyball/periods/")
    assert problems(data) == ["volleyball/periods/: no season file (run `mp-data build`)"]


@pytest.mark.parametrize("name", ["football/season_staff.json", "players.json"])
def test_a_file_no_table_names_stops_the_start(data: Path, name: str) -> None:
    rewrite_manifest(data, add=name)
    assert problems(data) == [f"{name}: no table has this file"]


def test_the_check_command_refuses_what_the_start_refuses(data: Path) -> None:
    rewrite_manifest(data, remove="volleyball/periods/")
    validate.check(data)  # the rows' rules see nothing wrong
    with pytest.raises(CheckError, match="volleyball/periods/: no season file"):
        validate.run(data)


def test_a_sport_without_a_table_reads_no_rows(sample: Path) -> None:
    static = sample / "static"
    assert read_table(static, SEASON_CAPTAINS, Sport.FOOTBALL) == []
    assert read_table(static, EVENTS, Sport.BASKETBALL) == []
    assert read_table(static, TEAMS, Sport.BASKETBALL)
    assert read_table(static, EVENTS, Sport.FOOTBALL)
