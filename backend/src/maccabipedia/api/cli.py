"""``mp-api``: serve the read API, or write / check ``backend/openapi.json``."""

import argparse
import sys
from collections.abc import Callable, Sequence
from pathlib import Path

import uvicorn

from maccabipedia.api.app import create_app, spec_text
from maccabipedia.api.logs import configure_logging
from maccabipedia.api.reload import loading_once
from maccabipedia.api.store.store import Store, load_store
from maccabipedia.console import use_utf8_output
from maccabipedia.paths import default_data_dir
from maccabipedia.static_files import CheckError

# uvicorn closes a connection left idle for 5 s by default; the web server's `/api` rewrite keeps
# idle connections with no limit of its own and can send a request on one just being closed:
# `socket hang up` / `ECONNRESET`, a 500 (T56). An hour means the API never closes first.
KEEP_ALIVE_S = 3600


def default_openapi_path() -> Path:
    """``backend/openapi.json``, found from this file's own path."""
    return Path(__file__).resolve().parents[3] / "openapi.json"


def openapi_text() -> str:
    """The spec as committed: UTF-8 text, indent 2, LF, newline at the end."""
    return spec_text(create_app(lambda: load_store(default_data_dir())))


def make_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="mp-api", description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    serve = commands.add_parser("serve", help="serve the API from data/static/")
    serve.add_argument(
        "--data-dir",
        type=Path,
        default=None,
        help="data folder (default: $MP_DATA_DIR, else <repo>/data)",
    )
    serve.add_argument("--host", default="127.0.0.1")
    serve.add_argument("--port", type=int, default=8000)
    serve.add_argument(
        "--docs", action="store_true", help="also serve /docs, /redoc and /openapi.json"
    )
    openapi = commands.add_parser("openapi", help="write backend/openapi.json")
    openapi.add_argument(
        "--check", action="store_true", help="write nothing; exit 1 if the file differs"
    )
    openapi.add_argument(
        "--path", type=Path, default=None, help="spec file (default: backend/openapi.json)"
    )
    return parser


def _openapi(check: bool, path: Path) -> int:
    text = openapi_text()
    if check:
        current = path.read_bytes().decode("utf-8") if path.exists() else None
        if current != text:
            print(f"{path} is out of date: run `uv run mp-api openapi`", file=sys.stderr)
            return 1
        return 0
    path.write_bytes(text.encode("utf-8"))
    return 0


def _loader(data_dir: Path) -> Callable[[], Store]:
    """Loads at once, so bad data stops the command with its lines; the first call hands that store
    over and keeps no hold of it, every later call loads again."""

    def load() -> Store:
        with loading_once():
            return load_store(data_dir)

    ready = [load()]
    return lambda: ready.pop() if ready else load()


def main(argv: Sequence[str] | None = None) -> int:
    use_utf8_output()
    args = make_parser().parse_args(argv)
    try:
        if args.command == "serve":
            data_dir: Path = args.data_dir if args.data_dir is not None else default_data_dir()
            configure_logging()
            uvicorn.run(
                create_app(_loader(data_dir), docs=args.docs, watch=data_dir),
                host=args.host,
                port=args.port,
                timeout_keep_alive=KEEP_ALIVE_S,
                server_header=False,
                headers=[("X-Content-Type-Options", "nosniff")],
                access_log=False,
                log_config=None,
            )
        else:
            path: Path = args.path if args.path is not None else default_openapi_path()
            return _openapi(args.check, path)
    except (CheckError, OSError, ValueError) as error:
        print(error, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
