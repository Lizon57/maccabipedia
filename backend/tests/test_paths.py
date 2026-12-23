"""``MP_DATA_DIR`` and the import weight of the API command (T36)."""

import json
import subprocess
import sys
from pathlib import Path

import pytest

from maccabipedia.cli import make_parser, refuse_inside_repo
from maccabipedia.paths import DATA_DIR_VARIABLE, default_data_dir, repo_data_dir

PROBE = Path(__file__).parent / "import_probe.py"


def test_the_checkout_is_the_default(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv(DATA_DIR_VARIABLE, raising=False)
    assert default_data_dir() == repo_data_dir()


@pytest.mark.parametrize("value", ["", "   "])
def test_an_empty_variable_counts_as_unset(monkeypatch: pytest.MonkeyPatch, value: str) -> None:
    monkeypatch.setenv(DATA_DIR_VARIABLE, value)
    assert default_data_dir() == repo_data_dir()


def test_the_variable_wins_over_the_checkout(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.setenv(DATA_DIR_VARIABLE, str(tmp_path))
    assert default_data_dir() == tmp_path
    assert repo_data_dir() != tmp_path


def test_the_inside_the_repo_refusal_ignores_the_variable(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.setenv(DATA_DIR_VARIABLE, str(tmp_path))
    with pytest.raises(ValueError, match="never runs inside the repo"):
        refuse_inside_repo(repo_data_dir(), "build --dry-run")
    refuse_inside_repo(tmp_path, "build --dry-run")  # outside: fine


def test_both_commands_name_the_variable_in_their_help() -> None:
    assert DATA_DIR_VARIABLE in make_parser().format_help()


def test_the_api_command_loads_neither_the_exporter_nor_the_build() -> None:
    done = subprocess.run(
        [sys.executable, "-I", str(PROBE)], capture_output=True, text=True, check=True
    )
    loaded: list[str] = json.loads(done.stdout)
    assert loaded == []
