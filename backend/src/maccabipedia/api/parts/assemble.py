"""Dataset rows + rules -> response models. Store-agnostic and pure (D65).

Every store (static today, Postgres later) fills a `facts.Refs` and calls these functions, so the
derived facts (result, shown score, record) and the enum names are built in one place: every
table from an enum member to the name the API gives it is here, each from `enums.names`.
A reference missing from `Refs` raises `KeyError`: the build and CI (`mp-data check`)
guarantee it cannot happen, the start does not, so it is a bug, not a 404.
"""

from collections.abc import Container, Iterable, Sequence
from dataclasses import dataclass
from typing import Any

from maccabipedia.api.parts.facts import Refs, SportFacts
from maccabipedia.api.schemas.common import (
    AwardedName,
    CompetitionRef,
    GameSummary,
    HomeAwayName,
    OriginName,
    PenaltiesName,
    PersonRef,
    PlaceName,
    PositionName,
    Record,
    ResultName,
    Score,
    SeasonRef,
    TeamRef,
    TitleName,
    VenueRef,
)
from maccabipedia.api.schemas.game import Boxscore, GameDetail, GameItem, GameLink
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
from maccabipedia.domain.models import Competition, Game, Person, Profile, Season, Team
from maccabipedia.domain.season_slug import season_slug
from maccabipedia.text.names import is_placeholder_name

HOME_AWAY_NAMES: dict[HomeAway, HomeAwayName] = names(HomeAway)
PLACES: dict[HomeAway, PlaceName] = {
    HomeAway.HOME: "home",
    HomeAway.AWAY: "away",
    HomeAway.NEUTRAL: "neutral",
    HomeAway.RADIUS: "neutral",
}
PLACE_ORDER: tuple[PlaceName, ...] = ("home", "away", "neutral")
RESULT_NAMES: dict[Result, ResultName] = names(Result)
AWARDED_NAMES: dict[Awarded, AwardedName] = names(Awarded)
PENALTIES_NAMES: dict[Penalties, PenaltiesName] = names(Penalties)
POSITION_NAMES: dict[Position, PositionName] = names(Position)
FOOT_NAMES: dict[Foot, FootName] = names(Foot)
SONG_KIND_NAMES: dict[SongKind, SongKindName] = names(SongKind)


@dataclass(frozen=True)
class ProfileMarks:
    """The position and the three flags a profile gives; no profile gives none."""

    position: PositionName | None
    home_player: bool
    naturalized: bool
    foreign: bool

    @property
    def origin(self) -> OriginName | None:
        if self.home_player:
            return "home"
        if self.naturalized:
            return "naturalized"
        return "foreign" if self.foreign else None


def profile_marks(profile: Profile | None) -> ProfileMarks:
    if profile is None:
        return ProfileMarks(None, False, False, False)
    position = None if profile.position is None else POSITION_NAMES[profile.position]
    return ProfileMarks(position, profile.home_player, profile.naturalized, profile.foreign)


def person_ref(person: Person, pages: Container[int]) -> PersonRef:
    """A person as the API shows him; the wiki's stand-in names are marked `placeholder`.
    ``pages``: the people of the sport who have the page the name links to (`has_page`): a
    player's, or on a coach's mention the coach set."""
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
    """A game as a row of a list."""
    return GameSummary(**summary_fields(game, sport, refs))


def summary_fields(game: Game, sport: Sport, refs: Refs) -> dict[str, Any]:
    """The fields of `GameSummary`, for a model that adds its own and is then validated once.
    The shown score and the derived result come only through `rules`."""
    competition = refs.competitions[game.competition_id]
    opponent = refs.teams[game.opponent_id]
    venue = None if game.venue_id is None else refs.venues[game.venue_id]
    title: TitleName | None = shelf.won_kind(competition).value if game.won_title else None
    result = rules.derive_result(game)
    return dict(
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


def venue_page_id(game: Game, facts: SportFacts) -> int | None:
    """The page of the game's place, when it has one."""
    if game.venue_id is None:
        return None
    group_id = facts.refs.venues[game.venue_id].group_id
    return group_id if group_id in facts.pages.venues else None


def competition_page_id(competition: Competition, facts: SportFacts) -> int | None:
    """The page of the competition, when it has one: an unofficial one has none."""
    group_id = competition.group_id
    return group_id if competition.is_official and group_id in facts.pages.competitions else None


def game_link(game: Game, refs: Refs) -> GameLink:
    opponent = refs.teams[game.opponent_id]
    return GameLink(
        id=game.id,
        played_on=game.played_on,
        season=season_ref(refs.seasons[game.season_id]),
        opponent=team_ref(opponent),
    )


def game_detail(
    facts: SportFacts,
    game: Game,
    previous: Game | None,
    following: Game | None,
    box: Boxscore | None = None,
    items: Sequence[GameItem] = (),
) -> GameDetail:
    sport, refs = facts.sport, facts.refs
    return GameDetail(
        **dict(game_summary(game, sport, refs)),
        sport=sport,
        season=season_ref(refs.seasons[game.season_id]),
        crowd=game.crowd,
        played_score=_score(rules.played_score(game)),
        wiki_page_id=game.wiki_page_id,
        wiki_page_name=game.wiki_page_name,
        opponent_has_page=refs.teams[game.opponent_id].group_id in facts.pages.clubs,
        venue_page_id=venue_page_id(game, facts),
        competition_page_id=competition_page_id(refs.competitions[game.competition_id], facts),
        previous=None if previous is None else game_link(previous, refs),
        next=None if following is None else game_link(following, refs),
        items=list(items),
        boxscore=box,
    )


def achievement(row: AchievementRow, refs: Refs) -> Achievement:
    """A shelf entry. A won entry has a title and no stage (the title says it)."""
    competition = refs.competitions[row.competition_id]
    kind = shelf.title_kind(row.result, competition)
    title: TitleName | None = None if kind is None else kind.value
    return Achievement(
        competition=competition_ref(competition),
        edition=row.edition,
        stage=None if kind is not None else row.result,
        title=title,
    )


@dataclass(frozen=True, slots=True)
class Outcome:
    """What a record counts of one game, by `rules`."""

    result: Result | None
    shown: tuple[int, int] | None
    clean_sheet: bool


def outcome(game: Game, sport: Sport) -> Outcome:
    return Outcome(
        rules.derive_result(game),
        rules.shown_score(game, sport),
        rules.is_clean_sheet(game, sport),
    )


def tally(outcomes: Iterable[Outcome]) -> dict[str, int]:
    """The fields of a record over these games, whichever they are. A game with no shown score
    counts in `games` and `no_result` only."""
    total = wins = draws = losses = no_result = scored = conceded = clean_sheets = 0
    for each in outcomes:
        total += 1
        if each.result is None:
            no_result += 1
        elif each.result is Result.WIN:
            wins += 1
        elif each.result is Result.DRAW:
            draws += 1
        else:
            losses += 1
        if each.shown is not None:
            scored += each.shown[0]
            conceded += each.shown[1]
        clean_sheets += each.clean_sheet
    return {
        "games": total,
        "wins": wins,
        "draws": draws,
        "losses": losses,
        "no_result": no_result,
        "scored": scored,
        "conceded": conceded,
        "clean_sheets": clean_sheets,
    }


def official_record(games: Iterable[Game], sport: Sport, refs: Refs) -> Record:
    """A record over official games only (D82): a season's, or Maccabi's against one club."""
    official = rules.official_games(games, refs.competitions)
    return Record(**tally(outcome(game, sport) for game in official))
