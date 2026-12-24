"""Dataset rows + rules -> response models. Store-agnostic and pure (D65).

Every store (static today, Postgres later) fills a `Refs` and calls these functions, so the
derived facts (result, shown score, record) and the enum names are built in one place.
A reference missing from `Refs` raises `KeyError`: the build and CI (`mp-data check`)
guarantee it cannot happen, the start does not, so it is a bug, not a 404.
"""

from collections.abc import Container, Iterable, Mapping
from dataclasses import dataclass

from maccabipedia.api.schemas import (
    Achievement,
    AwardedName,
    Boxscore,
    CompetitionRef,
    GameDetail,
    GameLink,
    GameSummary,
    HomeAwayName,
    PenaltiesName,
    PersonRef,
    Record,
    ResultName,
    Score,
    SeasonRef,
    TeamRef,
    TitleName,
    VenueRef,
)
from maccabipedia.domain import rules, shelf
from maccabipedia.domain.enums import Awarded, HomeAway, Penalties, Result, Sport
from maccabipedia.domain.models import Achievement as AchievementRow
from maccabipedia.domain.models import Competition, Game, Person, Season, Team, Venue
from maccabipedia.domain.season_slug import season_slug
from maccabipedia.text.names import is_placeholder_name

HOME_AWAY_NAMES: dict[HomeAway, HomeAwayName] = {
    HomeAway.HOME: "home",
    HomeAway.AWAY: "away",
    HomeAway.NEUTRAL: "neutral",
    HomeAway.RADIUS: "radius",
}
RESULT_NAMES: dict[Result, ResultName] = {
    Result.WIN: "win",
    Result.DRAW: "draw",
    Result.LOSS: "loss",
}
AWARDED_NAMES: dict[Awarded, AwardedName] = {Awarded.WIN: "win", Awarded.LOSS: "loss"}
PENALTIES_NAMES: dict[Penalties, PenaltiesName] = {
    Penalties.WON: "won",
    Penalties.LOST: "lost",
}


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


def _result_fields(game: Game, sport: Sport) -> dict[str, object]:
    """The shown score and the derived result of a summary, derived only through `rules`."""
    result = rules.derive_result(game)
    return {
        "score": _score(rules.shown_score(game, sport)),
        "result": None if result is None else RESULT_NAMES[result],
        "awarded": None if game.awarded is None else AWARDED_NAMES[game.awarded],
        "penalties": None if game.penalties is None else PENALTIES_NAMES[game.penalties],
    }


def _summary_fields(game: Game, sport: Sport, refs: Refs) -> dict[str, object]:
    competition = refs.competitions[game.competition_id]
    opponent = refs.teams[game.opponent_id]
    venue = None if game.venue_id is None else refs.venues[game.venue_id]
    title: TitleName | None = (
        shelf.won_kind(competition.is_league).value if game.won_title else None
    )
    return {
        "id": game.id,
        "played_on": game.played_on,
        "kickoff": game.kickoff,
        "competition": competition_ref(competition),
        "fixture": game.fixture,
        "opponent": TeamRef(id=opponent.id, name=opponent.name),
        "home_away": None if game.home_away is None else HOME_AWAY_NAMES[game.home_away],
        "venue": None if venue is None else VenueRef(id=venue.id, name=venue.name),
        "title": title,
        **_result_fields(game, sport),
    }


def game_summary(game: Game, sport: Sport, refs: Refs) -> GameSummary:
    return GameSummary.model_validate(_summary_fields(game, sport, refs))


def game_link(game: Game, refs: Refs) -> GameLink:
    opponent = refs.teams[game.opponent_id]
    return GameLink(
        id=game.id,
        played_on=game.played_on,
        season=season_ref(refs.seasons[game.season_id]),
        opponent=TeamRef(id=opponent.id, name=opponent.name),
    )


def game_detail(
    game: Game,
    sport: Sport,
    refs: Refs,
    previous: Game | None,
    next_game: Game | None,
    boxscore: Boxscore | None = None,
) -> GameDetail:
    played = (
        None
        if game.score_maccabi is None or game.score_opponent is None
        else Score(maccabi=game.score_maccabi, opponent=game.score_opponent)
    )
    return GameDetail.model_validate(
        {
            **_summary_fields(game, sport, refs),
            "sport": sport,
            "season": season_ref(refs.seasons[game.season_id]),
            "crowd": game.crowd,
            "played_score": played,
            "wiki_page_id": game.wiki_page_id,
            "wiki_page_name": game.wiki_page_name,
            "previous": None if previous is None else game_link(previous, refs),
            "next": None if next_game is None else game_link(next_game, refs),
            "boxscore": boxscore,
        }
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


def season_record(games: Iterable[Game], sport: Sport, refs: Refs) -> Record:
    """A season's record over its official games only (D82). A game with no shown score counts
    in `games` and `no_result` only; clean sheets follow `rules.is_clean_sheet`."""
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
