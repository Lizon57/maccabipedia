import io
import sys
from pathlib import Path

import pytest

from maccabipedia.cargo.client import CargoError
from maccabipedia.cli import main
from maccabipedia.console import use_utf8_output
from maccabipedia.dataset.report import BuildError
from maccabipedia.paths import DATA_DIR_VARIABLE, repo_data_dir
from maccabipedia.static_files import CheckError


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
    def fail(*_: object, **__: object) -> None:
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


def test_export_and_dry_run_are_passed_on(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    calls: list[tuple[object, ...]] = []
    monkeypatch.setattr(
        "maccabipedia.cargo.snapshot.run",
        lambda data_dir, refresh, client=None, accept_fall=False: calls.append(
            ("export", data_dir, refresh, accept_fall)
        ),
    )
    monkeypatch.setattr(
        "maccabipedia.dataset.build.run",
        lambda data_dir, dry_run=False, accept_fall=False: calls.append(
            ("build", data_dir, dry_run, accept_fall)
        ),
    )
    out = str(tmp_path)
    assert main(["--data-dir", out, "export"]) == 0
    assert main(["--data-dir", out, "export", "--refresh"]) == 0
    assert main(["--data-dir", out, "export", "--accept-fall"]) == 0
    assert main(["--data-dir", out, "export", "--refresh", "--accept-fall"]) == 0
    assert main(["--data-dir", out, "build"]) == 0
    assert main(["--data-dir", out, "build", "--dry-run"]) == 0
    assert main(["--data-dir", out, "build", "--accept-fall"]) == 0
    assert calls == [
        ("export", tmp_path, False, False),
        ("export", tmp_path, True, False),
        ("export", tmp_path, False, True),
        ("export", tmp_path, True, True),
        ("build", tmp_path, False, False),
        ("build", tmp_path, True, False),
        ("build", tmp_path, False, True),
    ]


def test_dry_run_with_refusals_exits_1(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    def refuse(data_dir: Path, dry_run: bool = False, accept_fall: bool = False) -> None:
        raise BuildError(["bad hour in 7"])

    monkeypatch.setattr("maccabipedia.dataset.build.run", refuse)
    assert main(["--data-dir", str(tmp_path), "build", "--dry-run"]) == 1
    assert "bad hour in 7" in capsys.readouterr().err


@pytest.mark.parametrize(
    "argv",
    [
        ["build", "--dry-run"],
        ["--data-dir", "{repo}/static", "build", "--dry-run"],
        ["--data-dir", "{repo}/../data", "build", "--dry-run"],
        ["--data-dir", "{repo}/../backend/scratch", "build", "--dry-run"],  # any folder in it
        ["--data-dir", "{repo}/../docs", "build", "--dry-run"],
    ],
)
def test_dry_run_refuses_the_whole_repo(
    argv: list[str], monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.delenv(DATA_DIR_VARIABLE, raising=False)  # the no-argument cases use the default
    check_refused(argv, monkeypatch, capsys)


def test_export_and_dry_run_work_outside_the_repo(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    calls: list[str] = []
    monkeypatch.setattr("maccabipedia.cargo.snapshot.run", lambda *_, **__: calls.append("export"))
    monkeypatch.setattr("maccabipedia.dataset.build.run", lambda *_, **__: calls.append("build"))
    out = str(tmp_path)
    assert main(["--data-dir", out, "export"]) == 0
    assert main(["--data-dir", out, "build", "--dry-run"]) == 0
    assert calls == ["export", "build"]


def check_refused(
    argv: list[str], monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    def must_not_run(*_: object, **__: object) -> None:
        raise AssertionError("ran inside the repo")

    monkeypatch.setattr("maccabipedia.cargo.snapshot.run", must_not_run)
    monkeypatch.setattr("maccabipedia.dataset.build.run", must_not_run)
    repo = str(repo_data_dir())
    assert main([part.replace("{repo}", repo) for part in argv]) == 1
    err = capsys.readouterr().err
    assert "never runs inside the repo" in err
    assert "Traceback" not in err


def test_export_and_plain_build_run_on_the_repo_data(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv(DATA_DIR_VARIABLE, raising=False)  # no --data-dir: the repo's data/
    calls: list[tuple[str, Path]] = []
    monkeypatch.setattr(
        "maccabipedia.cargo.snapshot.run", lambda folder, *_, **__: calls.append(("export", folder))
    )
    monkeypatch.setattr(
        "maccabipedia.dataset.build.run", lambda folder, *_, **__: calls.append(("build", folder))
    )
    assert main(["export"]) == 0
    assert main(["build"]) == 0
    assert calls == [("export", repo_data_dir()), ("build", repo_data_dir())]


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


def test_hebrew_prints_through_a_cp1252_stream(monkeypatch: pytest.MonkeyPatch) -> None:
    raw = io.BytesIO()
    stream = io.TextIOWrapper(raw, encoding="cp1252", errors="strict")
    monkeypatch.setattr(sys, "stdout", stream)
    monkeypatch.setattr(sys, "stderr", stream)
    use_utf8_output()
    print("warning: football 1993/94 'גביע לייבו'")
    stream.flush()
    assert "גביע לייבו" in raw.getvalue().decode("utf-8")


def test_a_stream_that_cannot_be_reconfigured_is_left_alone(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    class Plain:
        def write(self, text: str) -> int:
            return len(text)

    monkeypatch.setattr(sys, "stdout", Plain())
    monkeypatch.setattr(sys, "stderr", Plain())
    use_utf8_output()


def test_export_only_season_tables_runs_just_that_file(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    calls: list[tuple[object, ...]] = []
    monkeypatch.setattr(
        "maccabipedia.cargo.snapshot.run_only",
        lambda data_dir, only, client=None, accept_fall=False: calls.append(
            ("only", data_dir, only, accept_fall)
        ),
    )
    monkeypatch.setattr("maccabipedia.cargo.snapshot.run", lambda *_, **__: calls.append(("full",)))
    out = str(tmp_path)
    assert main(["--data-dir", out, "export", "--only", "season-tables"]) == 0
    assert main(["--data-dir", out, "export", "--only", "season-tables", "--accept-fall"]) == 0
    assert main(["--data-dir", out, "export", "--only", "items"]) == 0
    assert main(["--data-dir", out, "export", "--only", "albums"]) == 0
    assert calls == [
        ("only", tmp_path, "season-tables", False),
        ("only", tmp_path, "season-tables", True),
        ("only", tmp_path, "items", False),
        ("only", tmp_path, "albums", False),
    ]
    assert main(["--data-dir", out, "export", "--only", "season-tables", "--refresh"]) == 1
    assert "do not go together" in capsys.readouterr().err
    assert len(calls) == 4
