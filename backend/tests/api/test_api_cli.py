"""mp-api argument parsing and `openapi` / `openapi --check` (on temp files only)."""

from pathlib import Path
from typing import Any

import pytest

from maccabipedia.api.cli import KEEP_ALIVE_S, main, make_parser, openapi_text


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
    monkeypatch.setattr("maccabipedia.api.cli.StaticStore.load", lambda _data_dir: object())
    monkeypatch.setattr("maccabipedia.api.cli.create_app", lambda _store, *, docs: "app")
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
    monkeypatch.setattr("maccabipedia.api.cli.StaticStore.load", lambda _data_dir: object())

    def fake_create_app(_store: object, *, docs: bool) -> str:
        made.append(docs)
        return "app"

    monkeypatch.setattr("maccabipedia.api.cli.create_app", fake_create_app)
    monkeypatch.setattr("maccabipedia.api.cli.configure_logging", lambda: None)
    monkeypatch.setattr("uvicorn.run", lambda app, **kwargs: None)
    assert main(["serve", "--data-dir", str(tmp_path)]) == 0
    assert main(["serve", "--data-dir", str(tmp_path), "--docs"]) == 0
    assert made == [False, True]
