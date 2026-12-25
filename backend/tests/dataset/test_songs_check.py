"""``mp-data check`` on the song files (T49): what must hold for any data."""

import json
import shutil
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest

from maccabipedia.dataset import validate


@pytest.fixture
def copy(sample: Path, tmp_path: Path) -> Path:
    """A private copy of the sample's `static/` (the shared one is read only)."""
    target = tmp_path / "sample-copy"
    target.mkdir()
    shutil.copytree(sample / "static", target / "static")
    return target


def edit(data: Path, change: Callable[[list[dict[str, Any]]], None]) -> None:
    path = data / "static" / "football" / "songs.json"
    rows = json.loads(path.read_text(encoding="utf-8"))
    change(rows)
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def first_song(rows: list[dict[str, Any]]) -> dict[str, Any]:
    return next(r for r in rows if r["wiki_page_id"] == 900001)


def test_the_sample_songs_pass_the_check(copy: Path) -> None:
    counts = validate.check(copy)
    assert (counts["football/songs.json"], counts["basketball/songs.json"]) == (23, 2)
    assert counts["volleyball/songs.json"] == 1


def test_notes_must_be_numbered_from_one(copy: Path) -> None:
    edit(copy, lambda rows: first_song(rows)["line_notes"][0].update(number=5))
    with pytest.raises(validate.CheckError, match="line notes are not numbered"):
        validate.check(copy)


def test_a_line_may_not_point_to_a_note_that_does_not_exist(copy: Path) -> None:
    edit(copy, lambda rows: first_song(rows)["stanzas"][0][0].update(notes=[1, 99]))
    with pytest.raises(validate.CheckError, match="points to a note twice or to one"):
        validate.check(copy)


def test_a_footnote_must_point_to_a_source_and_have_no_text(copy: Path) -> None:
    def change(rows: list[dict[str, Any]]) -> None:
        run = first_song(rows)["about"][0][0]
        run.update(source=7)

    edit(copy, change)
    with pytest.raises(validate.CheckError, match="a footnote points to source 7"):
        validate.check(copy)


def test_a_youtube_video_needs_an_eleven_character_id(copy: Path) -> None:
    edit(copy, lambda rows: first_song(rows)["videos"][0].update(youtube_id="short"))
    with pytest.raises(validate.CheckError, match="wrong YouTube ID"):
        validate.check(copy)


def test_a_chord_shape_needs_six_frets(copy: Path) -> None:
    edit(copy, lambda rows: first_song(rows)["chords"]["shapes"][0].update(frets="x0221"))
    with pytest.raises(validate.CheckError, match="six frets"):
        validate.check(copy)


def test_a_song_page_may_appear_once(copy: Path) -> None:
    edit(copy, lambda rows: rows[1].update(wiki_page_id=900001))
    with pytest.raises(validate.CheckError, match="song wiki_page_id 900001 used 2 times"):
        validate.check(copy)
