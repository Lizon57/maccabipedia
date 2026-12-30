"""The safe swap (T36, D109): a build that fails changes nothing, a crash is repaired by the next
build, and a fall in the season pages' captains or staff stops the build.

``Crash`` is a ``BaseException``, so no ``except Exception`` in the code under test can tidy up
after it: the folders are left as a killed process would leave them.
"""

import json
import shutil
from pathlib import Path
from typing import Any

import pytest

from maccabipedia.api.store.store import load_store
from maccabipedia.dataset import build, fall_checks, output, validate
from maccabipedia.dataset.report import BuildError, BuildReport
from maccabipedia.falls import HALF, compare
from maccabipedia.static_files import CheckError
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


def rebuild_reaches_the_reference(data_dir: Path, reference: dict[str, bytes]) -> BuildReport:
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
        load_store(data_dir)  # the API refuses to start and says what to run
    monkeypatch.undo()
    report = rebuild_reaches_the_reference(data_dir, reference)
    assert any("put back" in warning for warning in report.warnings)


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
    assert any("no earlier build" in note for note in report.notes)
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
    new = {"a captains": 2, "b captains": 1, "c staff": 0, "d staff": 5, "e captains": 3}
    old = {"a captains": 4, "b captains": 3, "c staff": 0, "d staff": 0}
    falls, _ = compare(old, new, HALF, "seasons")
    assert falls == ["b captains: 1 seasons (was 3)"]  # 2 of 4 is half: no fall
    lines = output.season_lines(new, old)
    assert "a captains: 2 seasons (was 4)" in lines
    assert "c staff: 0 seasons (was 0)" in lines
    assert "e captains: 3 seasons (was 0)" in lines
    assert output.season_lines({"a captains": 2}, None) == ["a captains: 2 seasons"]


def fake_counts(monkeypatch: pytest.MonkeyPatch, new: int, old: int) -> None:
    def counts(static: Path) -> dict[str, int]:
        return {"basketball captains": new if static.name == "static.new" else old}

    monkeypatch.setattr(output, "season_counts", counts)


def test_a_fall_stops_the_build_before_the_swap(
    staged: Staged, monkeypatch: pytest.MonkeyPatch
) -> None:
    data_dir, before, _ = staged
    fake_counts(monkeypatch, new=1, old=4)
    with pytest.raises(BuildError, match="--accept-fall") as caught:
        build.build(data_dir)
    assert "basketball captains: 1 seasons (was 4)" in str(caught.value)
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


def test_a_season_table_left_with_no_file_stops_the_build(data_dir: Path) -> None:
    build.build(data_dir)
    path = data_dir / "static" / "manifest.json"
    manifest = json.loads(path.read_text(encoding="utf-8"))
    manifest["row_counts"]["volleyball/player_lines/1976-77.json"] = 3  # the last build had them
    path.write_text(json.dumps(manifest), encoding="utf-8")
    before = tree(data_dir)
    with pytest.raises(BuildError, match="volleyball player_lines: no file at all"):
        build.build(data_dir)
    assert tree(data_dir) == before


# --- games and lineups against the last build (T72) -----------------------------------------


def edit_old_counts(data_dir: Path, change: dict[str, int | None]) -> None:
    """Make the data being replaced say it held other counts (None: the file did not exist)."""
    path = data_dir / "static" / "manifest.json"
    manifest = json.loads(path.read_text(encoding="utf-8"))
    for key, rows in change.items():
        if rows is None:
            manifest["row_counts"].pop(key, None)
        else:
            manifest["row_counts"][key] = rows
    path.write_text(json.dumps(manifest), encoding="utf-8")


def counts_of(data_dir: Path) -> dict[str, int]:
    manifest = json.loads((data_dir / "static" / "manifest.json").read_text(encoding="utf-8"))
    return {name: rows for name, rows in manifest["row_counts"].items()}


def biggest(counts: dict[str, int], folder: str) -> tuple[str, int]:
    return max(
        ((k, v) for k, v in counts.items() if k.startswith(f"football/{folder}/")),
        key=lambda item: item[1],
    )


def test_a_game_lost_in_a_season_stops_the_build_before_the_swap(staged: Staged) -> None:
    data_dir, before, _ = staged
    key, rows = biggest(counts_of(data_dir), "games")
    season = Path(key).stem
    edit_old_counts(data_dir, {key: rows + 1})
    before = tree(data_dir)
    with pytest.raises(BuildError) as caught:
        build.build(data_dir)
    assert f"fell: football {season}: {rows} games (was {rows + 1})" in str(caught.value)
    assert "--accept-fall" in str(caught.value)
    assert tree(data_dir) == before
    assert folders(data_dir) == {"raw", "static", "ids.json"}


def test_a_season_gone_from_games_or_lineups_is_named_together(staged: Staged) -> None:
    data_dir, _, _ = staged  # the fixture has no lineups: the old data held some
    edit_old_counts(
        data_dir,
        {"basketball/games/1999-00.json": 7, "volleyball/lineups/1999-00.json": 5},
    )
    with pytest.raises(BuildError) as caught:
        build.build(data_dir)
    text = str(caught.value)
    assert "fell: basketball 1999-00: gone (was 7 games)" in text
    assert "fell: volleyball 1999-00: gone (was 5 lineups)" in text


def test_lineups_keep_ninety_percent_and_games_keep_all(tmp_path: Path) -> None:
    static = tmp_path / "static"
    static.mkdir()
    old = {
        "football/games/2000-01.json": 30,
        "football/lineups/2000-01.json": 20,
        "football/lineups/2001-02.json": 20,
        "football/lineups/2002-03.json": 20,
        "football/events/2000-01.json": 99,  # its rows are not counted, only that there are files
    }
    (static / "manifest.json").write_text(json.dumps({"row_counts": old}), encoding="utf-8")
    report = BuildReport(
        row_counts={
            "football/games/2000-01.json": 29,
            "football/lineups/2000-01.json": 18,  # 90%: kept, a note
            "football/lineups/2001-02.json": 17,  # under 90%: a fall
            "football/lineups/2002-03.json": 25,
            "football/events/2000-01.json": 1,
        }
    )
    assert fall_checks.data_falls(static, static, report) == [
        "football 2000-01: 29 games (was 30)",
        "football 2001-02: 17 lineups (was 20)",
    ]
    assert report.notes == ["smaller than the last build: football 2000-01: 18 lineups (was 20)"]


def _items_folder(root: Path, counts: dict[str, dict[str, int]]) -> Path:
    """A static folder whose `<sport>/items.json` holds `counts[sport][kind]` items."""
    for sport, kinds in counts.items():
        folder = root / sport
        folder.mkdir(parents=True)
        rows = [{"kind": kind} for kind, number in kinds.items() for _ in range(number)]
        (folder / "items.json").write_text(json.dumps(rows), encoding="utf-8")
    return root


def test_items_keep_ninety_percent_per_sport_and_kind_and_a_small_kind_may_not_vanish(
    tmp_path: Path,
) -> None:
    static = _items_folder(
        tmp_path / "static",
        {
            "football": {"ticket": 100, "poster": 3, "scarf": 1},
            "basketball": {"ticket": 20, "poster": 21},
        },
    )
    (static / "manifest.json").write_text(json.dumps({"row_counts": {}}), encoding="utf-8")
    new = _items_folder(
        tmp_path / "new",
        {
            "football": {"ticket": 90, "poster": 2, "scarf": 1},  # 90%: a note; 2 of 3: a note
            "basketball": {"ticket": 17},  # under 90%: a fall; the posters are gone: a fall
        },
    )
    report = BuildReport()
    assert fall_checks.data_falls(static, new, report) == [
        "basketball poster: gone (was 21 items)",
        "basketball ticket: 17 items (was 20)",
    ]
    assert report.notes == [
        "smaller than the last build: football ticket: 90 items (was 100)",
        "smaller than the last build: football poster: 2 items (was 3)",
    ]
    gone = _items_folder(tmp_path / "gone", {"football": {"ticket": 100, "poster": 3}})
    assert fall_checks.data_falls(static, gone, BuildReport()) == [
        "basketball poster: gone (was 21 items)",
        "basketball ticket: gone (was 20 items)",
        "football scarf: gone (was 1 items)",
    ]


def test_accept_fall_lets_a_lost_game_through_and_says_so(staged: Staged) -> None:
    data_dir, _, reference = staged
    key, rows = biggest(counts_of(data_dir), "games")
    edit_old_counts(data_dir, {key: rows + 1, "football/games/1999-00.json": 2})
    report = build.build(data_dir, accept_fall=True)
    assert tree(data_dir) == reference
    assert any(
        note.startswith("--accept-fall lets this through: fell: football 1999-00: gone")
        for note in report.notes
    )


def test_a_dry_run_lists_a_lost_game_as_a_warning(staged: Staged) -> None:
    data_dir, _, reference = staged
    edit_old_counts(data_dir, {"football/games/1999-00.json": 2})
    report = build.build(data_dir, dry_run=True)
    assert tree(data_dir) == reference
    assert [(r.kind, r.stage) for r in report.refusals if r.stage == "falls"] == [
        ("warning", "falls")
    ]
    assert any(w.startswith("fell: football 1999-00: gone (was 2 games)") for w in report.warnings)


def test_an_old_manifest_that_cannot_be_read_is_a_warning_and_nothing_to_compare(
    staged: Staged,
) -> None:
    data_dir, _, reference = staged
    (data_dir / "static" / "manifest.json").write_text("{not json", encoding="utf-8")
    report = build.build(data_dir)
    assert any("cannot be read" in w and "nothing to compare" in w for w in report.warnings)
    assert tree(data_dir) == reference
