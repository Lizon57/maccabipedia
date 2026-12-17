"""The storage seam (D65): routes depend only on this protocol."""

from __future__ import annotations

from typing import Protocol

from maccabipedia.api.schemas import GameDetail, SeasonGames, SeasonSummary, SportSummary
from maccabipedia.dataset.enums import Sport


class Store(Protocol):
    """One method per endpoint. `None` means not found (the route answers 404)."""

    def sports(self) -> list[SportSummary]: ...

    def seasons(self, sport: Sport) -> list[SeasonSummary]: ...

    def season_games(self, sport: Sport, season_slug: str) -> SeasonGames | None: ...

    def game(self, sport: Sport, game_id: int) -> GameDetail | None: ...
