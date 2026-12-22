"""The ``basketball|volleyball/player_lines/<season>.json`` tables: stat lines as stored."""

from collections.abc import Callable, Sequence

from maccabipedia.dataset.tables.player_rows import StatDraft
from maccabipedia.domain.models import BasketballLine, VolleyballLine


def basketball_rows(
    drafts: Sequence[StatDraft], game_id: Callable[[int], int]
) -> list[BasketballLine]:
    found = [BasketballLine(game_id=game_id(d.page_id), line=d.line, **d.values) for d in drafts]
    return sorted(found, key=lambda row: (row.game_id, row.line))


def volleyball_rows(
    drafts: Sequence[StatDraft], game_id: Callable[[int], int]
) -> list[VolleyballLine]:
    found = [
        VolleyballLine(game_id=game_id(d.page_id), line=d.line, points=d.values["points"])
        for d in drafts
    ]
    return sorted(found, key=lambda row: (row.game_id, row.line))
