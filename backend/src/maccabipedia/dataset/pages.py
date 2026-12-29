"""What a build does to the site's addresses (T132): the pages of the data it replaces that are
gone (a dead link once the site is public) and the new IDs it gave."""

import json
from collections.abc import Mapping
from pathlib import Path
from typing import Any

from maccabipedia.domain.enums import Sport
from maccabipedia.domain.season_slug import season_slug
from maccabipedia.tables import ACHIEVEMENTS, GAMES, PEOPLE, SEASONS, SONGS, TEAMS, table_path

NEW_IDS_SHOWN = 20  # of each kind


def _rows(path: Path) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = json.loads(path.read_text(encoding="utf-8"))
    return rows


def _pages(static: Path) -> dict[str, str]:
    """Address (as `frontend/src/lib/routes.ts` writes it) -> what is there."""
    found: dict[str, str] = {}
    for person in _rows(table_path(static, PEOPLE)):
        if not person["is_stub"]:
            found[f"/players/{person['id']}"] = f"player {person['name']}"
    labels = {season["id"]: season["label"] for season in _rows(table_path(static, SEASONS))}
    for sport in Sport:
        for team in _rows(table_path(static, TEAMS, sport)):  # one page per club
            found[f"/{sport.value}/opponents/{team['group_id']}"] = f"club {team['group_name']}"
        games = [
            game
            for path in sorted((static / sport.value / GAMES.name).glob("*.json"))
            for game in _rows(path)
        ]
        titles = _rows(table_path(static, ACHIEVEMENTS, sport))
        for season_id in sorted({row["season_id"] for row in (*games, *titles)}):
            label = labels[season_id]
            found[f"/{sport.value}/seasons/{season_slug(label)}"] = f"season {label}"
        for song in _rows(table_path(static, SONGS, sport)):
            found[f"/songs/{song['id']}"] = f"song {song['name']}"
        for game in games:
            found[f"/{sport.value}/games/{game['id']}"] = f"game {game['wiki_page_name']}"
    return found


def gone_lines(old: Path, new: Path) -> list[str]:
    """The pages of ``old`` that ``new`` does not have, one line each."""
    if not old.exists():
        return ["pages gone: no earlier data to compare with"]
    try:
        before = _pages(old)
    except (OSError, ValueError, KeyError, TypeError) as error:
        return [f"pages gone: the earlier data cannot be read ({error}): nothing to compare"]
    try:
        now = _pages(new)  # a dry run goes on after a failed check
    except (OSError, ValueError, KeyError, TypeError) as error:
        return [f"pages gone: the new data cannot be read ({error!r}): nothing to compare"]
    gone = [f"  {address}: {what}" for address, what in before.items() if address not in now]
    return [f"pages gone: {len(gone) or 'none'}", *gone]


def new_id_lines(added: Mapping[str, int]) -> list[str]:
    """The IDs this build gave, a line per kind (`game`, `person`, `stub` ...)."""
    kinds: dict[str, list[str]] = {}
    for key, number in added.items():
        kind, _, rest = key.partition(":")
        kinds.setdefault(kind, []).append(f"{number} {rest}")
    lines = [f"new IDs: {len(added) or 'none'}"]
    for kind, shown in sorted(kinds.items()):
        more = len(shown) - NEW_IDS_SHOWN
        tail = f", and {more} more" if more > 0 else ""
        lines.append(f"  {kind} ({len(shown)}): {', '.join(shown[:NEW_IDS_SHOWN])}{tail}")
    return lines
