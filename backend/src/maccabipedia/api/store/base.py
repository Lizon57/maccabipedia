"""The storage seam (D65): routes depend only on the `Store` protocol.

`RecordStore` is the one implementation of the protocol: a store (static files today, Postgres
later) only answers with rows, and each endpoint is written here once as a row method and one
builder from the page's file. So a new store repeats no page rule.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Protocol

from maccabipedia.api import game, opponent, player, players, season, site, titles
from maccabipedia.api.game import GameRows
from maccabipedia.api.opponent import OpponentRows
from maccabipedia.api.player import PlayerRows
from maccabipedia.api.players import SportPlayers
from maccabipedia.api.schemas.game import GameDetail
from maccabipedia.api.schemas.leaders import LeaderFull, LeaderKindName, LeaderStatName
from maccabipedia.api.schemas.opponent import OpponentPage
from maccabipedia.api.schemas.player import PlayerPage
from maccabipedia.api.schemas.players import (
    CurrentSquad,
    PlayerLeaders,
    PlayerLeadersFull,
    PlayerList,
    PlayerTitles,
)
from maccabipedia.api.schemas.season import SeasonGames, SeasonSummary
from maccabipedia.api.schemas.site import Menu, PageList, SportSummary
from maccabipedia.api.schemas.song import SongList, SongPage
from maccabipedia.api.schemas.titles import TitlesPage
from maccabipedia.api.season import SeasonRows
from maccabipedia.api.site import SportRows
from maccabipedia.api.song import SongIndex
from maccabipedia.domain.enums import Sport


class Store(Protocol):
    """One method per endpoint. `None` means not found (the route answers 404)."""

    def data_version(self) -> str:
        """An opaque marker of the loaded data: compare for equality only."""
        ...

    def sports(self) -> list[SportSummary]: ...

    def menu(self) -> Menu: ...

    def pages(self) -> PageList: ...

    def titles(self) -> TitlesPage: ...

    def seasons(self, sport: Sport) -> list[SeasonSummary]: ...

    def season_games(self, sport: Sport, season_slug: str) -> SeasonGames | None: ...

    def game(self, sport: Sport, game_id: int) -> GameDetail | None: ...

    def opponent(self, sport: Sport, opponent_id: int) -> OpponentPage | None: ...

    def opponent_leaders(
        self,
        sport: Sport,
        opponent_id: int,
        kind: LeaderKindName,
        stat: LeaderStatName,
        name: str | None,
    ) -> LeaderFull | None: ...

    def player(self, player_id: int) -> PlayerPage | None: ...

    def player_list(self, sport: Sport) -> PlayerList: ...

    def current_squad(self, sport: Sport) -> CurrentSquad: ...

    def player_leaders(self, sport: Sport) -> PlayerLeaders: ...

    def player_leaders_full(
        self, sport: Sport, kind: LeaderKindName, stat: LeaderStatName
    ) -> PlayerLeadersFull | None: ...

    def player_titles(self, sport: Sport, *, everyone: bool) -> PlayerTitles: ...

    def song(self, song_id: int) -> SongPage | None: ...

    def songs(self) -> SongList: ...


class RecordStore(ABC):
    """A `Store` built from row methods. A subclass returns rows and nothing else: it never
    imports a response model."""

    @abstractmethod
    def data_version(self) -> str:
        """An opaque marker of the loaded data: compare for equality only."""

    @abstractmethod
    def sport_rows(self, sport: Sport) -> SportRows: ...

    @abstractmethod
    def season_rows(self, sport: Sport, season_slug: str) -> SeasonRows | None:
        """``None`` when the sport has no season of that slug. A season that exists but is not
        listed still has rows: the builder answers `None` for it."""

    @abstractmethod
    def game_rows(self, sport: Sport, game_id: int) -> GameRows | None: ...

    @abstractmethod
    def opponent_rows(self, sport: Sport, opponent_id: int) -> OpponentRows | None:
        """``None`` when no club of this sport has that group ID with a page."""

    @abstractmethod
    def player_rows(self, sport: Sport, player_id: int) -> PlayerRows | None:
        """``None`` when he has no player page in this sport."""

    @abstractmethod
    def sport_players(self, sport: Sport) -> SportPlayers: ...

    @abstractmethod
    def song_index(self) -> SongIndex: ...

    def _all_sports(self) -> list[SportRows]:
        return [self.sport_rows(sport) for sport in Sport]

    def sports(self) -> list[SportSummary]:
        return site.build_sports(self._all_sports())

    def menu(self) -> Menu:
        return site.build_menu(self._all_sports())

    def titles(self) -> TitlesPage:
        return titles.build_titles(self._all_sports())

    def pages(self) -> PageList:
        return site.build_pages(self._all_sports(), self.song_index().ids())

    def seasons(self, sport: Sport) -> list[SeasonSummary]:
        return site.build_seasons(self.sport_rows(sport))

    def season_games(self, sport: Sport, season_slug: str) -> SeasonGames | None:
        rows = self.season_rows(sport, season_slug)
        return None if rows is None else season.build_season(rows)

    def game(self, sport: Sport, game_id: int) -> GameDetail | None:
        rows = self.game_rows(sport, game_id)
        return None if rows is None else game.build_game(rows)

    def opponent(self, sport: Sport, opponent_id: int) -> OpponentPage | None:
        rows = self.opponent_rows(sport, opponent_id)
        return None if rows is None else opponent.build_opponent(rows)

    def opponent_leaders(
        self,
        sport: Sport,
        opponent_id: int,
        kind: LeaderKindName,
        stat: LeaderStatName,
        name: str | None,
    ) -> LeaderFull | None:
        rows = self.opponent_rows(sport, opponent_id)
        return None if rows is None else opponent.build_leader_list(rows, kind, stat, name)

    def player(self, player_id: int) -> PlayerPage | None:
        """A person with a page in two sports is shown in the last of them in `Sport` order."""
        for sport in reversed(Sport):
            rows = self.player_rows(sport, player_id)
            if rows is not None:
                return player.build_page(rows)
        return None

    def player_list(self, sport: Sport) -> PlayerList:
        return players.build_list(self.sport_players(sport))

    def current_squad(self, sport: Sport) -> CurrentSquad:
        return players.build_squad(self.sport_players(sport))

    def player_leaders(self, sport: Sport) -> PlayerLeaders:
        return players.build_leaders(self.sport_players(sport))

    def player_leaders_full(
        self, sport: Sport, kind: LeaderKindName, stat: LeaderStatName
    ) -> PlayerLeadersFull | None:
        return players.build_leaders_full(self.sport_players(sport), kind, stat)

    def player_titles(self, sport: Sport, *, everyone: bool) -> PlayerTitles:
        return players.build_titles(self.sport_players(sport), everyone=everyone)

    def song(self, song_id: int) -> SongPage | None:
        return self.song_index().page(song_id)

    def songs(self) -> SongList:
        return self.song_index().rows()
