"""New data while the API runs (T132): a look at `static/manifest.json` every few seconds, and a
load in this thread when it has changed. No signal and no route, so a plain `mp-data build` is
enough, on Windows too.

Only the manifest is opened, read at once and closed: the build renames folders (D109), which an
open file blocks on Windows.
"""

import gc
import logging
import threading
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from pathlib import Path

from maccabipedia.api.logs import log_event
from maccabipedia.api.store.store import Store
from maccabipedia.static_files import data_version

__all__ = ["LOOK_S", "MISSING_LOOKS", "DataWatch", "loading_once"]

LOOK_S = 3.0
#: The folder is away for a moment at every swap, so only a manifest away this long is reported.
MISSING_LOOKS = 10


@contextmanager
def loading_once() -> Iterator[None]:
    """Around every load of the data: no memory clean-up during it, and what it made is then
    frozen, left out of every later one, because a clean-up that walks it stops the API for half a
    second. Frozen data is still freed by its reference count, so it must hold no cycle. No full
    clean-up before the freeze: that is the same stop."""
    gc.disable()
    try:
        yield
        gc.freeze()
    finally:
        gc.enable()


def clean_up() -> None:
    """After a swap, the one full clean-up of the old data's time: what the server's connections
    left while the collector was off was frozen with the new data and would stay for good (17 MB a
    load, measured). It stops the API for up to 0.8 s, once for each new data."""
    gc.unfreeze()
    gc.collect()
    gc.freeze()


class DataWatch:
    """Loads and swaps when the manifest differs from the loaded data and is the same for two
    looks. A manifest whose data is refused is not tried again until it changes; one that could not
    be read (an ``OSError``: a scanner holding a new file) is, at every look."""

    def __init__(
        self,
        data_dir: Path,
        load: Callable[[], Store],
        current: Callable[[], str],
        swap: Callable[[Store], None],
    ) -> None:
        """``current``: the loaded ``data_version``; ``swap``: serve this store from now on."""
        self._manifest = data_dir / "static" / "manifest.json"
        self._load = load
        self._current = current
        self._swap = swap
        self._previous: str | None = None
        self._refused: str | None = None
        self._unread: str | None = None  # already logged
        self._missing = 0

    def run(self, stop: threading.Event) -> None:
        while not stop.wait(LOOK_S):
            self.look()

    def _seen(self) -> str | None:
        try:
            return data_version(self._manifest.parent)
        except OSError:
            return None

    def look(self) -> None:
        seen = self._seen()
        stable = seen == self._previous
        self._previous = seen
        if seen is None:
            self._missing += 1
            if self._missing == MISSING_LOOKS:
                log_event(
                    logging.ERROR,
                    "data",
                    f"{self._manifest} is missing: the loaded data is still served",
                )
            return
        self._missing = 0
        if seen != self._refused:
            self._refused = None
        if not stable or seen in (self._current(), self._refused):
            return
        try:
            store = self._load()
        except Exception as error:  # whatever is wrong with new data, the old stays up
            if self._seen() != seen:
                return  # replaced while it was read: the next looks take the new one
            if not isinstance(error, OSError):
                self._refused = seen
                message = "new data refused, the old is still served"
            elif self._unread != seen:
                self._unread = seen
                message = "new data not read, tried again; the old is still served"
            else:
                return
            log_event(logging.ERROR, "data", f"{message}: {error}", exc=error)
            return
        # A swap during the load can leave it with tables of both.
        if store.data_version() != seen or self._seen() != seen:
            return
        self._swap(store)
        clean_up()
        log_event(logging.INFO, "data", f"new data loaded: {seen[:8]}")
