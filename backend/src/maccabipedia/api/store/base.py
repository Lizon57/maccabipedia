"""The storage seam (D65): routes depend only on this protocol."""

from __future__ import annotations

from typing import Protocol

from maccabipedia.api.schemas import (
    GameDetail,
    Menu,
    PageList,
    PlayerPage,
    SeasonGames,
    SeasonSummary,
    SongPage,
    SportSummary,
)
from maccabipedia.domain.enums import Sport


class Store(Protocol):
    """One method per endpoint. `None` means not found (the route answers 404)."""

    def data_version(self) -> str:
        """An opaque marker of the loaded data: compare for equality only."""
        ...

    def sports(self) -> list[SportSummary]: ...

    def menu(self) -> Menu: ...

    def pages(self) -> PageList: ...

    def seasons(self, sport: Sport) -> list[SeasonSummary]: ...

    def season_games(self, sport: Sport, season_slug: str) -> SeasonGames | None: ...

    def game(self, sport: Sport, game_id: int) -> GameDetail | None: ...

    def player(self, player_id: int) -> PlayerPage | None: ...

    def song(self, song_id: int) -> SongPage | None: ...
