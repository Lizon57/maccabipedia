"""The ``football/events/<season>.json`` tables: goals, assists, cards, substitutions."""

from collections.abc import Callable, Sequence

from maccabipedia.dataset.tables.player_rows import EventDraft
from maccabipedia.domain.models import FootballEvent


def rows(drafts: Sequence[EventDraft], game_id: Callable[[int], int]) -> list[FootballEvent]:
    """In the wiki's order inside a game (the minute decides nothing here)."""
    found = [
        FootballEvent(
            game_id=game_id(draft.page_id),
            line=draft.line,
            event=draft.event,
            how=draft.how,
            minute=draft.minute,
        )
        for draft in drafts
    ]
    return sorted(found, key=lambda row: row.game_id)  # stable: the wiki's order inside a game
