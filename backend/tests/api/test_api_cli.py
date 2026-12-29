"""mp-api argument parsing and `openapi` / `openapi --check` (on temp files only)."""

import gc
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest

from maccabipedia.api.cli import KEEP_ALIVE_S, main, make_parser, openapi_text
from maccabipedia.api.store.store import Store


@pytest.fixture(autouse=True)
def _no_freeze(monkeypatch: pytest.MonkeyPatch) -> None:
    """``serve`` freezes what was loaded: not the test process's own objects."""
    monkeypatch.setattr("gc.freeze", lambda: None)


def test_serve_defaults() -> None:
    args = make_parser().parse_args(["serve"])
    assert (args.command, args.host, args.port, args.data_dir) == ("serve", "127.0.0.1", 8000, None)


def test_openapi_writes_then_check_passes(tmp_path: Path) -> None:
    spec = tmp_path / "openapi.json"
    assert main(["openapi", "--path", str(spec)]) == 0
    assert spec.read_bytes().decode("utf-8") == openapi_text()
    assert main(["openapi", "--check", "--path", str(spec)]) == 0


def test_check_fails_when_file_differs_and_writes_nothing(tmp_path: Path) -> None:
    spec = tmp_path / "openapi.json"
    spec.write_text("{}\n", encoding="utf-8", newline="\n")
    assert main(["openapi", "--check", "--path", str(spec)]) == 1
    assert spec.read_text(encoding="utf-8") == "{}\n"


def test_check_fails_when_file_missing(tmp_path: Path) -> None:
    assert main(["openapi", "--check", "--path", str(tmp_path / "missing.json")]) == 1


def test_serve_keeps_idle_connections_for_an_hour(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    calls: list[dict[str, Any]] = []
    monkeypatch.setattr("maccabipedia.api.cli.load_store", lambda _data_dir: object())
    monkeypatch.setattr("maccabipedia.api.cli.create_app", lambda _load, **_options: "app")
    configured: list[bool] = []
    monkeypatch.setattr("maccabipedia.api.cli.configure_logging", lambda: configured.append(True))
    monkeypatch.setattr("uvicorn.run", lambda app, **kwargs: calls.append({"app": app, **kwargs}))
    assert main(["serve", "--data-dir", str(tmp_path), "--port", "8123"]) == 0
    assert configured == [True]
    assert calls == [
        {
            "app": "app",
            "host": "127.0.0.1",
            "port": 8123,
            "timeout_keep_alive": KEEP_ALIVE_S,
            "server_header": False,
            "headers": [("X-Content-Type-Options", "nosniff")],
            # Our own lines only (T62): uvicorn adds neither its access line nor its log config.
            "access_log": False,
            "log_config": None,
        }
    ]
    assert KEEP_ALIVE_S == 3600


def test_serve_docs_flag_reaches_the_app(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    made: list[bool] = []
    monkeypatch.setattr("maccabipedia.api.cli.load_store", lambda _data_dir: object())

    def fake_create_app(_load: object, *, docs: bool, watch: Path) -> str:
        assert watch == tmp_path
        made.append(docs)
        return "app"

    monkeypatch.setattr("maccabipedia.api.cli.create_app", fake_create_app)
    monkeypatch.setattr("maccabipedia.api.cli.configure_logging", lambda: None)
    monkeypatch.setattr("uvicorn.run", lambda app, **kwargs: None)
    assert main(["serve", "--data-dir", str(tmp_path)]) == 0
    assert main(["serve", "--data-dir", str(tmp_path), "--docs"]) == 0
    assert made == [False, True]


def test_a_failed_load_leaves_the_memory_clean_up_on(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    during: list[bool] = []

    def load(_data_dir: Path) -> object:
        during.append(gc.isenabled())
        raise ValueError("bad data")

    monkeypatch.setattr("maccabipedia.api.cli.load_store", load)
    monkeypatch.setattr("maccabipedia.api.cli.configure_logging", lambda: None)
    assert main(["serve", "--data-dir", str(tmp_path)]) == 1
    assert during == [False]
    assert gc.isenabled()


def test_serve_hands_the_first_load_over_and_loads_again_after(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    loads: list[object] = []

    def load(_data_dir: Path) -> object:
        loads.append(object())
        return loads[-1]

    handed: list[Callable[[], Store]] = []
    monkeypatch.setattr("maccabipedia.api.cli.load_store", load)
    monkeypatch.setattr(
        "maccabipedia.api.cli.create_app", lambda given, **_options: handed.append(given)
    )
    monkeypatch.setattr("maccabipedia.api.cli.configure_logging", lambda: None)
    monkeypatch.setattr("uvicorn.run", lambda app, **kwargs: None)
    assert main(["serve", "--data-dir", str(tmp_path)]) == 0
    assert len(loads) == 1  # before the server starts, so bad data stops the command
    assert handed[0]() is loads[0]
    assert handed[0]() is loads[1]
