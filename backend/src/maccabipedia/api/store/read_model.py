"""`ReadModel`: everything derived from `Records`, built once, and the rows each page reads.

It answers with rows only: the page files turn them into answers, and `Store` calls them. After it
is built it is read-only, so it is safe to share across FastAPI's thread pool.
"""

from collections.abc import Mapping
from dataclasses import dataclass

from maccabipedia.api.pages import player, players, search
from maccabipedia.api.pages.coach import CoachRows
from maccabipedia.api.pages.competition import CompetitionRows
from maccabipedia.api.pages.game import GameRows
from maccabipedia.api.pages.library import LibraryIndex
from maccabipedia.api.pages.opponent import OpponentRows
from maccabipedia.api.pages.player import PlayerRows
from maccabipedia.api.pages.players import SportPlayers
from maccabipedia.api.pages.season import SeasonRows
from maccabipedia.api.pages.song import SongIndex
from maccabipedia.api.pages.tickets import TicketRows
from maccabipedia.api.pages.venue import VenueRows
from maccabipedia.api.parts import collectibles
from maccabipedia.api.parts.assemble import RESULT_NAMES
from maccabipedia.api.parts.facts import Refs, SportFacts
from maccabipedia.api.parts.links import Links
from maccabipedia.api.parts.name_index import build_name_index
from maccabipedia.api.schemas.common import Collectibles, ResultName
from maccabipedia.api.schemas.game import GameItem
from maccabipedia.api.schemas.players import OnSiteName
from maccabipedia.api.store.records import Records, SportRecords
from maccabipedia.domain import existence, homes, rules, titles
from maccabipedia.domain.appearances import found_by_game
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.known import BoxscoreRows, boxes_by_game, grouped
from maccabipedia.domain.models import (
    Achievement,
    Game,
    Item,
    Person,
    PlayerAlbum,
    Season,
    SeasonArticle,
    SeasonStaff,
    SeasonTable,
    SquadListEntry,
    Venue,
)
from maccabipedia.domain.season_slug import season_slug, season_years


@dataclass(frozen=True)
class _SportData:
    facts: SportFacts
    position: dict[int, int]  # game id -> index in the facts' games
    by_season: dict[int, list[Game]]  # season id -> games (same order)
    achievements: dict[int, list[Achievement]]  # season id -> the season page's title rows
    captains: dict[int, set[int]]  # season id -> the season page's captains (person ids)
    staff: dict[int, list[SeasonStaff]]  # season id -> the season page's staff
    articles: dict[int, list[SeasonArticle]]  # season id -> the season page's outside articles
    tables: dict[int, list[SeasonTable]]  # season id -> its league tables, in `order`
    collectibles: dict[int, Collectibles]  # season id -> its items; none: no entry
    game_items: dict[int, list[GameItem]]  # game id -> its items; none: no entry
    items: list[Item]  # every collectible of the sport
    coaches: dict[int, list[Game]]  # person id -> the official games he was head coach in
    coach_seasons: set[tuple[int, int]]  # seasons with a game of a known head coach
    coach_latest_id: int  # the latest official game with a known head coach; 0: none
    opponents: dict[int, OpponentRows]  # group ID -> the club's page rows
    venues: dict[int, VenueRows]  # group ID -> the place's page rows
    competitions: dict[int, CompetitionRows]  # group ID -> the competition's page rows
    albums: dict[int, PlayerAlbum]  # person id -> his sticker and photo numbers
    careers: player.Careers
    sums: dict[int, players.PlayerSums]  # per player, for the players portal
    squad: list[SquadListEntry]  # the wiki's current squad
    search: search.SearchIndex  # the game search's row per game (T13)


def _sport_data(
    sport: Sport,
    records: SportRecords,
    seasons: Mapping[int, Season],
    venues: Mapping[int, Venue],
    people: Mapping[int, Person],
) -> _SportData:
    refs = Refs(
        seasons=seasons,
        teams={team.id: team for team in records.teams},
        competitions={competition.id: competition for competition in records.competitions},
        venues=venues,
    )
    games = sorted(records.games, key=lambda game: (game.played_on, game.id))
    achievements = grouped(records.achievements, lambda row: row.season_id)
    officials = grouped(records.officials, lambda row: row.game_id)
    periods = grouped(records.periods, lambda row: row.game_id)
    captains = {
        season_id: {captain.person_id for captain in rows}
        for season_id, rows in grouped(records.season_captains, lambda row: row.season_id).items()
    }
    season_start = {game.id: seasons[game.season_id].start_year for game in games}
    boxes = boxes_by_game(
        sport,
        records.lineups,
        records.events,
        season_start,
        basketball=records.basketball_lines,
        volleyball=records.volleyball_lines,
        periods=periods,
        officials=officials,
    )
    official = rules.official_games(games, refs.competitions)
    found = found_by_game(sport, official, boxes)
    clubs = existence.club_games(official, refs.teams)
    listed = existence.listed_seasons(
        seasons.values(), games, records.achievements, refs.competitions
    )
    places = existence.venue_games(official, venues)
    coached = existence.coach_games(official, officials, people)
    contested = existence.competition_games(official, refs.competitions)
    facts = SportFacts(
        sport=sport,
        refs=refs,
        games=games,
        boxes=boxes,
        found=found,
        officials=officials,
        periods=periods,
        profiles={profile.person_id: profile for profile in records.profiles},
        people=people,
        pages=existence.SportPageSets(
            players=existence.player_pages(found, people),
            coaches=coached.keys(),
            clubs=clubs.keys(),
            venues=places.keys(),
            competitions=contested.keys(),
        ),
        seasons=listed,
        achievements=records.achievements,
    )
    careers = player.sport_careers(facts, official)
    led = [game for of_coach in coached.values() for game in of_coach]
    latest_led = max(led, key=lambda game: (game.played_on, game.id), default=None)
    club_items = collectibles.by_club(records.items, {game.id: game for game in games}, refs)
    club_teams = grouped(records.teams, lambda row: row.group_id)
    venue_names = grouped(venues.values(), lambda row: row.group_id)
    home_seasons = homes.home_seasons(
        official, refs.competitions, venues, listed[-1].id if listed else None
    )
    results = grouped(
        (
            row
            for row in rules.official_only(records.achievements, refs.competitions)
            if row.result is not None
        ),
        lambda row: refs.competitions[row.competition_id].group_id,
    )
    title_games = titles.title_games(games, records.achievements, refs.competitions)
    return _SportData(
        facts=facts,
        position={game.id: index for index, game in enumerate(games)},
        by_season=grouped(games, lambda game: game.season_id),
        achievements=achievements,
        captains=captains,
        staff=grouped(records.season_staff, lambda row: row.season_id),
        articles=grouped(records.season_articles, lambda row: row.season_id),
        tables=grouped(records.season_tables, lambda row: row.season_id),
        collectibles=collectibles.by_season(records.items),
        game_items=collectibles.by_game(records.items),
        items=records.items,
        coaches=coached,
        coach_seasons={season_years(seasons[game.season_id].label) for game in led},
        coach_latest_id=0 if latest_led is None else latest_led.id,
        opponents={
            group_id: OpponentRows(
                facts=facts,
                group_id=group_id,
                teams=club_teams[group_id],
                official_games=of_club,
                collectibles=club_items.get(group_id, collectibles.NONE),
            )
            for group_id, of_club in clubs.items()
        },
        venues={
            group_id: VenueRows(
                facts=facts,
                group_id=group_id,
                venues=venue_names[group_id],
                official_games=of_venue,
                home_seasons=home_seasons.get(group_id, 0),
            )
            for group_id, of_venue in places.items()
        },
        competitions={
            group_id: CompetitionRows(
                facts=facts,
                group_id=group_id,
                official_games=of_competition,
                entries=results.get(group_id, []),
                title_games=title_games,
            )
            for group_id, of_competition in contested.items()
        },
        albums={album.person_id: album for album in records.albums},
        careers=careers,
        sums=players.sport_sums(facts, careers.official_games, achievements),
        squad=records.current_squad,
        search=search.build_index(facts),
    )


def _result(game: Game) -> ResultName | None:
    result = rules.derive_result(game)
    return None if result is None else RESULT_NAMES[result]


class ReadModel:
    def __init__(self, records: Records) -> None:
        self._data_version = records.data_version
        seasons = {season.id: season for season in records.seasons}
        venues = {venue.id: venue for venue in records.venues}
        people = {person.id: person for person in records.people}
        self._by_slug = {season_slug(season.label): season for season in seasons.values()}
        self._data = {
            sport: _sport_data(sport, records.sports[sport], seasons, venues, people)
            for sport in Sport
        }
        songs = {sport: records.sports[sport].songs for sport in Sport}
        names = build_name_index([data.facts for data in self._data.values()])
        games = {sport: data.facts.games for sport, data in self._data.items()}
        scores = {
            (sport, game.id): (shown, _result(game))
            for sport, rows in games.items()
            for game in rows
            if (shown := rules.shown_score(game, sport)) is not None
        }
        links = Links(songs, games, names)
        self._songs = SongIndex(songs, links, scores)
        self._library = LibraryIndex(
            {sport: records.sports[sport].library for sport in Sport},
            links,
            {sport: data.facts for sport, data in self._data.items()},
        )

    def data_version(self) -> str:
        """An opaque marker of the loaded data: compare for equality only."""
        return self._data_version

    def facts(self, sport: Sport) -> SportFacts:
        return self._data[sport].facts

    def search_index(self, sport: Sport) -> search.SearchIndex:
        return self._data[sport].search

    def season_rows(self, sport: Sport, slug: str) -> SeasonRows | None:
        """``None`` when the sport lists no season of that slug."""
        season = self._by_slug.get(slug)
        data = self._data[sport]
        if season is None or season not in data.facts.seasons:
            return None
        return SeasonRows(
            facts=data.facts,
            season=season,
            games=data.by_season.get(season.id, []),
            achievements=data.achievements.get(season.id, []),
            captains=data.captains.get(season.id, set()),
            staff=data.staff.get(season.id, []),
            articles=data.articles.get(season.id, []),
            song_count=self._songs.season_count(sport, season.label),
            library=self._library.of_season(sport, slug),
            tables=data.tables.get(season.id, []),
            collectibles=data.collectibles.get(season.id, collectibles.NONE),
        )

    def game_rows(self, sport: Sport, game_id: int) -> GameRows | None:
        data = self._data[sport]
        index = data.position.get(game_id)
        if index is None:
            return None
        facts = data.facts
        return GameRows(
            facts=facts,
            game=facts.games[index],
            previous=facts.games[index - 1] if index > 0 else None,
            following=facts.games[index + 1] if index + 1 < len(facts.games) else None,
            box=facts.boxes.get(game_id)
            or BoxscoreRows(
                lineups=[],
                periods=facts.periods.get(game_id, []),
                officials=facts.officials.get(game_id, []),
            ),
            items=data.game_items.get(game_id, []),
        )

    def ticket_rows(self, sport: Sport) -> TicketRows:
        data = self._data[sport]
        return TicketRows(
            facts=data.facts,
            items=data.items,
            games={game.id: game for game in data.facts.games},
        )

    def opponent_rows(self, sport: Sport, opponent_id: int) -> OpponentRows | None:
        """``None`` when no club of this sport has that group ID with a page."""
        return self._data[sport].opponents.get(opponent_id)

    def sport_opponents(self, sport: Sport) -> list[OpponentRows]:
        """Every club of the sport that has a page."""
        return list(self._data[sport].opponents.values())

    def venue_rows(self, sport: Sport, venue_id: int) -> VenueRows | None:
        """``None`` when no place of this sport has that group ID with a page."""
        return self._data[sport].venues.get(venue_id)

    def sport_venues(self, sport: Sport) -> list[VenueRows]:
        return list(self._data[sport].venues.values())

    def competition_rows(self, sport: Sport, competition_id: int) -> CompetitionRows | None:
        """``None`` when no competition of this sport has that group ID with a page."""
        return self._data[sport].competitions.get(competition_id)

    def sport_competitions(self, sport: Sport) -> list[CompetitionRows]:
        return list(self._data[sport].competitions.values())

    def player_rows(self, sport: Sport, player_id: int) -> PlayerRows | None:
        """``None`` when he has no player page in this sport."""
        data = self._data[sport]
        facts = data.facts
        if player_id not in facts.pages.players:
            return None
        return PlayerRows(
            facts=facts,
            person=facts.people[player_id],
            official_games=data.careers.official_games[player_id],
            known_seasons=data.careers.known_seasons,
            shelves=data.achievements,
            captains=data.captains,
            songs=self._songs.player_songs(sport, facts.people[player_id]),
            album=data.albums.get(player_id),
            library=self._library.of_person(player_id),
        )

    def coach_rows(self, sport: Sport, person_id: int) -> CoachRows | None:
        """``None`` when he has no coach page in this sport."""
        data = self._data[sport]
        games = data.coaches.get(person_id)
        if games is None:
            return None
        person = data.facts.people[person_id]
        return CoachRows(
            facts=data.facts,
            person=person,
            games=games,
            known_seasons=data.coach_seasons,
            latest_game_id=data.coach_latest_id,
            shelves=data.achievements,
            songs=self._songs.player_songs(sport, person),
            album=data.albums.get(person_id),
            library=self._library.of_person(person_id),
        )

    def sport_players(self, sport: Sport) -> SportPlayers:
        data = self._data[sport]
        season = data.facts.seasons[-1]
        return SportPlayers(
            facts=data.facts,
            sums=data.sums,
            known_seasons=data.careers.known_seasons,
            season_games=data.by_season.get(season.id, []),
            squad=data.squad,
        )

    def on_site(self, sport: Sport) -> dict[int, list[OnSiteName]]:
        """What the site has of each player of the sport, as his player page reads it (T197)."""
        data = self._data[sport]
        found: dict[int, list[OnSiteName]] = {}
        for person_id in data.sums:
            album = data.albums.get(person_id)
            has: list[tuple[OnSiteName, bool]] = [
                ("song", bool(self._songs.player_songs(sport, data.facts.people[person_id]))),
                ("stickers", album is not None and album.stickers > 0),
                ("photos", album is not None and album.photos > 0),
                ("coach", any(person_id in each.coaches for each in self._data.values())),
            ]
            found[person_id] = [name for name, there in has if there]
        return found

    def library_index(self) -> LibraryIndex:
        return self._library

    def song_index(self) -> SongIndex:
        return self._songs
