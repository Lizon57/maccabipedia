"""`python -m tests.sample <folder>`: what the dev loop's `--sample` and the browser tests run."""

from pathlib import Path

from tests import sample


def test_main_builds_the_sample_and_replaces_an_earlier_one(tmp_path: Path) -> None:
    folder = tmp_path / "sample"
    assert sample.main([str(folder)]) == 0
    manifest = folder / "data" / "static" / "manifest.json"
    first = manifest.read_bytes()
    stale = folder / "data" / "leftover.txt"
    stale.write_text("from an earlier run", encoding="utf-8")

    assert sample.main([str(folder)]) == 0

    # Rebuilt from the same rows: the same manifest (the API's `data_version` is its hash), and
    # nothing of the earlier run is left.
    assert manifest.read_bytes() == first
    assert not stale.exists()


def test_main_wants_exactly_one_folder() -> None:
    assert sample.main([]) == 2
    assert sample.main(["a", "b"]) == 2


def test_main_refuses_a_data_folder_it_did_not_make(tmp_path: Path) -> None:
    # No marker: a `data/` of someone else (the checkout's, for `..`) is never deleted.
    (tmp_path / "data").mkdir()
    kept = tmp_path / "data" / "kept.txt"
    kept.write_text("committed", encoding="utf-8")

    assert sample.main([str(tmp_path)]) == 2

    assert kept.read_text(encoding="utf-8") == "committed"
    assert not (tmp_path / sample.SAMPLE_MARKER).exists()


def test_main_replaces_a_build_that_was_interrupted(tmp_path: Path) -> None:
    # The marker is written before the build: a half `data/` beside it is ours.
    (tmp_path / sample.SAMPLE_MARKER).write_text("", encoding="utf-8")
    half = tmp_path / "data" / "static"
    half.mkdir(parents=True)
    (half / "half.json").write_text("{", encoding="utf-8")

    assert sample.main([str(tmp_path)]) == 0

    assert not (half / "half.json").exists()
    assert (tmp_path / "data" / "static" / "manifest.json").exists()
