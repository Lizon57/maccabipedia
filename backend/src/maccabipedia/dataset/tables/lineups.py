"""The ``<sport>/lineups/<season>.json`` tables: the same columns in every sport (D60)."""

from collections.abc import Callable, Sequence

from maccabipedia.dataset.tables.player_rows import PlayerDraft
from maccabipedia.domain.models import Lineup


def rows(
    drafts: Sequence[PlayerDraft],
    game_id: Callable[[int], int],
    person_id: Callable[[str, str], int],
) -> list[Lineup]:
    found = [
        Lineup(
            game_id=game_id(draft.page_id),
            line=draft.line,
            side="maccabi" if draft.side == "maccabi" else "opponent",
            person_id=person_id(draft.side, draft.name),
            number=draft.number,
            starter=draft.starter,
            captain=draft.captain,
            goalkeeper=draft.goalkeeper,
            played=draft.played,
        )
        for draft in drafts
    ]
    return sorted(found, key=lambda row: (row.game_id, row.line))
