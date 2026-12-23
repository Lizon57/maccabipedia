"""Shared test setup."""

from collections.abc import Iterator

import pytest

from maccabipedia.paths import DATA_DIR_VARIABLE


@pytest.fixture(scope="session", autouse=True)
def no_data_dir_variable() -> Iterator[None]:
    """A developer's own ``MP_DATA_DIR`` must not change what a test reads or refuses. Session
    scoped, so it also holds for module-scoped fixtures that start the real app."""
    with pytest.MonkeyPatch.context() as patch:
        patch.delenv(DATA_DIR_VARIABLE, raising=False)
        yield
