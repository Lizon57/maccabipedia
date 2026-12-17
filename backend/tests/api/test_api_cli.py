"""mp-api argument parsing and `openapi` / `openapi --check` (on temp files only)."""

from pathlib import Path

import pytest

from maccabipedia.api.cli import default_openapi_path, main, make_parser, openapi_text


def test_serve_defaults() -> None:
    args = make_parser().parse_args(["serve"])
    assert (args.command, args.host, args.port, args.data_dir) == ("serve", "127.0.0.1", 8000, None)


def test_serve_options() -> None:
    args = make_parser().parse_args(
        ["serve", "--data-dir", "x", "--host", "0.0.0.0", "--port", "9000"]
    )
    assert (args.data_dir, args.host, args.port) == (Path("x"), "0.0.0.0", 9000)


def test_command_is_required() -> None:
    with pytest.raises(SystemExit):
        make_parser().parse_args([])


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


def test_default_openapi_path_is_backend_openapi_json() -> None:
    assert default_openapi_path().name == "openapi.json"
    assert default_openapi_path().parent.name == "backend"
