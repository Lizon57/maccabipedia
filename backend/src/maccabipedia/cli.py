"""``mp-data``: export the Cargo snapshot, build the static JSON, check it."""

import argparse
import sys
from collections.abc import Sequence
from pathlib import Path

from maccabipedia.cargo import snapshot, sources
from maccabipedia.cargo.client import CargoError
from maccabipedia.console import use_utf8_output
from maccabipedia.dataset import build, validate
from maccabipedia.dataset.report import BuildError
from maccabipedia.paths import default_data_dir, repo_data_dir
from maccabipedia.static_files import CheckError


def refuse_inside_repo(data_dir: Path, what: str) -> None:
    """Stop a command that must never write inside the repo (``data/`` or any other folder)."""
    repo = repo_data_dir().resolve().parent
    resolved = data_dir.resolve()
    if resolved == repo or repo in resolved.parents:
        raise ValueError(f"{what} never runs inside the repo ({repo}); use --data-dir outside it")


def make_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="mp-data", description=__doc__)
    parser.add_argument(
        "--data-dir",
        type=Path,
        default=None,
        help="data folder (default: $MP_DATA_DIR, else <repo>/data)",
    )
    commands = parser.add_subparsers(dest="command", required=True)
    export = commands.add_parser(
        "export",
        help="fetch the raw Cargo snapshot: every season on the wiki",
        description="Fetch the raw Cargo snapshot. A later run fetches a season's files again "
        "only when a page in them changed or its row count did (every other file is always asked "
        "for). It cannot see an edited template that changes many pages' rows: use --refresh.",
    )
    export.add_argument("--refresh", action="store_true", help="fetch every file again")
    export.add_argument(
        "--only",
        choices=sources.only_names(),
        help=sources.only_help(),
    )
    export.add_argument(
        "--accept-fall",
        action="store_true",
        help="let a short answer from the wiki through: fewer games or titles than the last "
        "export, or a file with fewer rows (a table being rebuilt would look the same: check the "
        "wiki first)",
    )
    build_command = commands.add_parser("build", help="raw snapshot -> static JSON, then check")
    build_command.add_argument(
        "--dry-run",
        action="store_true",
        help="list every refusal in one pass (writes refusals.txt; needs --data-dir "
        "outside the repo); exits 1 if there is any",
    )
    build_command.add_argument(
        "--accept-fall",
        action="store_true",
        help="let a fall through: a game, a season or a season's lineups lost against the last "
        "build, or more than half of the seasons with captains, staff or tables (a renamed wiki "
        "template parameter would look the same: check the wiki first)",
    )
    commands.add_parser("check", help="validate data/static/")
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    use_utf8_output()
    args = make_parser().parse_args(argv)
    data_dir: Path = args.data_dir if args.data_dir is not None else default_data_dir()
    try:
        if args.command == "export":
            if args.only is not None and args.refresh:
                raise ValueError("--only and --refresh do not go together")
            if args.only is not None:
                snapshot.run_only(data_dir, args.only, accept_fall=args.accept_fall)
            else:
                snapshot.run(data_dir, args.refresh, accept_fall=args.accept_fall)
        elif args.command == "build":
            if args.dry_run:
                refuse_inside_repo(data_dir, "build --dry-run")
            build.run(data_dir, args.dry_run, args.accept_fall)
        else:
            validate.run(data_dir)
    except (CargoError, BuildError, CheckError, OSError, ValueError) as error:
        print(error, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
