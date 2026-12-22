"""What a build refused or only noted, as rows for ``refusals.txt`` (T12).

The tables report a problem as a text that starts with the row it is about (``<_pageID>: ...``,
``<sport> <_pageID>: ...``, ``<Table> <_pageID> ...``). Reading the page ID out of that text only
fills the report's columns (page, name, table); no decision about what to keep is taken from it.
"""

import re
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path

from maccabipedia.dataset.tables import games
from maccabipedia.dataset.tables.common import RawFile, page_id_of
from maccabipedia.dataset.tables.player_rows import PLAYERS_TABLES
from maccabipedia.domain.enums import Sport

REFUSALS_FILE = "refusals.txt"

_LEADING_ID = re.compile(r"^(?:(?:lookup|football|basketball|volleyball) (\d+):|(\d+)[: ])")
_TABLE_AND_ID = re.compile(r"^([A-Z][A-Za-z_]+) (\d+)[: ]")


@dataclass(frozen=True)
class Refusal:
    """One thing the build left out (``kind`` "refusal") or only noted (``kind`` "warning")."""

    kind: str
    stage: str
    table: str
    page_id: int | None
    page_name: str
    value: str


class Refusals:
    """Turns the problem texts of the stages into ``Refusal`` rows, appended to ``sink``."""

    def __init__(self, raw_files: Sequence[RawFile], sink: list[Refusal]) -> None:
        self.sink = sink
        self.names: dict[int, str] = {}
        self.game_tables: dict[int, str] = {}
        self.sports: dict[int, Sport] = {}
        for raw_file in raw_files:
            is_games = (
                raw_file.season is not None
                and raw_file.table == (games.GAMES_TABLES[raw_file.sport])
            )
            for row in raw_file.rows:
                page_id, name = page_id_of(row), row.get("_pageName")
                if page_id is None:
                    continue
                if isinstance(name, str):
                    self.names.setdefault(page_id, name)
                if is_games:
                    self.game_tables.setdefault(page_id, raw_file.table)
                    self.sports.setdefault(page_id, raw_file.sport)

    def add(self, kind: str, stage: str, table: str, text: str, *, players: bool = False) -> None:
        """One refusal or warning; ``players``: the text is about a game's player rows."""
        page_id: int | None = None
        if match := _LEADING_ID.match(text):
            page_id = int(match.group(1) or match.group(2))
            table = self.game_tables.get(page_id, table)
            stranger = re.search(r"not a (\w+) game", text)
            sport = stranger.group(1) if stranger else None
            if sport is None and page_id in self.sports:
                sport = self.sports[page_id].value
            if players and sport in PLAYERS_TABLES:
                table = PLAYERS_TABLES[sport]
        elif match := _TABLE_AND_ID.match(text):
            table, page_id = match.group(1), int(match.group(2))
        value = " ".join(text.split())
        name = self.names.get(page_id, "") if page_id is not None else ""
        self.sink.append(Refusal(kind, stage, table, page_id, name, value))

    def take(
        self, problems: list[str], stage: str, table: str = "", *, players: bool = False
    ) -> None:
        """Record every problem so far as a refusal and clear the list."""
        for text in problems:
            self.add("refusal", stage, table, text, players=players)
        problems.clear()


def write_refusals(data_dir: Path, refusals: Sequence[Refusal]) -> Path:
    """``<dir>/refusals.txt``: tab-separated, one line per refusal or warning, grouped."""
    ordered = sorted(
        refusals, key=lambda r: (r.kind, r.stage, r.table, r.page_id or 0, r.page_name, r.value)
    )
    lines = ["kind\tstage\ttable\tpage_id\tpage_name\tvalue"]
    for r in ordered:
        page = "" if r.page_id is None else str(r.page_id)
        lines.append(
            "\t".join([r.kind, r.stage, r.table, page, r.page_name.replace("\t", " "), r.value])
        )
    path = data_dir / REFUSALS_FILE
    path.write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
    return path
