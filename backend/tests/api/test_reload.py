"""New data while the API runs (T132): the watch, the swap and what a request in flight keeps.

No test sleeps: the watch's thread does nothing here and a test calls its look by hand, but for
the one test of the thread itself.
"""

import gc
import hashlib
import logging
import shutil
import threading
import weakref
from collections.abc import Iterator
from dataclasses import dataclass
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from starlette.types import Receive, Scope, Send

from maccabipedia.api.answers import Loaded
from maccabipedia.api.app import create_app
from maccabipedia.api.reload import MISSING_LOOKS, DataWatch, loading_once
from maccabipedia.api.schemas.season import SeasonSummary
from maccabipedia.api.store.store import Store, load_store
from maccabipedia.dataset import build
from maccabipedia.domain.enums import Sport
from tests.dataset import helpers

SEASONS = "/api/sports/football/seasons"
NEW_GAME = 23936  # an official game of the sample: more goals change its season's record
REAL_RUN = DataWatch.run


@pytest.fixture(autouse=True)
def _by_hand(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(DataWatch, "run", lambda self, stop: None)
    monkeypatch.setattr("gc.freeze", lambda: None)  # not the test process's own objects


@pytest.fixture
def data(sample: Path, tmp_path: Path) -> Path:
    target = tmp_path / "data"
    shutil.copytree(sample, target)
    return target


@dataclass
class Served:
    client: TestClient
    data: Path
    loads: list[str]

    @property
    def loaded(self) -> Loaded:
        loaded: Loaded = self.client.app.state.loaded  # type: ignore[attr-defined]
        return loaded

    def look(self, times: int = 2) -> None:
        for _ in range(times):
            self.client.app.state.watcher.look()  # type: ignore[attr-defined]


@pytest.fixture
def served(data: Path) -> Iterator[Served]:
    loads: list[str] = []

    def load() -> Store:
        loads.append("load")
        with loading_once():
            return load_store(data)

    with TestClient(create_app(load, watch=data)) as client:
        yield Served(client, data, loads)


def _new_data(data: Path) -> None:
    helpers.edit_game(data, "football", NEW_GAME, ResultMaccabi=9, ResultOpt=1)
    build.build(data)


def _break(data: Path) -> None:
    """A table that does not match its hash, under a manifest not seen before."""
    with (data / "static" / "seasons.json").open("ab") as file:
        file.write(b" ")
    with (data / "static" / "manifest.json").open("ab") as file:
        file.write(b"\n")


def _data_lines(caplog: pytest.LogCaptureFixture) -> list[logging.LogRecord]:
    return [record for record in caplog.records if getattr(record, "event", "") == "data"]


def test_new_data_is_served_after_two_looks_and_the_old_is_freed(
    served: Served, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Without the clean-up after the swap, which would free a cycle too.
    monkeypatch.setattr("maccabipedia.api.reload.clean_up", lambda: None)
    client = served.client
    before = client.get(SEASONS).content
    version = client.get("/api/health").json()["data_version"]
    old = weakref.ref(served.loaded.store.model)
    _new_data(served.data)
    served.look(1)
    assert served.loads == ["load"]  # it may still be changing
    gc.disable()  # freed by its count of references alone: frozen data is never collected
    try:
        served.look(1)
        assert old() is None
    finally:
        gc.enable()
    assert served.loads == ["load", "load"]
    assert client.get("/api/health").json()["data_version"] != version
    assert client.get(SEASONS).content != before
    served.look()
    assert len(served.loads) == 2


def test_a_request_in_flight_keeps_its_answer_with_the_old_data(
    served: Served, monkeypatch: pytest.MonkeyPatch
) -> None:
    client = served.client
    old = served.loaded
    _new_data(served.data)
    served.look(1)
    ask = old.store.seasons

    def swapped_while_answering(sport: Sport) -> list[SeasonSummary]:
        served.look(1)
        assert served.loaded is not old
        return ask(sport)

    monkeypatch.setattr(old.store, "seasons", swapped_while_answering)
    first = client.get(SEASONS)
    assert first.status_code == 200
    assert len(old.answers) == 1
    assert len(served.loaded.answers) == 0
    assert client.get(SEASONS).content != first.content


def test_refused_data_leaves_the_old_answers_and_says_why_once(
    served: Served, caplog: pytest.LogCaptureFixture
) -> None:
    client = served.client
    before = client.get(SEASONS).content
    old = served.loaded
    _break(served.data)
    served.look(5)
    assert len(served.loads) == 2  # the start and one try
    assert served.loaded is old
    assert client.get(SEASONS).content == before
    (line,) = _data_lines(caplog)
    assert line.levelno == logging.ERROR
    assert "seasons.json: sha256 differs" in line.getMessage()
    assert gc.isenabled()
    _new_data(served.data)  # the manifest changed: tried again
    served.look()
    assert served.loaded is not old


def test_a_missing_manifest_is_waited_for_and_reported_once_when_it_stays_away(
    served: Served, caplog: pytest.LogCaptureFixture
) -> None:
    manifest = served.data / "static" / "manifest.json"
    away = served.data / "manifest.away"
    manifest.rename(away)
    served.look(MISSING_LOOKS - 1)
    assert _data_lines(caplog) == []
    served.look(5)
    assert len(_data_lines(caplog)) == 1
    away.rename(manifest)
    served.look()
    assert served.loads == ["load"]


@pytest.mark.parametrize("fails", [False, True])
def test_data_replaced_during_its_load_is_neither_swapped_in_nor_refused(
    data: Path, caplog: pytest.LogCaptureFixture, fails: bool
) -> None:
    manifest = data / "static" / "manifest.json"
    swapped: list[Store] = []
    old = load_store(data)

    def load() -> Store:
        store = load_store(data)
        with manifest.open("ab") as file:
            file.write(b"\n")
        if fails:
            raise OSError("renamed away")
        return store

    watcher = DataWatch(data, load, lambda: "another", swapped.append)
    watcher.look()
    watcher.look()
    assert swapped == []
    assert _data_lines(caplog) == []
    assert old.data_version() != watcher._seen()


def test_without_a_watch_nothing_looks(sample_store: Store) -> None:
    with TestClient(create_app(lambda: sample_store)) as client:
        assert client.app.state.watcher is None  # type: ignore[attr-defined]


def test_the_servers_own_scope_never_holds_the_data(sample_store: Store) -> None:
    """uvicorn keeps it in a reference cycle: frozen during a load, it would keep the old data."""
    app = create_app(lambda: sample_store)
    scopes: list[Scope] = []

    async def server(scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "http":
            scopes.append(scope)
            scope["state"] = {}
        await app(scope, receive, send)

    with TestClient(server) as client:
        app.state.loaded = Loaded(sample_store)  # the lifespan's, without its own start
        assert client.get(SEASONS).status_code == 200
    assert [scope["state"] for scope in scopes] == [{}]


class _Loaded:
    """As much of a store as the watch asks of one."""

    def __init__(self, version: str) -> None:
        self.version = version

    def data_version(self) -> str:
        return self.version


def _manifest(folder: Path) -> str:
    """A data folder with nothing but a manifest; its version."""
    (folder / "static").mkdir()
    (folder / "static" / "manifest.json").write_bytes(b"{}")
    return hashlib.sha256(b"{}").hexdigest()


def test_the_old_datas_clean_up_follows_the_swap(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    calls: list[str] = []
    for name in ("freeze", "unfreeze", "collect"):
        monkeypatch.setattr(f"gc.{name}", lambda *_, name=name: calls.append(name))
    version = _manifest(tmp_path)

    def load() -> Store:
        with loading_once():
            calls.append("load")
        return _Loaded(version)  # type: ignore[return-value]

    watcher = DataWatch(tmp_path, load, lambda: "old", lambda _: calls.append("swap"))
    watcher.look()
    watcher.look()
    assert calls == ["load", "freeze", "swap", "unfreeze", "collect", "freeze"]


def test_data_that_could_not_be_read_is_tried_again_and_logged_once(
    tmp_path: Path, caplog: pytest.LogCaptureFixture
) -> None:
    version = _manifest(tmp_path)
    held = [PermissionError("held by a scanner"), PermissionError("still held")]
    swapped: list[Store] = []

    def load() -> Store:
        if held:
            raise held.pop(0)
        return _Loaded(version)  # type: ignore[return-value]

    watcher = DataWatch(tmp_path, load, lambda: "old", swapped.append)
    for _ in range(3):
        watcher.look()
    assert swapped == []
    (line,) = _data_lines(caplog)
    assert "held by a scanner" in line.getMessage()
    watcher.look()
    assert [store.data_version() for store in swapped] == [version]


def test_a_load_of_another_version_than_the_manifest_is_not_swapped_in(tmp_path: Path) -> None:
    """The folder changed and changed back while it was read: the manifest alone looks the same."""
    _manifest(tmp_path)
    swapped: list[Store] = []
    watcher = DataWatch(tmp_path, lambda: _Loaded("between"), lambda: "old", swapped.append)  # type: ignore[arg-type, return-value]
    watcher.look()
    watcher.look()
    assert swapped == []


def test_the_watch_looks_while_the_app_runs_and_ends_with_it(
    sample_store: Store, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    looked = threading.Event()
    threads: list[threading.Thread] = []

    def look(_watcher: DataWatch) -> None:
        threads.append(threading.current_thread())
        looked.set()

    monkeypatch.setattr(DataWatch, "run", REAL_RUN)
    monkeypatch.setattr(DataWatch, "look", look)
    monkeypatch.setattr("maccabipedia.api.reload.LOOK_S", 0.001)
    with TestClient(create_app(lambda: sample_store, watch=tmp_path)):
        assert looked.wait(timeout=10)
    threads[0].join(timeout=10)
    assert not threads[0].is_alive()
