"""Shared by the build tests: a copy of the fixture data, and raw rows added to it."""

import hashlib
import json
import shutil
from pathlib import Path
from typing import Any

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


def _dump(value: object) -> str:
    return json.dumps(value, ensure_ascii=False, indent=1) + "\n"


def _write_manifest(cargo: Path, manifest: dict[str, Any]) -> None:
    (cargo / "manifest.json").write_text(_dump(manifest), encoding="utf-8", newline="\n")


def add_players(data_dir: Path, sport: str, season: str, rows: list[dict[str, Any]]) -> None:
    """Add (or replace) the raw player file of a sport's season and list it in the manifest."""
    prefix, table = PLAYERS_TABLE[sport]
    cargo = data_dir / "raw" / "cargo"
    path = f"players/{prefix}_players/{season.replace('/', '-')}.json"
    text = _dump(rows)
    (cargo / path).parent.mkdir(parents=True, exist_ok=True)
    (cargo / path).write_text(text, encoding="utf-8", newline="\n")
    manifest = json.loads((cargo / "manifest.json").read_text(encoding="utf-8"))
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


def edit_game(data_dir: Path, sport: str, page_id: int, **changes: Any) -> None:
    """Change one raw game row and keep the manifest's hash right."""
    cargo = data_dir / "raw" / "cargo"
    manifest = json.loads((cargo / "manifest.json").read_text(encoding="utf-8"))
    for entry in manifest["files"]:
        if entry["table"] != GAMES_TABLE[sport]:
            continue
        path = cargo / entry["path"]
        rows = json.loads(path.read_text(encoding="utf-8"))
        for row in rows:
            if row["_pageID"] == page_id:
                row.update(changes)
                text = _dump(rows)
                path.write_text(text, encoding="utf-8", newline="\n")
                entry["sha256"] = hashlib.sha256(text.encode("utf-8")).hexdigest()
                _write_manifest(cargo, manifest)
                return
    raise AssertionError(f"no {sport} game {page_id}")


def read_static(data_dir: Path, relative: str) -> Any:
    return json.loads((data_dir / "static" / relative).read_text(encoding="utf-8"))


def game_id(data_dir: Path, page_id: int) -> int:
    """The registry ID of the game of a wiki page (after a build)."""
    ids = json.loads((data_dir / "ids.json").read_text(encoding="utf-8"))
    return int(ids[f"game:wiki:{page_id}"])


def rows_of(rows: list[dict[str, Any]], game: int) -> list[dict[str, Any]]:
    return [row for row in rows if row["game_id"] == game]


def add_raw_file(
    data_dir: Path,
    path: str,
    table: str,
    sport: str,
    rows: list[dict[str, Any]],
    season: str | None = None,
) -> None:
    """Add (or replace) any raw file (profiles, season pages) and list it in the manifest."""
    cargo = data_dir / "raw" / "cargo"
    text = _dump(rows)
    (cargo / path).parent.mkdir(parents=True, exist_ok=True)
    (cargo / path).write_text(text, encoding="utf-8", newline="\n")
    manifest = json.loads((cargo / "manifest.json").read_text(encoding="utf-8"))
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


def profile_row(page_name: str, page_id: int, **columns: Any) -> dict[str, Any]:
    """A raw profile row (`Profiles`, `Basketball_Players`, `Volleyball_Players`)."""
    return {
        "MainPosition": None,
        "HomePlayer": None,
        "RootedPlayer": None,
        "ForeignPlayer": None,
        **columns,
        "_pageName": page_name,
        "_pageID": page_id,
    }


def season_page_row(sport: str, season: str, page_id: int, text: str) -> dict[str, Any]:
    prefix = {"basketball": "כדורסל:", "volleyball": "כדורעף:"}[sport]
    return {"_pageID": page_id, "_pageName": f"{prefix}עונת {season}", "wikitext": text}
