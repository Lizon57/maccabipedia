"""``mp-data``: export the Cargo snapshot, build the static JSON, check it."""

import argparse
import sys
from collections.abc import Sequence
from pathlib import Path

from maccabipedia.cargo import snapshot
from maccabipedia.cargo.client import CargoError
from maccabipedia.dataset import build, validate
from maccabipedia.dataset.build import BuildError
from maccabipedia.dataset.validate import CheckError


def default_data_dir() -> Path:
    """``<repo>/data``, found from this file's own path (backend/src/maccabipedia/cli.py)."""
    return Path(__file__).resolve().parents[3] / "data"


def refuse_inside_repo(data_dir: Path, what: str) -> None:
    """Stop a command that must never write inside the repo (``data/`` or any other folder)."""
    repo = default_data_dir().resolve().parent
    resolved = data_dir.resolve()
    if resolved == repo or repo in resolved.parents:
        raise ValueError(f"{what} never runs inside the repo ({repo}); use --data-dir outside it")


def make_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="mp-data", description=__doc__)
    parser.add_argument(
        "--data-dir", type=Path, default=None, help="data folder (default: <repo>/data)"
    )
    commands = parser.add_subparsers(dest="command", required=True)
    export = commands.add_parser("export", help="fetch the raw Cargo snapshot")
    export.add_argument("--refresh", action="store_true", help="fetch every file again")
    export.add_argument(
        "--seasons",
        choices=snapshot.SCOPES,
        default="slice",
        help="slice: the seasons in config.py (default); all: every season on the wiki "
        "(needs --data-dir outside the repo)",
    )
    build_command = commands.add_parser("build", help="raw snapshot -> static JSON, then check")
    build_command.add_argument(
        "--dry-run",
        action="store_true",
        help="list every refusal in one pass (writes refusals.txt; needs --data-dir "
        "outside the repo); exits 1 if there is any",
    )
    commands.add_parser("check", help="validate data/static/")
    return parser


def use_utf8_output() -> None:
    """Make stdout and stderr UTF-8: the warnings and errors hold Hebrew, and a Windows
    console or pipe may be cp1252. A stream with no `reconfigure` is left as it is."""
    for stream in (sys.stdout, sys.stderr):
        reconfigure = getattr(stream, "reconfigure", None)
        if callable(reconfigure):
            reconfigure(encoding="utf-8", errors="replace")


def main(argv: Sequence[str] | None = None) -> int:
    use_utf8_output()
    args = make_parser().parse_args(argv)
    data_dir: Path = args.data_dir if args.data_dir is not None else default_data_dir()
    try:
        if args.command == "export":
            if args.seasons == "all":
                refuse_inside_repo(data_dir, "export --seasons all")
            snapshot.run(data_dir, args.refresh, seasons=args.seasons)
        elif args.command == "build":
            if args.dry_run:
                refuse_inside_repo(data_dir, "build --dry-run")
            build.run(data_dir, args.dry_run)
        else:
            validate.run(data_dir)
    except (CargoError, BuildError, CheckError, OSError, ValueError) as error:
        print(error, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
