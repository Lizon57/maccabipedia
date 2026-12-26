"""The committed ``data/static/`` and ``data/ids.json`` must be what the build gives (CI only)."""

import os
import shutil
from pathlib import Path

import pytest

from maccabipedia.dataset import build
from maccabipedia.paths import repo_data_dir


def _files(root: Path) -> dict[str, bytes]:
    return {p.relative_to(root).as_posix(): p.read_bytes() for p in root.rglob("*") if p.is_file()}


# The build of the whole wiki takes about a minute: the local gate stays under it (T32), so this
# runs in CI only (GitHub sets `CI`).
@pytest.mark.skipif(not os.environ.get("CI"), reason="a whole-wiki build: CI only")
def test_committed_static_matches_a_fresh_build(tmp_path: Path) -> None:
    real = repo_data_dir()

    # Work on copies only: the real data/ is never written.
    shutil.copytree(real / "raw", tmp_path / "raw")
    shutil.copy(real / "ids.json", tmp_path / "ids.json")
    if (real / "chords").is_dir():  # the hand-written chords are part of what the build reads
        shutil.copytree(real / "chords", tmp_path / "chords")
    build.build(tmp_path)

    assert (tmp_path / "ids.json").read_bytes() == (real / "ids.json").read_bytes()
    fresh = _files(tmp_path / "static")
    committed = _files(real / "static")
    assert sorted(fresh) == sorted(committed)
    changed = [name for name in committed if fresh[name] != committed[name]]
    assert not changed, f"static files out of date, rebuild them: {changed}"
