"""The ``<sport>/officials/<season>.json`` tables: the schema's ``game_officials``.

Only head coaches for now (``CoachMaccabi`` / ``CoachOpponent``, already in the raw games);
referees join later. The opponent's coach is a stub (D37).
"""

from collections.abc import Callable, Sequence
from dataclasses import dataclass

from maccabipedia.dataset.tables.common import Row
from maccabipedia.domain.models import Official
from maccabipedia.text.names import canonical_text

COACH_COLUMNS = (("maccabi", "CoachMaccabi"), ("opponent", "CoachOpponent"))
UNKNOWN_NAMES = {"לא ידוע"}


@dataclass(frozen=True)
class CoachDraft:
    page_id: int
    side: str
    name: str


def coaches(page_id: int, raw_game: Row) -> list[CoachDraft]:
    """The game's known head coaches, Maccabi's first; an unknown coach has no row."""
    found: list[CoachDraft] = []
    for side, column in COACH_COLUMNS:
        value = raw_game.get(column)
        name = canonical_text(value) if isinstance(value, str) else ""
        if name and name not in UNKNOWN_NAMES:
            found.append(CoachDraft(page_id, side, name))
    return found


def rows(
    drafts: Sequence[CoachDraft],
    game_id: Callable[[int], int],
    person_id: Callable[[str, str], int],
) -> list[Official]:
    found = [
        Official(
            game_id=game_id(d.page_id),
            person_id=person_id(d.side, d.name),
            role="head_coach",
            side="maccabi" if d.side == "maccabi" else "opponent",
        )
        for d in drafts
    ]
    return sorted(found, key=lambda row: (row.game_id, row.side != "maccabi"))
