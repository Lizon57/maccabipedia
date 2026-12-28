"""An in-memory `Store` for route tests. Builds response models directly (no assemble.py)."""

from datetime import date

from maccabipedia.api.schemas.common import (
    Collectibles,
    CompetitionRef,
    GameSummary,
    Record,
    Score,
    SeasonRef,
    TeamRef,
    VenueRef,
)
from maccabipedia.api.schemas.game import GameDetail, GameLink
from maccabipedia.api.schemas.leaders import (
    LeaderFull,
    LeaderKindName,
    LeaderList,
    LeaderStatName,
)
from maccabipedia.api.schemas.opponent import OpponentPage, OpponentView
from maccabipedia.api.schemas.player import PlayerPage
from maccabipedia.api.schemas.players import (
    CurrentSquad,
    PlayerLeaders,
    PlayerLeadersFull,
    PlayerList,
    PlayerTitles,
)
from maccabipedia.api.schemas.season import (
    Achievement,
    SeasonGames,
    SeasonSummary,
    Squad,
)
from maccabipedia.api.schemas.site import Menu, MenuSport, PageList, SportPages, SportSummary
from maccabipedia.api.schemas.song import (
    LyricLine,
    LyricRun,
    SongLineNote,
    SongList,
    SongPage,
    SongRow,
    SongVideo,
    TextRun,
)
from maccabipedia.api.schemas.titles import (
    LatestTitle,
    SportTitles,
    TitleShelf,
    TitlesPage,
    TitleWin,
)
from maccabipedia.domain.enums import Sport
from tests.api.boxscore_samples import basketball_boxscore, football_boxscore

SEASON_TWO_YEARS = SeasonRef(id=496, label="1993/94", slug="1993-94", start_year=1993)
SEASON_SINGLE_YEAR = SeasonRef(id=12, label="1937", slug="1937", start_year=1937)
EMPTY_SQUAD = Squad(coaches=[], staff=[], players=[], scorers_ranked=True, lineups_partial=False)

OPPONENT = TeamRef(id=593, name="הפועל צפרירים חולון")
COMPETITION = CompetitionRef(id=13, name="גביע המדינה", official=True, kind="cup")
LEAGUE = CompetitionRef(id=11, name="ליגה לאומית", official=True, kind="league")
# An official competition with a title entry but no game in the season (it still shows).
NO_GAMES = CompetitionRef(id=14, name="גביע הטוטו", official=True, kind="other")
VENUE = VenueRef(id=705, name="אצטדיון רמת גן")

FOOTBALL_GAME_ID = 1042
FOOTBALL_PREVIOUS_ID = 77
FOOTBALL_SINGLE_YEAR_ID = 5
BASKETBALL_GAME_ID = 2001
SONG_ID = 5000


def _summary(game_id: int, played_on: date, *, score: Score | None) -> GameSummary:
    return GameSummary(
        id=game_id,
        played_on=played_on,
        kickoff="17:00",
        competition=COMPETITION,
        fixture="חצי גמר",
        opponent=OPPONENT,
        home_away="neutral",
        venue=VENUE,
        score=score,
        result="win" if score is not None else None,
        awarded=None,
        penalties="won" if score is not None else None,
        title=None,
    )


def _record(games: int, wins: int, scored: int, conceded: int) -> Record:
    return Record(
        games=games,
        wins=wins,
        draws=0,
        losses=0,
        no_result=games - wins,
        scored=scored,
        conceded=conceded,
        clean_sheets=0,
    )


def _text(text: str) -> TextRun:
    return TextRun(text=text, bold=False, url=None, link=None, source=None)


def _song() -> SongPage:
    """A small invented song: words with a line note, a video and a note."""
    run = LyricRun(text="מילה", bold=False, link=None, chord=None)
    return SongPage(
        id=SONG_ID,
        name="שיר לדוגמה",
        other_name=None,
        sport=Sport.FOOTBALL,
        kind="stands",
        wiki_page_id=900000,
        wiki_page_name="שיר:שיר לדוגמה",
        season=None,
        win_season=None,
        premiere_game=None,
        organisation=None,
        performer=[],
        original=None,
        player=None,
        same_tune=[],
        stanzas=[[LyricLine(runs=[run], notes=[1])]],
        chords=None,
        videos=[
            SongVideo(site="youtube", youtube_id="aaaaaaaaaaa", url="https://youtu.be/aaaaaaaaaaa")
        ],
        about=[],
        line_notes=[SongLineNote(number=1, runs=[_text("הערה")])],
        sources=[],
        source_link=[],
        extras=[],
    )


COLLECTIBLES = Collectibles(poster=0, ticket=2, program=0, scarf=1)


class FakeStore:
    """Two football seasons (a two-year and a single-year one) and one basketball game."""

    def __init__(self) -> None:
        score = Score(maccabi=3, opponent=3)
        previous = _summary(FOOTBALL_PREVIOUS_ID, date(1994, 5, 10), score=None)
        current = _summary(FOOTBALL_GAME_ID, date(1994, 5, 17), score=score)
        old = _summary(
            FOOTBALL_SINGLE_YEAR_ID, date(1937, 3, 1), score=Score(maccabi=1, opponent=0)
        )
        basketball = _summary(
            BASKETBALL_GAME_ID, date(1977, 1, 2), score=Score(maccabi=80, opponent=70)
        )

        self._season_games = {
            (Sport.FOOTBALL, "1993-94"): SeasonGames(
                sport=Sport.FOOTBALL,
                season=SEASON_TWO_YEARS,
                record=_record(2, 1, 3, 3),
                achievements=[
                    Achievement(competition=LEAGUE, edition=None, stage="מקום 2", title=None),
                    Achievement(competition=COMPETITION, edition=None, stage=None, title="trophy"),
                    Achievement(competition=NO_GAMES, edition=None, stage="חצי גמר", title=None),
                ],
                games=[previous, current],
                squad=EMPTY_SQUAD,
                tables=[],
                leaders=None,
                numbers=None,
                collectibles=COLLECTIBLES,
                song_count=0,
                previous=SEASON_SINGLE_YEAR,
                next=None,
            ),
            (Sport.FOOTBALL, "1937"): SeasonGames(
                sport=Sport.FOOTBALL,
                season=SEASON_SINGLE_YEAR,
                record=_record(1, 1, 1, 0),
                achievements=[],
                games=[old],
                squad=EMPTY_SQUAD,
                tables=[],
                leaders=None,
                numbers=None,
                collectibles=COLLECTIBLES,
                song_count=0,
                previous=None,
                next=SEASON_TWO_YEARS,
            ),
        }
        self._games = {
            (Sport.FOOTBALL, FOOTBALL_GAME_ID): GameDetail(
                **current.model_dump(),
                sport=Sport.FOOTBALL,
                season=SEASON_TWO_YEARS,
                crowd=25000,
                played_score=score,
                wiki_page_id=8979,
                wiki_page_name="משחק:17-05-1994 מכבי תל אביב נגד הפועל צפרירים חולון",
                opponent_has_page=True,
                previous=GameLink(
                    id=FOOTBALL_PREVIOUS_ID,
                    played_on=previous.played_on,
                    season=SEASON_TWO_YEARS,
                    opponent=OPPONENT,
                ),
                next=None,
                boxscore=football_boxscore(),
            ),
            (Sport.BASKETBALL, BASKETBALL_GAME_ID): GameDetail(
                **basketball.model_dump(),
                sport=Sport.BASKETBALL,
                season=SEASON_TWO_YEARS,
                crowd=None,
                played_score=basketball.score,
                wiki_page_id=64609,
                wiki_page_name="משחק:02-01-1977",
                opponent_has_page=False,
                previous=None,
                next=None,
                boxscore=basketball_boxscore(),
            ),
        }

    def data_version(self) -> str:
        return "f" * 64

    def sports(self) -> list[SportSummary]:
        return [
            SportSummary(sport=Sport.FOOTBALL, season_count=2, game_count=3),
            SportSummary(sport=Sport.BASKETBALL, season_count=0, game_count=1),
            SportSummary(sport=Sport.VOLLEYBALL, season_count=0, game_count=0),
        ]

    def menu(self) -> Menu:
        return Menu(
            sports=[
                MenuSport(sport=sport, seasons=[s.season for s in reversed(self.seasons(sport))])
                for sport in Sport
            ]
        )

    def titles(self) -> TitlesPage:
        win = TitleWin(label=SEASON_TWO_YEARS.label, slug=SEASON_TWO_YEARS.slug)
        return TitlesPage(
            sports=[
                SportTitles(
                    sport=sport,
                    count=1,
                    groups=[
                        TitleShelf(title="trophy", name="גביע המדינה", cup="state_cup", wins=[win])
                    ],
                    promotions=[],
                )
                for sport in Sport
            ],
            latest=[
                LatestTitle(
                    sport=Sport.FOOTBALL,
                    name="גביע המדינה",
                    cup="state_cup",
                    label=win.label,
                    slug=win.slug,
                    game=_summary(
                        FOOTBALL_GAME_ID, date(1994, 5, 1), score=Score(maccabi=1, opponent=0)
                    ),
                )
            ],
        )

    def pages(self) -> PageList:
        return PageList(
            sports=[
                SportPages(
                    sport=sport,
                    seasons=[s.season.slug for s in self.seasons(sport)],
                    games=[game for (game_sport, game) in self._games if game_sport == sport],
                    opponents=[OPPONENT.id] if sport is Sport.FOOTBALL else [],
                )
                for sport in Sport
            ],
            players=[],
            songs=[SONG_ID],
        )

    def seasons(self, sport: Sport) -> list[SeasonSummary]:
        found = [
            SeasonSummary(season=page.season, record=page.record)
            for (page_sport, _), page in self._season_games.items()
            if page_sport == sport
        ]
        return sorted(found, key=lambda summary: summary.season.start_year)

    def season_games(self, sport: Sport, season_slug: str) -> SeasonGames | None:
        return self._season_games.get((sport, season_slug))

    def game(self, sport: Sport, game_id: int) -> GameDetail | None:
        return self._games.get((sport, game_id))

    def opponent(self, sport: Sport, opponent_id: int) -> OpponentPage | None:
        if (sport, opponent_id) != (Sport.FOOTBALL, OPPONENT.id):
            return None
        return OpponentPage(
            sport=sport,
            id=OPPONENT.id,
            name=OPPONENT.name,
            country=None,
            collectibles=COLLECTIBLES,
            views=[
                OpponentView(
                    name=None,
                    record=_record(1, 1, 3, 3),
                    competitions=[],
                    places=[],
                    memory=None,
                    leaders=None,
                )
            ],
            games=[],
        )

    def opponent_leaders(
        self,
        sport: Sport,
        opponent_id: int,
        kind: LeaderKindName,
        stat: LeaderStatName,
        name: str | None,
    ) -> LeaderFull | None:
        if (sport, opponent_id) != (Sport.FOOTBALL, OPPONENT.id) or name == "אין":
            return None
        empty = LeaderList(stat=stat, recorded=0, ranked=True, count=0, rows=[])
        return LeaderFull(people=[], list=empty)

    def player(self, player_id: int) -> PlayerPage | None:
        return None

    def player_list(self, sport: Sport) -> PlayerList:
        return PlayerList(sport=sport, players=[])

    def current_squad(self, sport: Sport) -> CurrentSquad:
        return CurrentSquad(sport=sport, season=SEASON_TWO_YEARS, coach=None, players=[])

    def player_leaders(self, sport: Sport) -> PlayerLeaders:
        return PlayerLeaders(sport=sport, people=[], lists=[])

    def player_titles(self, sport: Sport, *, everyone: bool) -> PlayerTitles:
        return PlayerTitles(sport=sport, count=0, cups=[], players=[])

    def player_leaders_full(
        self, sport: Sport, kind: LeaderKindName, stat: LeaderStatName
    ) -> PlayerLeadersFull | None:
        if stat != "appearances":
            return None
        return PlayerLeadersFull(people=[], kind=kind, stat=stat, count=0, rows=[])

    def song(self, song_id: int) -> SongPage | None:
        return _song() if song_id == SONG_ID else None

    def songs(self) -> SongList:
        return SongList(
            songs=[
                SongRow(
                    id=SONG_ID,
                    name="שיר לדוגמה",
                    sport=Sport.FOOTBALL,
                    kind="stands",
                    season=None,
                    organisation=None,
                    youtube_id="aaaaaaaaaaa",
                    has_premiere_game=False,
                    search="שיר לדוגמה",
                )
            ]
        )
