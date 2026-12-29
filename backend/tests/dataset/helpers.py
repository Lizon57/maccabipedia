"""Shared by the build tests: a copy of the fixture data, and raw rows added to it."""

import hashlib
import json
import shutil
from collections.abc import Callable, Mapping, Sequence
from pathlib import Path
from typing import Any

from maccabipedia.dataset.tables.common import Lookup
from maccabipedia.domain.appearances import Appearance, Found, appearances
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.known import PAGE_STATS, BoxscoreRows
from maccabipedia.domain.models import Game

FIXTURE_DATA = Path(__file__).parent / "fixtures" / "data"

PLAYERS_TABLE = {
    "football": ("f", "Games_Events"),
    "basketball": ("b", "Basketball_Player_Game_Events_Summary"),
    "volleyball": ("v", "Volleyball_Players_Game_Events"),
}
GAMES_TABLE = {
    "football": "Football_Games",
    "basketball": "Basketball_Games",
    "volleyball": "Volleyball_Games",
}


def copy_fixture(tmp_path: Path) -> Path:
    target = tmp_path / "data"
    shutil.copytree(FIXTURE_DATA, target)
    return target


def found_of(sport: Sport, games: Sequence[Game], boxes: Mapping[int, BoxscoreRows]) -> Found:
    """The appearances a store keeps (`Found`), of hand-made games and their rows."""
    return {game.id: appearances(sport, game, boxes[game.id]) for game in games if game.id in boxes}


def read(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def _dump(value: object) -> str:
    return json.dumps(value, ensure_ascii=False, indent=1) + "\n"


def _write_manifest(cargo: Path, manifest: dict[str, Any]) -> None:
    (cargo / "manifest.json").write_text(_dump(manifest), encoding="utf-8", newline="\n")


def _write_raw_file(
    data_dir: Path,
    path: str,
    table: str,
    sport: str | None,
    season: str | None,
    rows: list[dict[str, Any]],
) -> None:
    """Write a raw file and list it in the raw manifest (replacing an entry of the same path)."""
    cargo = data_dir / "raw" / "cargo"
    text = _dump(rows)
    (cargo / path).parent.mkdir(parents=True, exist_ok=True)
    (cargo / path).write_text(text, encoding="utf-8", newline="\n")
    manifest = read(cargo / "manifest.json")
    manifest["files"] = [f for f in manifest["files"] if f["path"] != path]
    manifest["files"].append(
        {
            "path": path,
            "table": table,
            "sport": sport,
            "season": season,
            "fields": [],
            "query": "fixture",
            "rows": len(rows),
            "sha256": hashlib.sha256(text.encode("utf-8")).hexdigest(),
        }
    )
    _write_manifest(cargo, manifest)


def add_players(data_dir: Path, sport: str, season: str, rows: list[dict[str, Any]]) -> None:
    """Add (or replace) the raw player file of a sport's season and list it in the manifest."""
    prefix, table = PLAYERS_TABLE[sport]
    path = f"players/{prefix}_players/{season.replace('/', '-')}.json"
    _write_raw_file(data_dir, path, table, sport, season, rows)


def add_raw_file(
    data_dir: Path,
    path: str,
    table: str,
    sport: str | None,
    rows: list[dict[str, Any]],
    season: str | None = None,
) -> None:
    """Add (or replace) any raw file (profiles, season pages, the season tables with no sport) and
    list it in the manifest."""
    _write_raw_file(data_dir, path, table, sport, season, rows)


def replace_rows(data_dir: Path, relative: str, rows: list[dict[str, Any]]) -> None:
    """Replace the rows of one listed raw file and keep the manifest's hash and row count right."""
    manifest = read(data_dir / "raw" / "cargo" / "manifest.json")
    entry = next((f for f in manifest["files"] if f["path"] == relative), None)
    if entry is None:
        raise AssertionError(f"{relative} is not in the raw manifest")
    _write_raw_file(data_dir, relative, entry["table"], entry["sport"], entry["season"], rows)


def edit_file(
    data_dir: Path, relative: str, change: Callable[[list[dict[str, Any]]], None]
) -> None:
    """Load a raw file, let ``change(rows)`` edit it in place, and write it back."""
    rows = read(data_dir / "raw" / "cargo" / relative)
    change(rows)
    replace_rows(data_dir, relative, rows)


def edit_raw(data_dir: Path, table: str, page_id: int, **changes: Any) -> None:
    """Change one raw row of a Cargo table (found by ``_pageID``) and keep the manifest right."""
    cargo = data_dir / "raw" / "cargo"
    manifest = read(cargo / "manifest.json")
    for entry in manifest["files"]:
        if entry["table"] != table:
            continue
        rows = read(cargo / entry["path"])
        for row in rows:
            if row["_pageID"] == page_id:
                row.update(changes)
                replace_rows(data_dir, entry["path"], rows)
                return
    raise AssertionError(f"no row {page_id} in {table}")


def edit_game(data_dir: Path, sport: str, page_id: int, **changes: Any) -> None:
    """Change one raw game row and keep the manifest's hash right."""
    edit_raw(data_dir, GAMES_TABLE[sport], page_id, **changes)


def read_static(data_dir: Path, relative: str) -> Any:
    return read(data_dir / "static" / relative)


def games(data_dir: Path, sport: str) -> dict[int, dict[str, Any]]:
    """Every built game of a sport by ``wiki_page_id``."""
    found: dict[int, dict[str, Any]] = {}
    for path in sorted((data_dir / "static" / sport / "games").glob("*.json")):
        for game in read(path):
            found[game["wiki_page_id"]] = game
    return found


def game_id(data_dir: Path, page_id: int) -> int:
    """The registry ID of the game of a wiki page (after a build)."""
    return int(read(data_dir / "ids.json")[f"game:wiki:{page_id}"])


def rows_of(rows: list[dict[str, Any]], game: int) -> list[dict[str, Any]]:
    return [row for row in rows if row["game_id"] == game]


def profile_row(page_name: str, page_id: int, **columns: Any) -> dict[str, Any]:
    """A raw profile row (`Profiles`, `Basketball_Players`, `Volleyball_Players`)."""
    return {
        "MainPosition": None,
        "HomePlayer": None,
        "RootedPlayer": None,
        "ForeignPlayer": None,
        "FullForeignName": None,
        "DoB": None,
        "DoB__precision": None,
        "DoD": None,
        "DoD__precision": None,
        "BornPlaceCity": None,
        "BornPlaceCountry": None,
        "Height": None,
        "PreferFoot": None,
        **columns,
        "_pageName": page_name,
        "_pageID": page_id,
    }


def season_page_row(sport: str, season: str, page_id: int, text: str) -> dict[str, Any]:
    prefix = {"basketball": "כדורסל:", "volleyball": "כדורעף:"}[sport]
    return {"_pageID": page_id, "_pageName": f"{prefix}עונת {season}", "wikitext": text}


def entry_row(
    season: str,
    competition: str,
    result: str | None = "זכיה",
    page: str | None = None,
    page_id: int = 1487,
) -> dict[str, Any]:
    """A raw achievements row; the page defaults to the season's page."""
    return {
        "Season": season,
        "Competition": competition,
        "Achievement": result,
        "_pageName": page if page is not None else f"עונת {season}",
        "_pageID": page_id,
    }


def make_game(**overrides: object) -> Game:
    """A built ``Game`` (football defaults), any field overridden by keyword."""
    fields: dict[str, object] = {
        "id": 1,
        "season_id": 1,
        "played_on": "1977-01-01",
        "kickoff": None,
        "competition_id": 1,
        "fixture": None,
        "opponent_id": 1,
        "home_away": 1,
        "venue_id": None,
        "crowd": None,
        "score_maccabi": None,
        "score_opponent": None,
        "penalties": None,
        "awarded": None,
        "awarded_maccabi": None,
        "awarded_opponent": None,
        "won_title": False,
        "wiki_page_id": 1,
        "wiki_page_name": "x",
    }
    fields.update(overrides)
    return Game.model_validate_json(json.dumps(fields))


def appearance(**fields: Any) -> Appearance:
    """An ``Appearance`` of a man who only took part, any field overridden by keyword."""
    values: dict[str, Any] = {
        "took_part": True,
        "started": False,
        "captain": False,
        "clean_sheet": False,
        "numbers": (),
        "goals": 0,
        "penalties": 0,
        "assists": 0,
        "yellow": 0,
        "red": 0,
        "points": None,
        "stats": dict.fromkeys(PAGE_STATS, 0),
        "recorded": frozenset(),
    }
    return Appearance(**{**values, **fields})


def competition_lookup(*names: str, official: int = 1) -> Lookup:
    return Lookup(
        [
            {
                "OriginalName": name,
                "CurrentName": None,
                "League": 1,
                "International": 0,
                "Trophy": 0,
                "Official": official,
                "_pageID": 1,
            }
            for name in names
        ]
    )


def lookup_rows(*rows: dict[str, Any]) -> Lookup:
    return Lookup(list(rows))


def competition_row(name: str, **flags: Any) -> dict[str, Any]:
    base = {"League": 0, "Trophy": 1, "International": 0, "Official": 1}
    return {"OriginalName": name, "CurrentName": None, "_pageID": 77} | base | flags
