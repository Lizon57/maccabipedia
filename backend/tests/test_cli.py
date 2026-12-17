from pathlib import Path

import pytest

from maccabipedia.cargo.client import CargoError
from maccabipedia.cli import default_data_dir, main
from maccabipedia.dataset.build import BuildError
from maccabipedia.dataset.validate import CheckError


def test_default_data_dir_is_next_to_backend() -> None:
    assert (default_data_dir().parent / "backend" / "pyproject.toml").exists()
    assert default_data_dir().name == "data"


@pytest.mark.parametrize(
    ("command", "target", "error"),
    [
        ("export", "maccabipedia.cargo.snapshot.run", CargoError("cargo said no")),
        (
            "build",
            "maccabipedia.dataset.build.run",
            BuildError(["bad hour in 7", "unknown HomeAway in 9"]),
        ),
        ("check", "maccabipedia.dataset.validate.run", CheckError(["bad row 7", "dangling id 3"])),
    ],
)
def test_errors_print_message_and_exit_1(
    command: str,
    target: str,
    error: Exception,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    def fail(*_: object) -> None:
        raise error

    monkeypatch.setattr(target, fail)
    assert main(["--data-dir", "unused", command]) == 1
    captured = capsys.readouterr()
    assert str(error) in captured.err
    assert "Traceback" not in captured.err
    problems = getattr(error, "problems", None)
    if problems is not None:
        assert f"{len(problems)} problem(s)" in captured.err
        for problem in problems:
            assert problem in captured.err


def test_success_returns_0(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("maccabipedia.dataset.validate.run", lambda _: None)
    assert main(["check"]) == 0


@pytest.mark.parametrize("command", ["build", "check"])
def test_empty_data_dir_is_a_one_line_error(
    command: str, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert main(["--data-dir", str(tmp_path), command]) == 1
    err = capsys.readouterr().err
    assert err.strip()
    assert "Traceback" not in err


def test_corrupt_raw_manifest_is_a_one_line_error(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    raw = tmp_path / "raw" / "cargo"
    raw.mkdir(parents=True)
    (raw / "manifest.json").write_text("{not json", encoding="utf-8")
    assert main(["--data-dir", str(tmp_path), "build"]) == 1
    err = capsys.readouterr().err
    assert err.strip()
    assert "Traceback" not in err


def test_corrupt_static_file_is_a_one_line_error(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    static = tmp_path / "static"
    static.mkdir()
    for name in ("manifest.json", "seasons.json", "venues.json"):
        (static / name).write_text("{not json", encoding="utf-8")
    assert main(["--data-dir", str(tmp_path), "check"]) == 1
    err = capsys.readouterr().err
    assert err.strip()
    assert "Traceback" not in err
