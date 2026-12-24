"""The safe swap (T36, D109): a build that fails changes nothing, a crash is repaired by the next
build, and a fall in the season pages' captains or staff stops the build.

``Crash`` is a ``BaseException``, so no ``except Exception`` in the code under test can tidy up
after it: the folders are left as a killed process would leave them.
"""

import json
import os
import shutil
import stat
import sys
from pathlib import Path
from typing import Any

import pytest

from maccabipedia.api.store.static import StaticStore
from maccabipedia.dataset import build, output, validate
from maccabipedia.dataset.validate import CheckError
from tests.dataset.helpers import FIXTURE_DATA, replace_rows

GAMES = "games/f_games/2021-22.json"


class Crash(BaseException):
    """The process is killed here."""


def tree(data_dir: Path) -> dict[str, bytes]:
    """Every file of ``static/`` and the registry, by relative path."""
    files = {
        path.relative_to(data_dir).as_posix(): path.read_bytes()
        for path in (data_dir / "static").rglob("*")
        if path.is_file()
    }
    files["ids.json"] = (data_dir / "ids.json").read_bytes()
    return files


def folders(data_dir: Path) -> set[str]:
    """Every name in the data folder (a build leaves only `raw`, `static` and `ids.json`)."""
    return {path.name for path in data_dir.iterdir()}


def data_with_2021_games(tmp_path: Path, name: str, *, games: bool) -> Path:
    """The fixture; without ``games`` football 2021/22 has none (so it has fewer IDs)."""
    data_dir = tmp_path / name
    shutil.copytree(FIXTURE_DATA, data_dir)
    if not games:
        replace_rows(data_dir, GAMES, [])
    return data_dir


Staged = tuple[Path, dict[str, bytes], dict[str, bytes]]


@pytest.fixture(scope="module")
def staged_master(tmp_path_factory: pytest.TempPathFactory) -> Staged:
    """The two builds, done once for the module and never written to (read only).

    A data folder built from the smaller raw data, its raw then switched to the larger; what it
    holds (``before``); and what the same two builds in a row give when none is interrupted
    (``reference``). Built in setup, before any test patches ``os.fsync``, ``Path.rename`` or more.
    """
    root = tmp_path_factory.mktemp("staged")
    larger = data_with_2021_games(root, "larger", games=True)
    data_dir = data_with_2021_games(root, "data", games=False)
    build.build(data_dir)
    reference_dir = root / "reference"
    shutil.copytree(data_dir, reference_dir)
    before = tree(data_dir)
    for folder in (data_dir, reference_dir):
        shutil.rmtree(folder / "raw")
        shutil.copytree(larger / "raw", folder / "raw")
    build.build(reference_dir)  # the same two builds in a row, none interrupted
    reference = tree(reference_dir)
    assert before != reference
    assert before["ids.json"] != reference["ids.json"]
    return data_dir, before, reference


@pytest.fixture
def staged(staged_master: Staged, tmp_path: Path) -> Staged:
    """The master's data folder copied for this test (it may change it), with ``before`` and
    ``reference``: the next build must end exactly at ``reference``."""
    master, before, reference = staged_master
    data_dir = tmp_path / "data"
    shutil.copytree(master, data_dir)
    return data_dir, before, reference


def rebuild_reaches_the_reference(data_dir: Path, reference: dict[str, bytes]) -> build.BuildReport:
    report = build.build(data_dir)
    assert tree(data_dir) == reference
    assert folders(data_dir) == {"raw", "static", "ids.json"}
    return report


def test_a_build_that_is_refused_before_the_swap_changes_nothing(
    staged: Staged, monkeypatch: pytest.MonkeyPatch
) -> None:
    data_dir, before, reference = staged

    def refuse(*_: object, **__: object) -> dict[str, int]:
        raise CheckError(["a problem the check found"])

    monkeypatch.setattr(validate, "check", refuse)
    with pytest.raises(CheckError):
        build.build(data_dir)
    assert tree(data_dir) == before
    assert folders(data_dir) == {"raw", "static", "ids.json"}  # static.new is gone
    monkeypatch.undo()
    rebuild_reaches_the_reference(data_dir, reference)


def test_a_raw_file_changed_after_the_export_changes_nothing(staged: Staged) -> None:
    data_dir, before, _ = staged
    path = data_dir / "raw" / "cargo" / "games" / "f_games" / "1976-77.json"
    path.write_bytes(path.read_bytes() + b" ")
    with pytest.raises(build.BuildError):
        build.build(data_dir)
    assert tree(data_dir) == before
    assert folders(data_dir) == {"raw", "static", "ids.json"}


def test_a_crash_while_writing_leaves_the_old_data_and_the_next_build_cleans_up(
    staged: Staged, monkeypatch: pytest.MonkeyPatch
) -> None:
    data_dir, before, reference = staged
    real = output.write_json
    written: list[Path] = []

    def crash_after_three(path: Path, value: object) -> None:
        if len(written) == 3:
            raise Crash
        written.append(path)
        real(path, value)

    monkeypatch.setattr(output, "write_json", crash_after_three)
    with pytest.raises(Crash):
        build.build(data_dir)
    assert tree(data_dir) == before
    assert "static.new" in folders(data_dir)
    monkeypatch.undo()
    rebuild_reaches_the_reference(data_dir, reference)


def test_a_crash_while_checking_leaves_the_old_data(
    staged: Staged, monkeypatch: pytest.MonkeyPatch
) -> None:
    data_dir, before, reference = staged

    def crash(*_: object, **__: object) -> dict[str, int]:
        raise Crash

    monkeypatch.setattr(validate, "check", crash)
    with pytest.raises(Crash):
        build.build(data_dir)
    assert tree(data_dir) == before
    assert "static.new" in folders(data_dir)
    monkeypatch.undo()
    rebuild_reaches_the_reference(data_dir, reference)


def test_a_crash_between_the_renames_leaves_no_static_and_the_next_build_puts_it_back(
    staged: Staged, monkeypatch: pytest.MonkeyPatch
) -> None:
    data_dir, _, reference = staged
    real, calls = output._rename, []

    def crash_on_the_second(source: Path, target: Path) -> None:
        calls.append(source.name)
        if len(calls) == 2:
            raise Crash
        real(source, target)

    monkeypatch.setattr(output, "_rename", crash_on_the_second)
    with pytest.raises(Crash):
        build.build(data_dir)
    assert calls == ["static", "static.new"]
    assert folders(data_dir) == {"raw", "static.old", "static.new", "ids.json", "ids.json.new"}
    with pytest.raises(CheckError, match=r"missing \(run `mp-data build`\)"):
        StaticStore.load(data_dir)  # the API refuses to start and says what to run
    monkeypatch.undo()
    report = rebuild_reaches_the_reference(data_dir, reference)
    assert any("put back" in warning for warning in report.warnings)


@pytest.mark.parametrize("step", ["publish_registry", "_replace"])
def test_a_crash_before_the_registry_is_replaced_gives_the_same_ids_next_time(
    staged: Staged, monkeypatch: pytest.MonkeyPatch, step: str
) -> None:
    data_dir, before, reference = staged

    def crash(*_: object, **__: object) -> None:
        raise Crash

    monkeypatch.setattr(output, step, crash)
    with pytest.raises(Crash):
        build.build(data_dir)
    after = tree(data_dir)
    assert after["ids.json"] == before["ids.json"]  # the old registry
    assert {k: v for k, v in after.items() if k != "ids.json"} != {
        k: v for k, v in before.items() if k != "ids.json"
    }  # with the new data
    assert folders(data_dir) == {"raw", "static", "static.old", "ids.json", "ids.json.new"}
    monkeypatch.undo()
    rebuild_reaches_the_reference(data_dir, reference)


def test_a_failure_while_writing_the_registry_changes_nothing(
    staged: Staged, monkeypatch: pytest.MonkeyPatch
) -> None:
    data_dir, before, reference = staged

    def disk_full(_: int) -> None:
        raise OSError("no space left on the device")

    monkeypatch.setattr(os, "fsync", disk_full)
    with pytest.raises(OSError, match="no space"):
        build.build(data_dir)
    assert tree(data_dir) == before  # the live ids.json was never opened
    assert folders(data_dir) == {"raw", "static", "ids.json"}
    monkeypatch.undo()
    rebuild_reaches_the_reference(data_dir, reference)


def test_a_crash_while_writing_the_registry_leaves_the_old_data(
    staged: Staged, monkeypatch: pytest.MonkeyPatch
) -> None:
    data_dir, before, reference = staged

    def crash(_: int) -> None:
        raise Crash

    monkeypatch.setattr(os, "fsync", crash)
    with pytest.raises(Crash):
        build.build(data_dir)
    assert tree(data_dir) == before
    assert {"static.new", "ids.json.new"} <= folders(data_dir)
    monkeypatch.undo()
    rebuild_reaches_the_reference(data_dir, reference)


def test_a_registry_replace_that_fails_undoes_the_swap(
    staged: Staged, monkeypatch: pytest.MonkeyPatch
) -> None:
    data_dir, before, reference = staged
    monkeypatch.setattr(output, "RETRY_SECONDS", 0.0)

    def refuse(_source: Path, _target: Path) -> None:
        raise PermissionError("held")

    monkeypatch.setattr(output, "_replace", refuse)
    with pytest.raises(
        output.OutputError, match=r"cannot replace .*ids\.json.*nothing was changed"
    ):
        build.build(data_dir)
    assert tree(data_dir) == before
    assert folders(data_dir) == {"raw", "static", "ids.json"}
    monkeypatch.undo()
    rebuild_reaches_the_reference(data_dir, reference)


def test_a_replace_and_an_undo_that_both_fail_say_so(
    staged: Staged, monkeypatch: pytest.MonkeyPatch
) -> None:
    data_dir, _, _ = staged
    monkeypatch.setattr(output, "RETRY_SECONDS", 0.0)

    def refuse(*_: object) -> None:
        raise PermissionError("held")

    monkeypatch.setattr(output, "_replace", refuse)
    monkeypatch.setattr(
        output, "_undo_swap", lambda _: (_ for _ in ()).throw(output.OutputError("held too"))
    )
    with pytest.raises(output.OutputError) as caught:
        build.build(data_dir)
    message = str(caught.value)
    assert "ids.json" in message
    assert "swap could not be undone (held too)" in message
    assert "may be missing or not match" in message
    assert "build again" in message


@pytest.mark.skipif(sys.platform != "win32", reason="a read-only file blocks a replace on Windows")
def test_a_read_only_registry_changes_nothing(
    staged: Staged, monkeypatch: pytest.MonkeyPatch
) -> None:
    data_dir, before, reference = staged
    monkeypatch.setattr(output, "RETRY_SECONDS", 0.0)
    registry = data_dir / "ids.json"
    registry.chmod(stat.S_IREAD)
    try:
        with pytest.raises(output.OutputError, match=r"ids\.json"):
            build.build(data_dir)
        assert tree(data_dir) == before
        assert folders(data_dir) == {"raw", "static", "ids.json"}
    finally:
        registry.chmod(stat.S_IWRITE | stat.S_IREAD)
    monkeypatch.undo()
    rebuild_reaches_the_reference(data_dir, reference)


def test_a_folder_that_cannot_be_moved_is_named_in_the_error(
    staged: Staged, monkeypatch: pytest.MonkeyPatch
) -> None:
    data_dir, before, _ = staged
    monkeypatch.setattr(output, "RETRY_SECONDS", 0.0)
    real = Path.rename

    def held_old(self: Path, target: Any) -> Path:
        if Path(target).name == "static.old":  # a leftover that cannot be deleted blocks this
            raise PermissionError("held")
        return real(self, target)

    monkeypatch.setattr(Path, "rename", held_old)
    with pytest.raises(output.OutputError, match=r"static to .*static\.old.*in .*static\.old"):
        build.build(data_dir)
    assert tree(data_dir) == before


def test_a_put_back_that_fails_names_the_old_folder(
    staged: Staged, monkeypatch: pytest.MonkeyPatch
) -> None:
    data_dir, _, _ = staged
    (data_dir / "static").rename(data_dir / "static.old")  # as a crash between the renames
    monkeypatch.setattr(output, "RETRY_SECONDS", 0.0)

    def held(self: Path, target: Any) -> Path:
        raise PermissionError("held")

    monkeypatch.setattr(Path, "rename", held)
    with pytest.raises(output.OutputError) as caught:
        build.build(data_dir)
    assert "static.old" in str(caught.value)
    assert "the last build did not finish" in str(caught.value)


def test_a_crash_before_the_old_folder_is_deleted_leaves_one_leftover(
    staged: Staged, monkeypatch: pytest.MonkeyPatch
) -> None:
    data_dir, _, reference = staged

    def crash(*_: object, **__: object) -> None:
        raise Crash

    monkeypatch.setattr(output, "remove_old", crash)
    with pytest.raises(Crash):
        build.build(data_dir)
    assert tree(data_dir) == reference  # all new
    assert folders(data_dir) == {"raw", "static", "static.old", "ids.json"}
    monkeypatch.undo()
    rebuild_reaches_the_reference(data_dir, reference)


def refuse_renames_of(
    monkeypatch: pytest.MonkeyPatch, name: str, error: OSError
) -> list[tuple[str, str]]:
    """Make every rename of the folder ``name`` fail with ``error`` (no waiting)."""
    monkeypatch.setattr(output, "RETRY_SECONDS", 0.0)
    real, calls = output._rename, []

    def rename(source: Path, target: Path) -> None:
        calls.append((source.name, target.name))
        if source.name == name:
            raise error
        real(source, target)

    monkeypatch.setattr(output, "_rename", rename)
    return calls


def test_a_second_rename_that_fails_puts_the_old_folder_back(
    staged: Staged, monkeypatch: pytest.MonkeyPatch
) -> None:
    data_dir, before, reference = staged
    calls = refuse_renames_of(monkeypatch, "static.new", PermissionError("held"))
    with pytest.raises(output.OutputError, match="close any program"):
        build.build(data_dir)
    assert calls == [("static", "static.old"), ("static.new", "static"), ("static.old", "static")]
    assert tree(data_dir) == before
    assert folders(data_dir) == {"raw", "static", "ids.json"}
    monkeypatch.undo()
    rebuild_reaches_the_reference(data_dir, reference)


def test_a_first_rename_that_fails_changes_nothing(
    staged: Staged, monkeypatch: pytest.MonkeyPatch
) -> None:
    data_dir, before, _ = staged
    refuse_renames_of(monkeypatch, "static", PermissionError("held"))
    with pytest.raises(output.OutputError, match="close any program"):
        build.build(data_dir)
    assert tree(data_dir) == before
    assert folders(data_dir) == {"raw", "static", "ids.json"}


def test_a_rename_is_retried_before_it_is_given_up(
    staged: Staged, monkeypatch: pytest.MonkeyPatch
) -> None:
    data_dir, _, reference = staged
    monkeypatch.setattr(output, "RETRY_PAUSE", 0.0)
    real = Path.rename
    refused: list[Path] = []

    def flaky(self: Path, target: Any) -> Path:
        if self.name == "static" and not refused:
            refused.append(self)
            raise PermissionError("a scanner holds it for a moment")
        return real(self, target)

    monkeypatch.setattr(Path, "rename", flaky)
    build.build(data_dir)
    assert refused
    assert tree(data_dir) == reference


@pytest.mark.skipif(sys.platform != "win32", reason="only Windows refuses to rename an open folder")
def test_a_file_held_open_in_static_fails_the_build_and_changes_nothing(
    staged: Staged, monkeypatch: pytest.MonkeyPatch
) -> None:
    data_dir, before, reference = staged
    monkeypatch.setattr(output, "RETRY_SECONDS", 0.3)
    held = (data_dir / "static" / "manifest.json").open("rb")
    try:
        with pytest.raises(output.OutputError, match="close any program"):
            build.build(data_dir)
    finally:
        held.close()
    assert tree(data_dir) == before
    assert folders(data_dir) == {"raw", "static", "ids.json"}
    monkeypatch.undo()
    rebuild_reaches_the_reference(data_dir, reference)


def test_an_old_folder_that_cannot_be_deleted_is_only_a_warning(
    staged: Staged, monkeypatch: pytest.MonkeyPatch
) -> None:
    data_dir, _, reference = staged
    real = shutil.rmtree

    def rmtree(path: Any, *args: Any, **kwargs: Any) -> None:
        if Path(path).name == "static.old":
            raise PermissionError("held")
        real(path, *args, **kwargs)

    monkeypatch.setattr(shutil, "rmtree", rmtree)
    report = build.build(data_dir)
    assert any(
        "cannot delete" in warning and "static.old" in warning for warning in report.warnings
    )
    assert tree(data_dir) == reference
    assert "static.old" in folders(data_dir)
    monkeypatch.undo()
    rebuild_reaches_the_reference(data_dir, reference)


def test_a_dry_run_swaps_even_when_the_check_found_problems(
    staged: Staged, monkeypatch: pytest.MonkeyPatch
) -> None:
    data_dir, _, reference = staged
    monkeypatch.setattr(
        validate,
        "check",
        lambda *_, **__: (_ for _ in ()).throw(CheckError(["a problem the check found"])),
    )
    report = build.build(data_dir, dry_run=True)
    assert tree(data_dir) == reference
    assert [(r.kind, r.stage, r.value) for r in report.refusals if r.stage == "check"] == [
        ("refusal", "check", "a problem the check found")
    ]


def test_a_first_build_has_nothing_to_replace(data_dir: Path) -> None:
    assert not (data_dir / "static").exists()
    report = build.build(data_dir)
    assert folders(data_dir) == {"raw", "static", "ids.json"}
    assert not [w for w in report.warnings if "static.old" in w]  # nothing to delete, no warning
    assert report.season_lines  # no captains or staff in the fixture's raw data, but the files
    assert all(line.endswith(": 0 seasons") for line in report.season_lines)
    validate.check(data_dir)


# --- the fall check ---------------------------------------------------------------------


def write_rows(static: Path, name: str, seasons: list[int]) -> None:
    path = static / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps([{"season_id": s, "person_id": 1} for s in seasons]), "utf-8")


def test_the_counts_are_distinct_seasons_per_sport_and_table(tmp_path: Path) -> None:
    write_rows(tmp_path, "basketball/season_captains.json", [1, 1, 2, 3])
    write_rows(tmp_path, "volleyball/season_staff.json", [5, 5])
    (tmp_path / "football").mkdir()  # football has neither file
    assert output.season_counts(tmp_path) == {"basketball captains": 3, "volleyball staff": 1}


def test_a_fall_is_fewer_than_half_of_the_last_build() -> None:
    lines, falls = output.fall_check(
        {"a captains": 2, "b captains": 1, "c staff": 0, "d staff": 5, "e captains": 3},
        {"a captains": 4, "b captains": 3, "c staff": 0, "d staff": 0},
    )
    assert falls == ["b captains: 1 seasons, was 3"]  # 2 of 4 is half: no fall
    assert "a captains: 2 seasons (was 4)" in lines
    assert "c staff: 0 seasons (was 0)" in lines


def test_a_first_build_has_no_fall_and_no_was() -> None:
    lines, falls = output.fall_check({"a captains": 2}, None)
    assert (lines, falls) == (["a captains: 2 seasons"], [])


def fake_counts(monkeypatch: pytest.MonkeyPatch, new: int, old: int) -> None:
    def counts(static: Path) -> dict[str, int]:
        return {"basketball captains": new if static.name == "static.new" else old}

    monkeypatch.setattr(output, "season_counts", counts)


def test_a_fall_stops_the_build_before_the_swap(
    staged: Staged, monkeypatch: pytest.MonkeyPatch
) -> None:
    data_dir, before, _ = staged
    fake_counts(monkeypatch, new=1, old=4)
    with pytest.raises(build.BuildError, match="--accept-fall") as caught:
        build.build(data_dir)
    assert "basketball captains: 1 seasons, was 4" in str(caught.value)
    assert tree(data_dir) == before
    assert folders(data_dir) == {"raw", "static", "ids.json"}


def test_accept_fall_lets_a_real_fall_through(
    staged: Staged, monkeypatch: pytest.MonkeyPatch
) -> None:
    data_dir, _, reference = staged
    fake_counts(monkeypatch, new=1, old=4)
    report = build.build(data_dir, accept_fall=True)
    assert report.season_lines == ["basketball captains: 1 seasons (was 4)"]
    assert tree(data_dir) == reference


def test_a_dry_run_lists_a_fall_as_a_warning(
    staged: Staged, monkeypatch: pytest.MonkeyPatch
) -> None:
    data_dir, _, reference = staged
    fake_counts(monkeypatch, new=1, old=4)
    report = build.build(data_dir, dry_run=True)
    assert tree(data_dir) == reference
    assert [r.kind for r in report.refusals if r.stage == "season_pages"] == ["warning"]
    assert any("season pages fell" in warning for warning in report.warnings)


def test_the_run_prints_the_counts(
    staged: Staged, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    data_dir, _, _ = staged
    fake_counts(monkeypatch, new=3, old=3)
    build.run(data_dir)
    assert "season pages, basketball captains: 3 seasons (was 3)" in capsys.readouterr().out
