"""The read endpoints: thin, one store call each; `None` becomes a 404 (no logic here)."""

import re
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Request
from fastapi.dependencies.models import Dependant

from maccabipedia.api.answers import Loaded
from maccabipedia.api.pages.players import PlayerFilter
from maccabipedia.api.schemas.coach import CoachPage
from maccabipedia.api.schemas.common import (
    SEASON_SLUG_PATTERN,
    CompetitionKindName,
    GameList,
    HomeAwayName,
    OriginName,
    ResultName,
)
from maccabipedia.api.schemas.competition import CompetitionList, CompetitionPage
from maccabipedia.api.schemas.game import GameDetail
from maccabipedia.api.schemas.leaders import LeaderFull, LeaderKindName
from maccabipedia.api.schemas.library import LibraryList, LibraryPage
from maccabipedia.api.schemas.opponent import OpponentList, OpponentPage
from maccabipedia.api.schemas.player import PlayerPage
from maccabipedia.api.schemas.players import (
    CurrentSquad,
    PerName,
    PlayerLeaders,
    PlayerLeadersFull,
    PlayerList,
    PlayerTitles,
    PositionFilterName,
    TitleFilterName,
)
from maccabipedia.api.schemas.search import (
    GameChoices,
    GameSearch,
    LongFilterName,
    MarginName,
    OfficialName,
    SearchQuery,
    SortName,
    StageName,
)
from maccabipedia.api.schemas.season import SeasonGames, SeasonSummary
from maccabipedia.api.schemas.site import ErrorResponse, Health, PageList, SportSummary
from maccabipedia.api.schemas.song import SongList, SongPage
from maccabipedia.api.schemas.tickets import TicketList
from maccabipedia.api.schemas.titles import TitlesPage
from maccabipedia.api.schemas.venue import VenueList, VenuePage
from maccabipedia.api.store.store import Store
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.leaders import LeaderStatName

_ID = re.compile(r"0|[1-9][0-9]*")
# The query values that are numbers: one spelling each, as an ID in the path.
_NUMBERS = frozenset({"opponent", "competition", "venue", "coach", "decade", "limit"})


def _query_names(dependant: Dependant) -> set[str]:
    """The query names a route takes, those of its dependencies too."""
    own = {param.alias for param in dependant.query_params}
    return own.union(*(_query_names(each) for each in dependant.dependencies))


def _one_address(request: Request) -> None:
    """One answer has one address (T124), else junk addresses fill the kept answers: a 404, as for
    an unknown path value, for a query name the route does not declare or one given twice, and for
    an ID or a number spelled any other way than its plain digits (`0593`, `+593`, `593.0`)."""
    declared = _query_names(request.scope["route"].dependant)
    given = request.query_params.multi_items()
    names = [name for name, _ in given]
    other_spelling = any(
        name.endswith("_id") and _ID.fullmatch(value) is None
        for name, value in request.path_params.items()
    ) or any(name in _NUMBERS and _ID.fullmatch(value) is None for name, value in given)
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


def _search_query(
    opponent: int | None = None,
    competition: int | None = None,
    kind: CompetitionKindName | None = None,
    stage: StageName | None = None,
    place: HomeAwayName | None = None,
    result: ResultName | None = None,
    season: Annotated[str | None, Query(pattern=SEASON_SLUG_PATTERN)] = None,
    decade: Annotated[int | None, Query(ge=1900, le=2090, multiple_of=10)] = None,
    venue: int | None = None,
    coach: int | None = None,
    margin: MarginName | None = None,
    official: OfficialName | None = None,
    sort: SortName | None = None,
    limit: Annotated[int, Query(ge=30, le=300, multiple_of=30)] = 30,
) -> SearchQuery:
    """The query of the game search and of its lists of choices: the same names for both."""
    return SearchQuery(
        opponent=opponent,
        competition=competition,
        kind=kind,
        stage=stage,
        place=place,
        result=result,
        season=season,
        decade=decade,
        venue=venue,
        coach=coach,
        margin=margin,
        official=official,
        sort=sort,
        limit=limit,
    )


SearchDep = Annotated[SearchQuery, Depends(_search_query)]


@router.get("/sports/{sport}/games", response_model=GameSearch, responses=NOT_FOUND)
def search_games(sport: Sport, query: SearchDep, store: StoreDep) -> GameSearch:
    """`opponent`, `competition` and `venue` are group IDs, `coach` a person ID. An ID or
    a season the sport's games do not have is a 404; a decade with no games finds none."""
    found = store.game_search(sport, query)
    if found is None:
        raise HTTPException(status_code=404, detail="Not Found")
    return found


@router.get(
    "/sports/{sport}/games/choices/{filter}", response_model=GameChoices, responses=NOT_FOUND
)
def get_game_choices(
    sport: Sport,
    name: Annotated[LongFilterName, Path(alias="filter")],
    query: SearchDep,
    store: StoreDep,
) -> GameChoices:
    """A long filter's whole list, under the same query as the search (`sort` and `limit` change
    nothing)."""
    found = store.game_choices(sport, name, query)
    if found is None:
        raise HTTPException(status_code=404, detail="Not Found")
    return found


@router.get("/sports/{sport}/games/{game_id}", response_model=GameDetail, responses=NOT_FOUND)
def get_game(sport: Sport, game_id: int, store: StoreDep) -> GameDetail:
    found = store.game(sport, game_id)
    if found is None:
        raise HTTPException(status_code=404, detail="Not Found")
    return found


@router.get("/sports/{sport}/tickets", response_model=TicketList, responses=NOT_FOUND)
def list_tickets(sport: Sport, store: StoreDep) -> TicketList:
    """Every ticket and season card of the sport (T183)."""
    return store.tickets(sport)


@router.get("/sports/{sport}/posters", response_model=TicketList, responses=NOT_FOUND)
def list_posters(sport: Sport, store: StoreDep) -> TicketList:
    """Every game poster of the sport (T193)."""
    return store.posters(sport)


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


@router.get("/sports/{sport}/venues/{venue_id}", response_model=VenuePage, responses=NOT_FOUND)
def get_venue(sport: Sport, venue_id: int, store: StoreDep) -> VenuePage:
    found = store.venue(sport, venue_id)
    if found is None:
        raise HTTPException(status_code=404, detail="Not Found")
    return found


@router.get("/sports/{sport}/venues/{venue_id}/games", response_model=GameList, responses=NOT_FOUND)
def get_venue_games(sport: Sport, venue_id: int, store: StoreDep) -> GameList:
    found = store.venue_games(sport, venue_id)
    if found is None:
        raise HTTPException(status_code=404, detail="Not Found")
    return found


@router.get(
    "/sports/{sport}/venues/{venue_id}/leaders/{kind}/{stat}",
    response_model=LeaderFull,
    responses=NOT_FOUND,
)
def get_venue_leaders(
    sport: Sport, venue_id: int, kind: LeaderKindName, stat: LeaderStatName, store: StoreDep
) -> LeaderFull:
    found = store.venue_leaders(sport, venue_id, kind, stat)
    if found is None:
        raise HTTPException(status_code=404, detail="Not Found")
    return found


@router.get("/sports/{sport}/competitions", response_model=CompetitionList, responses=NOT_FOUND)
def list_competitions(sport: Sport, store: StoreDep) -> CompetitionList:
    return store.competitions(sport)


@router.get(
    "/sports/{sport}/competitions/{competition_id}",
    response_model=CompetitionPage,
    responses=NOT_FOUND,
)
def get_competition(sport: Sport, competition_id: int, store: StoreDep) -> CompetitionPage:
    found = store.competition(sport, competition_id)
    if found is None:
        raise HTTPException(status_code=404, detail="Not Found")
    return found


@router.get(
    "/sports/{sport}/competitions/{competition_id}/games",
    response_model=GameList,
    responses=NOT_FOUND,
)
def get_competition_games(sport: Sport, competition_id: int, store: StoreDep) -> GameList:
    found = store.competition_games(sport, competition_id)
    if found is None:
        raise HTTPException(status_code=404, detail="Not Found")
    return found


@router.get(
    "/sports/{sport}/competitions/{competition_id}/leaders/{kind}/{stat}",
    response_model=LeaderFull,
    responses=NOT_FOUND,
)
def get_competition_leaders(
    sport: Sport, competition_id: int, kind: LeaderKindName, stat: LeaderStatName, store: StoreDep
) -> LeaderFull:
    found = store.competition_leaders(sport, competition_id, kind, stat)
    if found is None:
        raise HTTPException(status_code=404, detail="Not Found")
    return found


@router.get("/sports/{sport}/players", response_model=PlayerList, responses=NOT_FOUND)
def list_players(sport: Sport, store: StoreDep) -> PlayerList:
    return store.player_list(sport)


@router.get("/sports/{sport}/players/squad", response_model=CurrentSquad, responses=NOT_FOUND)
def get_current_squad(sport: Sport, store: StoreDep) -> CurrentSquad:
    return store.current_squad(sport)


def _player_filter(
    origin: OriginName | None = None,
    position: PositionFilterName | None = None,
    when: Annotated[str | None, Query(pattern=r"^(now|(19|20)[0-9]0)$")] = None,
) -> PlayerFilter:
    """The filters of the players' lists (T197): `position=none` is no position, `when` is `now`
    (the current squad list) or a decade."""
    return PlayerFilter(origin=origin, position=position, when=when)


PlayerFilterDep = Annotated[PlayerFilter, Depends(_player_filter)]


@router.get("/sports/{sport}/players/leaders", response_model=PlayerLeaders, responses=NOT_FOUND)
def get_player_leaders(
    sport: Sport, chosen: PlayerFilterDep, store: StoreDep, per: PerName | None = None
) -> PlayerLeaders:
    """`per=game`: the averages."""
    return store.player_leaders(sport, chosen, per_game=per is not None)


@router.get(
    "/sports/{sport}/players/leaders/{kind}/{stat}",
    response_model=PlayerLeadersFull,
    responses=NOT_FOUND,
)
def get_player_leaders_full(
    sport: Sport,
    kind: LeaderKindName,
    stat: LeaderStatName,
    chosen: PlayerFilterDep,
    store: StoreDep,
    per: PerName | None = None,
) -> PlayerLeadersFull:
    found = store.player_leaders_full(sport, kind, stat, chosen, per_game=per is not None)
    if found is None:
        raise HTTPException(status_code=404, detail="Not Found")
    return found


@router.get("/sports/{sport}/players/titles", response_model=PlayerTitles, responses=NOT_FOUND)
def get_player_titles(
    sport: Sport, chosen: PlayerFilterDep, store: StoreDep, cup: TitleFilterName | None = None
) -> PlayerTitles:
    """The first 5, for the players portal and the trophy cabinet (T93). `cup`: count and rank by
    that cup alone; `other` holds the super cup too."""
    return store.player_titles(sport, chosen, cup=cup, everyone=False)


@router.get("/sports/{sport}/players/titles/all", response_model=PlayerTitles, responses=NOT_FOUND)
def get_player_titles_all(
    sport: Sport, chosen: PlayerFilterDep, store: StoreDep, cup: TitleFilterName | None = None
) -> PlayerTitles:
    return store.player_titles(sport, chosen, cup=cup, everyone=True)


@router.get("/players/{player_id}", response_model=PlayerPage, responses=NOT_FOUND)
def get_player(player_id: int, store: StoreDep) -> PlayerPage:
    found = store.player(player_id)
    if found is None:
        raise HTTPException(status_code=404, detail="Not Found")
    return found


@router.get("/coaches/{person_id}", response_model=CoachPage, responses=NOT_FOUND)
def get_coach(person_id: int, store: StoreDep) -> CoachPage:
    found = store.coach(person_id)
    if found is None:
        raise HTTPException(status_code=404, detail="Not Found")
    return found


@router.get("/coaches/{person_id}/games", response_model=GameList, responses=NOT_FOUND)
def get_coach_games(person_id: int, store: StoreDep) -> GameList:
    found = store.coach_games(person_id)
    if found is None:
        raise HTTPException(status_code=404, detail="Not Found")
    return found


@router.get("/library", response_model=LibraryList)
def list_library(store: StoreDep) -> LibraryList:
    """The library's books and films, both branches (T194)."""
    return store.library()


@router.get("/library/{item_id}", response_model=LibraryPage, responses=NOT_FOUND)
def get_library_item(item_id: int, store: StoreDep) -> LibraryPage:
    found = store.library_item(item_id)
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
