"""Dataset rows + rules -> response models. Store-agnostic and pure (D65).

Every store (static today, Postgres later) fills a `Refs` and calls these functions, so the
derived facts (result, shown score, record) and the enum names are built in one place: every
table from an enum member to the name the API gives it is here, each from `enums.names`.
A reference missing from `Refs` raises `KeyError`: the build and CI (`mp-data check`)
guarantee it cannot happen, the start does not, so it is a bug, not a 404.
"""

from collections.abc import Container, Iterable, Mapping
from dataclasses import dataclass

from maccabipedia.api.schemas.common import (
    AwardedName,
    CompetitionRef,
    GameSummary,
    HomeAwayName,
    PenaltiesName,
    PersonRef,
    PositionName,
    Record,
    ResultName,
    Score,
    SeasonRef,
    TeamRef,
    TitleName,
    VenueRef,
)
from maccabipedia.api.schemas.game import Boxscore, GameDetail, GameLink
from maccabipedia.api.schemas.player import FootName
from maccabipedia.api.schemas.season import Achievement
from maccabipedia.api.schemas.song import SongKindName
from maccabipedia.domain import rules, shelf
from maccabipedia.domain.enums import (
    Awarded,
    Foot,
    HomeAway,
    Penalties,
    Position,
    Result,
    SongKind,
    Sport,
    names,
)
from maccabipedia.domain.models import Achievement as AchievementRow
from maccabipedia.domain.models import Competition, Game, Person, Season, Team, Venue
from maccabipedia.domain.season_slug import season_slug
from maccabipedia.text.names import is_placeholder_name

HOME_AWAY_NAMES: dict[HomeAway, HomeAwayName] = names(HomeAway)
RESULT_NAMES: dict[Result, ResultName] = names(Result)
AWARDED_NAMES: dict[Awarded, AwardedName] = names(Awarded)
PENALTIES_NAMES: dict[Penalties, PenaltiesName] = names(Penalties)
POSITION_NAMES: dict[Position, PositionName] = names(Position)
FOOT_NAMES: dict[Foot, FootName] = names(Foot)
SONG_KIND_NAMES: dict[SongKind, SongKindName] = names(SongKind)


@dataclass(frozen=True)
class Refs:
    """Lookups any store fills (dicts today, a join later)."""

    seasons: Mapping[int, Season]
    teams: Mapping[int, Team]  # this sport's
    competitions: Mapping[int, Competition]  # this sport's
    venues: Mapping[int, Venue]


def person_ref(person: Person, pages: Container[int]) -> PersonRef:
    """A person as the API shows him; the wiki's stand-in names are marked `placeholder`.
    ``pages``: the people of the sport who have a player page (`has_page`)."""
    return PersonRef(
        id=person.id,
        name=person.name,
        placeholder=is_placeholder_name(person.name),
        has_page=person.id in pages,
    )


def team_ref(team: Team) -> TeamRef:
    """A club as a link: ``id`` is the club's ``group_id`` (all its names lead to one club, T11),
    ``name`` the name of the time."""
    return TeamRef(id=team.group_id, name=team.name)


def competition_ref(competition: Competition) -> CompetitionRef:
    return CompetitionRef(
        id=competition.id,
        name=competition.name,
        official=competition.is_official,
        kind=rules.competition_kind(competition).value,
    )


def season_ref(season: Season) -> SeasonRef:
    return SeasonRef(
        id=season.id,
        label=season.label,
        slug=season_slug(season.label),
        start_year=season.start_year,
    )


def _score(pair: tuple[int, int] | None) -> Score | None:
    return None if pair is None else Score(maccabi=pair[0], opponent=pair[1])


def game_summary(game: Game, sport: Sport, refs: Refs) -> GameSummary:
    """A game as a row of a list. The shown score and the derived result come only through
    `rules`."""
    competition = refs.competitions[game.competition_id]
    opponent = refs.teams[game.opponent_id]
    venue = None if game.venue_id is None else refs.venues[game.venue_id]
    title: TitleName | None = (
        shelf.won_kind(competition.is_league).value if game.won_title else None
    )
    result = rules.derive_result(game)
    return GameSummary(
        id=game.id,
        played_on=game.played_on,
        kickoff=game.kickoff,
        competition=competition_ref(competition),
        fixture=game.fixture,
        opponent=team_ref(opponent),
        home_away=None if game.home_away is None else HOME_AWAY_NAMES[game.home_away],
        venue=None if venue is None else VenueRef(id=venue.id, name=venue.name),
        score=_score(rules.shown_score(game, sport)),
        result=None if result is None else RESULT_NAMES[result],
        awarded=None if game.awarded is None else AWARDED_NAMES[game.awarded],
        penalties=None if game.penalties is None else PENALTIES_NAMES[game.penalties],
        title=title,
    )


def game_link(game: Game, refs: Refs) -> GameLink:
    opponent = refs.teams[game.opponent_id]
    return GameLink(
        id=game.id,
        played_on=game.played_on,
        season=season_ref(refs.seasons[game.season_id]),
        opponent=team_ref(opponent),
    )


def game_detail(
    game: Game,
    sport: Sport,
    refs: Refs,
    previous: Game | None,
    next_game: Game | None,
    boxscore: Boxscore | None = None,
    opponent_has_page: bool = False,
) -> GameDetail:
    played = (
        None
        if game.score_maccabi is None or game.score_opponent is None
        else Score(maccabi=game.score_maccabi, opponent=game.score_opponent)
    )
    return GameDetail(
        **dict(game_summary(game, sport, refs)),
        sport=sport,
        season=season_ref(refs.seasons[game.season_id]),
        crowd=game.crowd,
        played_score=played,
        wiki_page_id=game.wiki_page_id,
        wiki_page_name=game.wiki_page_name,
        opponent_has_page=opponent_has_page,
        previous=None if previous is None else game_link(previous, refs),
        next=None if next_game is None else game_link(next_game, refs),
        boxscore=boxscore,
    )


def achievement(row: AchievementRow, refs: Refs) -> Achievement:
    """A shelf entry. A won entry has a title and no stage (the title says it)."""
    competition = refs.competitions[row.competition_id]
    kind = shelf.title_kind(row.result, competition.is_league)
    title: TitleName | None = None if kind is None else kind.value
    return Achievement(
        competition=competition_ref(competition),
        stage=None if kind is not None else row.result,
        title=title,
    )


def official_record(games: Iterable[Game], sport: Sport, refs: Refs) -> Record:
    """A record over official games only (D82): a season's, or Maccabi's against one club. A game
    with no shown score counts in `games` and `no_result` only; clean sheets follow
    `rules.is_clean_sheet`."""
    total = wins = draws = losses = no_result = scored = conceded = clean_sheets = 0
    for game in games:
        if not refs.competitions[game.competition_id].is_official:
            continue
        total += 1
        result = rules.derive_result(game)
        if result is None:
            no_result += 1
        elif result is Result.WIN:
            wins += 1
        elif result is Result.DRAW:
            draws += 1
        else:
            losses += 1
        shown = rules.shown_score(game, sport)
        if shown is not None:
            scored += shown[0]
            conceded += shown[1]
        if rules.is_clean_sheet(game, sport):
            clean_sheets += 1
    return Record(
        games=total,
        wins=wins,
        draws=draws,
        losses=losses,
        no_result=no_result,
        scored=scored,
        conceded=conceded,
        clean_sheets=clean_sheets,
    )
