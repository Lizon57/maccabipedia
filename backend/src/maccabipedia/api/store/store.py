"""`Store`: one method per endpoint (D65, D134). Each is a row method of the `ReadModel` and one
builder from the page's file. `None` means not found (the route answers 404)."""

from pathlib import Path

from maccabipedia.api.pages import (
    coach,
    competition,
    game,
    opponent,
    player,
    players,
    search,
    season,
    site,
    tickets,
    titles,
    venue,
)
from maccabipedia.api.pages.coach import CoachRows
from maccabipedia.api.pages.library import Subject
from maccabipedia.api.pages.player import PlayerRows
from maccabipedia.api.pages.players import NO_FILTER, PlayerFilter
from maccabipedia.api.parts.career_summary import career_summary
from maccabipedia.api.parts.facts import SportFacts
from maccabipedia.api.schemas.coach import CoachPage
from maccabipedia.api.schemas.common import GameList
from maccabipedia.api.schemas.competition import CompetitionList, CompetitionPage
from maccabipedia.api.schemas.game import GameDetail
from maccabipedia.api.schemas.leaders import LeaderFull, LeaderKindName
from maccabipedia.api.schemas.library import (
    LibraryList,
    LibraryPage,
    LibraryPerson,
    LibrarySeason,
)
from maccabipedia.api.schemas.opponent import OpponentList, OpponentPage
from maccabipedia.api.schemas.player import PlayerPage
from maccabipedia.api.schemas.players import (
    CurrentSquad,
    PlayerLeaders,
    PlayerLeadersFull,
    PlayerList,
    PlayerTitles,
    TitleFilterName,
)
from maccabipedia.api.schemas.search import (
    GameChoices,
    GameSearch,
    LongFilterName,
    SearchQuery,
)
from maccabipedia.api.schemas.season import SeasonGames, SeasonSummary
from maccabipedia.api.schemas.site import PageList, SportSummary
from maccabipedia.api.schemas.song import SongList, SongPage
from maccabipedia.api.schemas.tickets import TicketList
from maccabipedia.api.schemas.titles import TitlesPage
from maccabipedia.api.schemas.venue import VenueList, VenuePage
from maccabipedia.api.store.read_model import ReadModel
from maccabipedia.api.store.static import read_records
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.leaders import LeaderStatName


class Store:
    def __init__(self, model: ReadModel) -> None:
        self.model = model

    def data_version(self) -> str:
        return self.model.data_version()

    def _all_sports(self) -> list[SportFacts]:
        return [self.model.facts(sport) for sport in Sport]

    def sports(self) -> list[SportSummary]:
        return site.build_sports(self._all_sports())

    def titles(self) -> TitlesPage:
        return titles.build_titles(self._all_sports())

    def pages(self) -> PageList:
        return site.build_pages(
            self._all_sports(), self.model.song_index().ids(), self.model.library_index().ids()
        )

    def library(self) -> LibraryList:
        return self.model.library_index().rows()

    def library_item(self, item_id: int) -> LibraryPage | None:
        index = self.model.library_index()
        found = index.find(item_id)
        if found is None:
            return None
        sport, item = found
        subject = index.subject(sport, item)
        return index.page(
            item_id,
            None if subject is None else self._library_person(subject),
            self._library_season(sport, item.season, index.season(sport, item)),
        )

    def _library_person(self, subject: Subject) -> LibraryPerson:
        """His career in short, by the numbers of the page it leads to."""
        if subject.page == "player":
            rows = self._player_rows(subject.id)
            assert rows is not None, "a player page's rows"
            played = player.build_page(rows)
            summary = career_summary(played.total.games, played.titles, played.periods)
        else:
            rows_led = self._coach_rows(subject.id)
            assert rows_led is not None, "a coach page's rows"
            led = coach.build_page(rows_led)
            summary = career_summary(led.total.record.games, led.titles, led.periods)
        return LibraryPerson(
            id=subject.id,
            name=subject.name,
            page="player" if subject.page == "player" else "coach",
            career=summary,
        )

    def _library_season(
        self, sport: Sport, label: str | None, slug: str | None
    ) -> LibrarySeason | None:
        if label is None or slug is None:
            return None
        summary = site.season_summary(self.model.facts(sport), label)
        return LibrarySeason(
            label=label, slug=slug, games=summary.record.games, titles=len(summary.titles)
        )

    def seasons(self, sport: Sport) -> list[SeasonSummary]:
        return site.build_seasons(self.model.facts(sport))

    def season_games(self, sport: Sport, season_slug: str) -> SeasonGames | None:
        rows = self.model.season_rows(sport, season_slug)
        return None if rows is None else season.build_season(rows)

    def game(self, sport: Sport, game_id: int) -> GameDetail | None:
        rows = self.model.game_rows(sport, game_id)
        return None if rows is None else game.build_game(rows)

    def game_search(self, sport: Sport, query: SearchQuery) -> GameSearch | None:
        return search.build_search(self.model.search_index(sport), query)

    def game_choices(
        self, sport: Sport, name: LongFilterName, query: SearchQuery
    ) -> GameChoices | None:
        return search.build_choices(self.model.search_index(sport), name, query)

    def tickets(self, sport: Sport) -> TicketList:
        return tickets.build_tickets(self.model.ticket_rows(sport), tickets.TICKET_KINDS)

    def posters(self, sport: Sport) -> TicketList:
        return tickets.build_tickets(self.model.ticket_rows(sport), tickets.POSTER_KINDS)

    def opponents(self, sport: Sport) -> OpponentList:
        return opponent.build_list(self.model.facts(sport), self.model.sport_opponents(sport))

    def opponent(self, sport: Sport, opponent_id: int) -> OpponentPage | None:
        rows = self.model.opponent_rows(sport, opponent_id)
        return None if rows is None else opponent.build_opponent(rows)

    def opponent_games(self, sport: Sport, opponent_id: int) -> GameList | None:
        rows = self.model.opponent_rows(sport, opponent_id)
        return None if rows is None else opponent.build_games(rows)

    def opponent_leaders(
        self,
        sport: Sport,
        opponent_id: int,
        kind: LeaderKindName,
        stat: LeaderStatName,
        name: str | None,
    ) -> LeaderFull | None:
        rows = self.model.opponent_rows(sport, opponent_id)
        return None if rows is None else opponent.build_leader_list(rows, kind, stat, name)

    def venues(self, sport: Sport) -> VenueList:
        return venue.build_list(self.model.facts(sport), self.model.sport_venues(sport))

    def venue(self, sport: Sport, venue_id: int) -> VenuePage | None:
        rows = self.model.venue_rows(sport, venue_id)
        return None if rows is None else venue.build_venue(rows)

    def venue_games(self, sport: Sport, venue_id: int) -> GameList | None:
        rows = self.model.venue_rows(sport, venue_id)
        return None if rows is None else venue.build_games(rows)

    def venue_leaders(
        self, sport: Sport, venue_id: int, kind: LeaderKindName, stat: LeaderStatName
    ) -> LeaderFull | None:
        rows = self.model.venue_rows(sport, venue_id)
        return None if rows is None else venue.build_leader_list(rows, kind, stat)

    def competitions(self, sport: Sport) -> CompetitionList:
        return competition.build_list(self.model.facts(sport), self.model.sport_competitions(sport))

    def competition(self, sport: Sport, competition_id: int) -> CompetitionPage | None:
        rows = self.model.competition_rows(sport, competition_id)
        return None if rows is None else competition.build_competition(rows)

    def competition_games(self, sport: Sport, competition_id: int) -> GameList | None:
        rows = self.model.competition_rows(sport, competition_id)
        return None if rows is None else competition.build_games(rows)

    def competition_leaders(
        self, sport: Sport, competition_id: int, kind: LeaderKindName, stat: LeaderStatName
    ) -> LeaderFull | None:
        rows = self.model.competition_rows(sport, competition_id)
        return None if rows is None else competition.build_leader_list(rows, kind, stat)

    def player(self, player_id: int) -> PlayerPage | None:
        """A person with a page in two sports is shown in the last of them in `Sport` order."""
        rows = self._player_rows(player_id)
        if rows is None:
            return None
        coached = self._coach_rows(player_id)
        if coached is None:
            return player.build_page(rows)
        page = coach.build_page(coached)
        return player.build_page(
            rows, career_summary(page.total.record.games, page.titles, page.periods)
        )

    def _player_rows(self, player_id: int) -> PlayerRows | None:
        for sport in reversed(Sport):
            rows = self.model.player_rows(sport, player_id)
            if rows is not None:
                return rows
        return None

    def coach(self, person_id: int) -> CoachPage | None:
        """A person who led two sports is shown in the last of them in `Sport` order."""
        rows = self._coach_rows(person_id)
        if rows is None:
            return None
        played = self._player_rows(person_id)
        if played is None:
            return coach.build_page(rows)
        page = player.build_page(played)
        return coach.build_page(rows, career_summary(page.total.games, page.titles, page.periods))

    def coach_games(self, person_id: int) -> GameList | None:
        rows = self._coach_rows(person_id)
        return None if rows is None else coach.build_games(rows)

    def _coach_rows(self, person_id: int) -> CoachRows | None:
        for sport in reversed(Sport):
            rows = self.model.coach_rows(sport, person_id)
            if rows is not None:
                return rows
        return None

    def player_list(self, sport: Sport) -> PlayerList:
        return players.build_list(self.model.sport_players(sport), self.model.on_site(sport))

    def current_squad(self, sport: Sport) -> CurrentSquad:
        return players.build_squad(self.model.sport_players(sport))

    def player_leaders(
        self, sport: Sport, chosen: PlayerFilter = NO_FILTER, *, per_game: bool = False
    ) -> PlayerLeaders:
        return players.build_leaders(self.model.sport_players(sport), chosen, per_game=per_game)

    def player_leaders_full(
        self,
        sport: Sport,
        kind: LeaderKindName,
        stat: LeaderStatName,
        chosen: PlayerFilter = NO_FILTER,
        *,
        per_game: bool = False,
    ) -> PlayerLeadersFull | None:
        rows = self.model.sport_players(sport)
        return players.build_leaders_full(rows, kind, stat, chosen, per_game=per_game)

    def player_titles(
        self,
        sport: Sport,
        chosen: PlayerFilter = NO_FILTER,
        *,
        cup: TitleFilterName | None = None,
        everyone: bool,
    ) -> PlayerTitles:
        rows = self.model.sport_players(sport)
        return players.build_titles(rows, chosen, cup=cup, everyone=everyone)

    def song(self, song_id: int) -> SongPage | None:
        return self.model.song_index().page(song_id)

    def songs(self) -> SongList:
        return self.model.song_index().rows()


def load_store(data_dir: Path) -> Store:
    """The store on `data/static/`; a `CheckError` names what stops start-up."""
    return Store(ReadModel(read_records(data_dir)))
