"""Shared test setup."""

import hashlib
import shutil
from collections.abc import Iterator
from dataclasses import dataclass
from pathlib import Path

import pytest

from maccabipedia.api.store.store import Store, load_store
from maccabipedia.dataset import build
from maccabipedia.dataset.report import BuildReport
from maccabipedia.paths import DATA_DIR_VARIABLE
from tests.dataset.helpers import copy_fixture
from tests.sample import build_sample


@dataclass(frozen=True)
class Built:
    """The raw fixture built once: the data folder and the build's report."""

    path: Path
    report: BuildReport


def digest_files(folder: Path) -> dict[str, str]:
    """The SHA-256 of every file under a folder, by relative path."""
    return {
        file.relative_to(folder).as_posix(): hashlib.sha256(file.read_bytes()).hexdigest()
        for file in sorted(folder.rglob("*"))
        if file.is_file()
    }


def assert_unchanged(folder: Path, before: dict[str, str], name: str) -> None:
    """Fail the run, naming the files, when a test changed a shared read-only data folder."""
    after = digest_files(folder)
    changed = sorted(k for k in before.keys() | after.keys() if before.get(k) != after.get(k))
    if changed:
        pytest.fail(f"a test changed the shared `{name}` data: {', '.join(changed)}", pytrace=False)


@pytest.fixture(scope="session", autouse=True)
def point_data_dir_variable_nowhere(tmp_path_factory: pytest.TempPathFactory) -> Iterator[None]:
    """``MP_DATA_DIR`` points at a folder that does not exist: a developer's own value must not
    change what a test reads or refuses, and a test that falls back on the default
    (``default_app()``, ``default_data_dir()``) fails instead of reading the committed
    ``data/``: only the committed-data accessor reaches it. A test of the unset case unsets
    the variable itself. Session scoped, so it also holds for module-scoped fixtures that start
    the real app."""
    with pytest.MonkeyPatch.context() as patch:
        patch.setenv(DATA_DIR_VARIABLE, str(tmp_path_factory.getbasetemp() / "no-data-dir"))
        yield


@pytest.fixture
def data_dir(tmp_path: Path) -> Path:
    """A private copy of the raw fixture data (``tests/dataset/fixtures/data``)."""
    return copy_fixture(tmp_path)


@pytest.fixture(scope="session")
def built(
    tmp_path_factory: pytest.TempPathFactory, point_data_dir_variable_nowhere: None
) -> Iterator[Built]:
    """The raw fixture built once per session. Read only: its files are hashed after the build
    and again at teardown, and a difference fails the run. A test that writes uses ``built_copy``
    or ``data_dir``."""
    path = copy_fixture(tmp_path_factory.mktemp("built"))
    report = build.build(path)
    before = digest_files(path)
    yield Built(path, report)
    assert_unchanged(path, before, "built")


@pytest.fixture(scope="session")
def sample(
    tmp_path_factory: pytest.TempPathFactory, point_data_dir_variable_nowhere: None
) -> Iterator[Path]:
    """The sample (``tests/sample.py``): the raw fixture plus a few rows, built once per session.
    Read only, checked like ``built``. Returns its data folder."""
    path = build_sample(tmp_path_factory.mktemp("sample"))
    before = digest_files(path)
    yield path
    assert_unchanged(path, before, "sample")


@pytest.fixture(scope="session")
def sample_store(sample: Path) -> Store:
    """The static store loaded from the sample (read only)."""
    return load_store(sample)


@pytest.fixture
def built_copy(built: Built, tmp_path: Path) -> Path:
    """A private copy of the built ``static/`` and ``ids.json``, for a test that damages a file
    and runs the check. Returns the data folder."""
    target = tmp_path / "built-copy"
    target.mkdir()
    shutil.copytree(built.path / "static", target / "static")
    shutil.copy(built.path / "ids.json", target / "ids.json")
    return target
