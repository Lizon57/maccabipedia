"""The read endpoints: thin, one store call each; `None` becomes a 404 (no logic here)."""

import re
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Path, Request

from maccabipedia.api.answers import Loaded
from maccabipedia.api.schemas.common import SEASON_SLUG_PATTERN, GameList
from maccabipedia.api.schemas.game import GameDetail
from maccabipedia.api.schemas.leaders import LeaderFull, LeaderKindName
from maccabipedia.api.schemas.opponent import OpponentList, OpponentPage
from maccabipedia.api.schemas.player import PlayerPage
from maccabipedia.api.schemas.players import (
    CurrentSquad,
    PlayerLeaders,
    PlayerLeadersFull,
    PlayerList,
    PlayerTitles,
)
from maccabipedia.api.schemas.season import SeasonGames, SeasonSummary
from maccabipedia.api.schemas.site import ErrorResponse, Health, Menu, PageList, SportSummary
from maccabipedia.api.schemas.song import SongList, SongPage
from maccabipedia.api.schemas.titles import TitlesPage
from maccabipedia.api.schemas.venue import VenueList
from maccabipedia.api.store.store import Store
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.leaders import LeaderStatName

_ID = re.compile(r"0|[1-9][0-9]*")


def _one_address(request: Request) -> None:
    """One answer has one address (T124), else junk addresses fill the kept answers: a 404, as for
    an unknown path value, for a query name the route does not declare or one given twice, and for
    an ID spelled any other way than its plain digits (`0593`, `+593`, `593.0`)."""
    declared = {param.alias for param in request.scope["route"].dependant.query_params}
    names = [name for name, _ in request.query_params.multi_items()]
    other_spelling = any(
        name.endswith("_id") and _ID.fullmatch(value) is None
        for name, value in request.path_params.items()
    )
    if other_spelling or len(set(names)) != len(names) or not declared.issuperset(names):
        raise HTTPException(status_code=404, detail="Not Found")


router = APIRouter(prefix="/api", dependencies=[Depends(_one_address)])


def get_store(request: Request) -> Store:
    """The dependency every route uses: the store of the data this request began with."""
    loaded: Loaded = request.state.loaded
    return loaded.store


StoreDep = Annotated[Store, Depends(get_store)]
NOT_FOUND: dict[int | str, dict[str, Any]] = {404: {"model": ErrorResponse}}


@router.get("/health", response_model=Health)
def health(request: Request, store: StoreDep) -> Health:
    return Health(
        status="ok",
        data_version=store.data_version(),
        openapi_sha256=request.app.state.openapi_sha256,
    )


@router.get("/sports", response_model=list[SportSummary])
def list_sports(store: StoreDep) -> list[SportSummary]:
    return store.sports()


@router.get("/menu", response_model=Menu)
def get_menu(store: StoreDep) -> Menu:
    return store.menu()


@router.get("/titles", response_model=TitlesPage)
def get_titles(store: StoreDep) -> TitlesPage:
    return store.titles()


@router.get("/pages", response_model=PageList)
def list_pages(store: StoreDep) -> PageList:
    return store.pages()


@router.get("/sports/{sport}/seasons", response_model=list[SeasonSummary], responses=NOT_FOUND)
def list_seasons(sport: Sport, store: StoreDep) -> list[SeasonSummary]:
    return store.seasons(sport)


@router.get(
    "/sports/{sport}/seasons/{season}",
    response_model=SeasonGames,
    responses=NOT_FOUND,
)
def get_season_games(
    sport: Sport,
    season: Annotated[str, Path(pattern=SEASON_SLUG_PATTERN)],
    store: StoreDep,
) -> SeasonGames:
    found = store.season_games(sport, season)
    if found is None:
        raise HTTPException(status_code=404, detail="Not Found")
    return found


@router.get("/sports/{sport}/games/{game_id}", response_model=GameDetail, responses=NOT_FOUND)
def get_game(sport: Sport, game_id: int, store: StoreDep) -> GameDetail:
    found = store.game(sport, game_id)
    if found is None:
        raise HTTPException(status_code=404, detail="Not Found")
    return found


@router.get("/sports/{sport}/opponents", response_model=OpponentList, responses=NOT_FOUND)
def list_opponents(sport: Sport, store: StoreDep) -> OpponentList:
    return store.opponents(sport)


@router.get(
    "/sports/{sport}/opponents/{opponent_id}", response_model=OpponentPage, responses=NOT_FOUND
)
def get_opponent(sport: Sport, opponent_id: int, store: StoreDep) -> OpponentPage:
    found = store.opponent(sport, opponent_id)
    if found is None:
        raise HTTPException(status_code=404, detail="Not Found")
    return found


@router.get(
    "/sports/{sport}/opponents/{opponent_id}/games", response_model=GameList, responses=NOT_FOUND
)
def get_opponent_games(sport: Sport, opponent_id: int, store: StoreDep) -> GameList:
    found = store.opponent_games(sport, opponent_id)
    if found is None:
        raise HTTPException(status_code=404, detail="Not Found")
    return found


@router.get(
    "/sports/{sport}/opponents/{opponent_id}/leaders/{kind}/{stat}",
    response_model=LeaderFull,
    responses=NOT_FOUND,
)
def get_opponent_leaders(
    sport: Sport,
    opponent_id: int,
    kind: LeaderKindName,
    stat: LeaderStatName,
    store: StoreDep,
    name: str | None = None,
) -> LeaderFull:
    """`name`: one of the club's names (a view of its page); without it, the whole club. A query,
    so no Hebrew stands in a path, and queries are never logged (D148)."""
    found = store.opponent_leaders(sport, opponent_id, kind, stat, name)
    if found is None:
        raise HTTPException(status_code=404, detail="Not Found")
    return found


@router.get("/sports/{sport}/venues", response_model=VenueList, responses=NOT_FOUND)
def list_venues(sport: Sport, store: StoreDep) -> VenueList:
    return store.venues(sport)


@router.get("/sports/{sport}/players", response_model=PlayerList, responses=NOT_FOUND)
def list_players(sport: Sport, store: StoreDep) -> PlayerList:
    return store.player_list(sport)


@router.get("/sports/{sport}/players/squad", response_model=CurrentSquad, responses=NOT_FOUND)
def get_current_squad(sport: Sport, store: StoreDep) -> CurrentSquad:
    return store.current_squad(sport)


@router.get("/sports/{sport}/players/leaders", response_model=PlayerLeaders, responses=NOT_FOUND)
def get_player_leaders(sport: Sport, store: StoreDep) -> PlayerLeaders:
    return store.player_leaders(sport)


@router.get(
    "/sports/{sport}/players/leaders/{kind}/{stat}",
    response_model=PlayerLeadersFull,
    responses=NOT_FOUND,
)
def get_player_leaders_full(
    sport: Sport, kind: LeaderKindName, stat: LeaderStatName, store: StoreDep
) -> PlayerLeadersFull:
    found = store.player_leaders_full(sport, kind, stat)
    if found is None:
        raise HTTPException(status_code=404, detail="Not Found")
    return found


@router.get("/sports/{sport}/players/titles", response_model=PlayerTitles, responses=NOT_FOUND)
def get_player_titles(sport: Sport, store: StoreDep) -> PlayerTitles:
    """The first 5, for the players portal and the trophy cabinet (T93)."""
    return store.player_titles(sport, everyone=False)


@router.get("/sports/{sport}/players/titles/all", response_model=PlayerTitles, responses=NOT_FOUND)
def get_player_titles_all(sport: Sport, store: StoreDep) -> PlayerTitles:
    return store.player_titles(sport, everyone=True)


@router.get("/players/{player_id}", response_model=PlayerPage, responses=NOT_FOUND)
def get_player(player_id: int, store: StoreDep) -> PlayerPage:
    found = store.player(player_id)
    if found is None:
        raise HTTPException(status_code=404, detail="Not Found")
    return found


@router.get("/songs", response_model=SongList)
def list_songs(store: StoreDep) -> SongList:
    return store.songs()


@router.get("/songs/{song_id}", response_model=SongPage, responses=NOT_FOUND)
def get_song(song_id: int, store: StoreDep) -> SongPage:
    found = store.song(song_id)
    if found is None:
        raise HTTPException(status_code=404, detail="Not Found")
    return found
