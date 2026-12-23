"""Where the data folder is: ``MP_DATA_DIR`` when set, else the checkout's ``data/``."""

import os
from pathlib import Path

DATA_DIR_VARIABLE = "MP_DATA_DIR"


def repo_data_dir() -> Path:
    """``<repo>/data``, found from this file's own path (backend/src/maccabipedia/paths.py).

    The committed data: tests and ``refuse_inside_repo`` use it, never ``MP_DATA_DIR``.
    """
    return Path(__file__).resolve().parents[3] / "data"


def default_data_dir() -> Path:
    """The data folder a command uses when ``--data-dir`` is not given: ``MP_DATA_DIR``
    (an empty value counts as unset), else the checkout's."""
    configured = os.environ.get(DATA_DIR_VARIABLE, "").strip()
    return Path(configured) if configured else repo_data_dir()
