import re
from datetime import date
from enum import Enum
from typing import get_args

import pytest

from maccabipedia.api.parts import assemble
from maccabipedia.api.parts.facts import Refs
from maccabipedia.api.schemas.common import (
    SEASON_SLUG_PATTERN,
    AwardedName,
    HomeAwayName,
    PenaltiesName,
    PositionName,
    Record,
    ResultName,
    Score,
)
from maccabipedia.api.schemas.player import FootName
from maccabipedia.api.schemas.song import SongKindName
from maccabipedia.domain import shelf
from maccabipedia.domain.enums import Awarded, HomeAway, Penalties, Sport
from maccabipedia.domain.models import Achievement, Competition, Game, Season, Team, Venue
from maccabipedia.domain.season_slug import season_label, season_slug
from maccabipedia.domain.shelf import TitleKind
from tests.api.facts import facts_of

SPORTS = list(Sport)
DEFAULT_AWARDED = {
    Sport.FOOTBALL: 3,
    Sport.BASKETBALL: 20,
    Sport.VOLLEYBALL: 3,
}

SEASON = Season(id=5, label="1976/77", start_year=1976)
OTHER_SEASON = Season(id=6, label="1937", start_year=1937)
TEAM = Team(
    id=10, name="הפועל חיפה", country=None, wiki_group=None, group_id=10, group_name="הפועל חיפה"
)
COMPETITION = Competition(
    id=20,
    name="ליגה",
    current_name=None,
    is_league=True,
    is_cup=False,
    is_international=False,
    is_official=True,
    is_second_tier=False,
    shelf_rank=None,
    group_id=20,
)
UNOFFICIAL = Competition(
    id=21,
    name="גביע ידידות",
    current_name=None,
    is_league=False,
    is_cup=True,
    is_international=False,
    is_official=False,
    is_second_tier=False,
    shelf_rank=None,
    group_id=21,
)
CUP = Competition(
    id=22,
    name="גביע המדינה",
    current_name=None,
    is_league=False,
    is_cup=True,
    is_international=False,
    is_official=True,
    is_second_tier=False,
    shelf_rank=None,
    group_id=22,
)
VENUE = Venue(id=30, name="בלומפילד", group_id=30)
REFS = Refs(
    seasons={5: SEASON, 6: OTHER_SEASON},
    teams={10: TEAM},
    competitions={20: COMPETITION, 21: UNOFFICIAL, 22: CUP},
    venues={30: VENUE},
)


def make_game(
    *,
    id: int = 1,
    home_away: HomeAway | None = HomeAway.HOME,
    venue_id: int | None = 30,
    score: tuple[int, int] | None = None,
    penalties: Penalties | None = None,
    awarded: Awarded | None = None,
    awarded_score: tuple[int, int] | None = None,
    season_id: int = 5,
    competition_id: int = 20,
    played_on: date = date(1976, 12, 9),
    won_title: bool = False,
) -> Game:
    return Game(
        id=id,
        season_id=season_id,
        played_on=played_on,
        kickoff="17:00",
        competition_id=competition_id,
        fixture="מחזור 3",
        opponent_id=10,
        home_away=home_away,
        venue_id=venue_id,
        crowd=1500,
        score_maccabi=None if score is None else score[0],
        score_opponent=None if score is None else score[1],
        penalties=penalties,
        awarded=awarded,
        awarded_maccabi=None if awarded_score is None else awarded_score[0],
        awarded_opponent=None if awarded_score is None else awarded_score[1],
        won_title=won_title,
        wiki_page_id=900 + id,
        wiki_page_name=f'משחק:{id} "x"',
    )


@pytest.mark.parametrize("sport", SPORTS)
def test_summary_fields(sport: Sport) -> None:
    summary = assemble.game_summary(make_game(score=(2, 1)), sport, REFS)
    assert summary.id == 1
    assert summary.played_on == date(1976, 12, 9)
    assert summary.kickoff == "17:00"
    assert summary.fixture == "מחזור 3"
    assert (summary.competition.id, summary.competition.name) == (20, "ליגה")
    assert (summary.opponent.id, summary.opponent.name) == (10, "הפועל חיפה")
    assert summary.venue is not None
    assert (summary.venue.id, summary.venue.name) == (30, "בלומפילד")
    assert summary.home_away == "home"


@pytest.mark.parametrize("sport", SPORTS)
def test_played_score_and_the_api_strings_of_awarded_and_penalties(sport: Sport) -> None:
    """The rules themselves (result, shown and awarded score) are proved in
    ``dataset/test_rules.py``; here only what assembly adds: the strings, the score box and
    ``played_score``, which is null for an awarded game."""
    detail = assemble.game_detail(facts_of(sport, refs=REFS), make_game(score=(3, 3)), None, None)
    assert detail.played_score == Score(maccabi=3, opponent=3)
    assert detail.score == detail.played_score
    assert (detail.awarded, detail.penalties) == (None, None)

    shoot_out = assemble.game_detail(
        facts_of(sport, refs=REFS), make_game(score=(3, 3), penalties=Penalties.LOST), None, None
    )
    assert (shoot_out.penalties, shoot_out.result) == ("lost", "loss")

    awarded = assemble.game_detail(
        facts_of(sport, refs=REFS), make_game(awarded=Awarded.WIN, awarded_score=(2, 1)), None, None
    )
    assert (awarded.awarded, awarded.result) == ("win", "win")
    assert awarded.score == Score(maccabi=2, opponent=1)
    assert awarded.played_score is None

    unplayed = assemble.game_detail(facts_of(sport, refs=REFS), make_game(), None, None)
    assert (unplayed.score, unplayed.result, unplayed.played_score) == (None, None, None)


@pytest.mark.parametrize("sport", SPORTS)
@pytest.mark.parametrize(
    ("home_away", "name"),
    [
        (HomeAway.HOME, "home"),
        (HomeAway.AWAY, "away"),
        (HomeAway.NEUTRAL, "neutral"),
        (HomeAway.RADIUS, "radius"),
    ],
)
def test_home_away_names(sport: Sport, home_away: HomeAway, name: str) -> None:
    summary = assemble.game_summary(make_game(home_away=home_away), sport, REFS)
    assert summary.home_away == name


@pytest.mark.parametrize("sport", SPORTS)
def test_venue_null(sport: Sport) -> None:
    summary = assemble.game_summary(make_game(venue_id=None), sport, REFS)
    assert summary.venue is None


@pytest.mark.parametrize("sport", SPORTS)
def test_detail_extras_and_links(sport: Sport) -> None:
    previous = make_game(id=2, season_id=6, played_on=date(1937, 1, 1))
    following = make_game(id=3, played_on=date(1977, 1, 1))
    detail = assemble.game_detail(
        facts_of(sport, refs=REFS), make_game(score=(1, 0)), previous, following
    )
    assert detail.sport == sport
    assert detail.season == assemble.season_ref(SEASON)
    assert detail.crowd == 1500
    assert detail.wiki_page_id == 901
    assert detail.wiki_page_name == 'משחק:1 "x"'  # exact, not normalised
    assert detail.previous is not None
    assert detail.previous.id == 2
    assert detail.previous.played_on == date(1937, 1, 1)
    assert detail.previous.season.slug == "1937"
    assert detail.previous.opponent.name == "הפועל חיפה"
    assert detail.next == assemble.game_link(following, REFS)
    assert detail.next is not None
    assert detail.next.season.slug == "1976-77"

    alone = assemble.game_detail(facts_of(sport, refs=REFS), make_game(), None, None)
    assert alone.previous is None
    assert alone.next is None


def test_missing_reference_is_a_key_error() -> None:
    game = make_game(season_id=99)
    with pytest.raises(KeyError):
        assemble.game_link(game, REFS)


@pytest.mark.parametrize("sport", SPORTS)
def test_record_sums(sport: Sport) -> None:
    n = DEFAULT_AWARDED[sport]
    games = [
        make_game(id=1, score=(2, 1)),  # win
        make_game(id=2, score=(1, 1)),  # draw
        make_game(id=3, score=(0, 4)),  # loss
        make_game(id=4),  # no score
        make_game(id=5, awarded=Awarded.WIN),  # awarded win, default score: a clean sheet
        make_game(id=6, awarded=Awarded.LOSS, awarded_score=(0, 2)),  # awarded loss, override
        make_game(id=7, score=(5, 5), penalties=Penalties.WON),  # penalties win
    ]
    assert assemble.official_record(games, sport, REFS) == Record(
        games=7,
        wins=3,
        draws=1,
        losses=2,
        no_result=1,
        scored=2 + 1 + 0 + n + 0 + 5,
        conceded=1 + 1 + 4 + 0 + 2 + 5,
        clean_sheets=1,
    )


def test_record_of_nothing_is_zero() -> None:
    assert assemble.official_record([], Sport.FOOTBALL, REFS) == Record(
        games=0, wins=0, draws=0, losses=0, no_result=0, scored=0, conceded=0, clean_sheets=0
    )


@pytest.mark.parametrize("sport", SPORTS)
def test_record_counts_official_games_only(sport: Sport) -> None:
    games = [
        make_game(id=1, score=(2, 0)),
        make_game(id=2, score=(9, 0), competition_id=21),  # unofficial: not counted at all
        make_game(id=3, competition_id=21),
    ]
    assert assemble.official_record(games, sport, REFS) == Record(
        games=1, wins=1, draws=0, losses=0, no_result=0, scored=2, conceded=0, clean_sheets=1
    )


@pytest.mark.parametrize("sport", SPORTS)
def test_clean_sheets(sport: Sport) -> None:
    def sheets(*games: Game) -> int:
        return assemble.official_record(games, sport, REFS).clean_sheets

    assert sheets(make_game(score=(1, 0))) == 1
    assert sheets(make_game(awarded=Awarded.WIN)) == 1
    assert sheets(make_game(awarded=Awarded.LOSS)) == 0
    assert sheets(make_game()) == 0
    assert sheets(make_game(score=(0, 1))) == 0


@pytest.mark.parametrize("sport", SPORTS)
def test_record_adds_up(sport: Sport) -> None:
    games = [make_game(id=1, score=(1, 0)), make_game(id=2), make_game(id=3, awarded=Awarded.LOSS)]
    r = assemble.official_record(games, sport, REFS)
    assert r.wins + r.draws + r.losses + r.no_result == r.games


def _entry(competition_id: int, result: str | None) -> Achievement:
    return Achievement(
        season_id=5,
        competition_id=competition_id,
        edition=None,
        result=result,
        wiki_page_id=1,
        wiki_page_name="x",
    )


def test_achievement_title_kinds() -> None:
    league = assemble.achievement(_entry(20, "זכיה"), REFS)
    assert (league.title, league.stage, league.competition.name) == ("championship", None, "ליגה")
    cup = assemble.achievement(_entry(22, "זכיה"), REFS)
    assert (cup.title, cup.stage) == ("trophy", None)


@pytest.mark.parametrize(
    ("score", "result"),
    [((2, 1), "win"), ((1, 1), "draw"), ((0, 3), "loss")],
)
def test_a_title_game_has_a_title_whatever_the_result(score: tuple[int, int], result: str) -> None:
    league = assemble.game_summary(make_game(score=score, won_title=True), Sport.FOOTBALL, REFS)
    assert (league.title, league.result) == ("championship", result)
    cup = assemble.game_summary(
        make_game(score=score, won_title=True, competition_id=22), Sport.FOOTBALL, REFS
    )
    assert (cup.title, cup.result) == ("trophy", result)


def test_a_game_without_the_mark_has_no_title() -> None:
    summary = assemble.game_summary(make_game(score=(2, 1)), Sport.FOOTBALL, REFS)
    assert summary.title is None
    detail = assemble.game_detail(
        facts_of(Sport.FOOTBALL, refs=REFS), make_game(won_title=True), None, None
    )
    assert detail.title == "championship"


def test_won_kind_is_the_one_rule() -> None:
    assert shelf.won_kind(COMPETITION) is TitleKind.CHAMPIONSHIP
    assert shelf.won_kind(COMPETITION.model_copy(update={"is_second_tier": True})) is (
        TitleKind.PROMOTION
    )
    assert shelf.won_kind(CUP) is TitleKind.TROPHY


def test_achievement_stage_and_unknown() -> None:
    reached = assemble.achievement(_entry(22, "חצי גמר"), REFS)
    assert (reached.title, reached.stage) == (None, "חצי גמר")
    unknown = assemble.achievement(_entry(22, None), REFS)
    assert (unknown.title, unknown.stage) == (None, None)


def test_competition_ref_carries_the_official_flag() -> None:
    assert assemble.competition_ref(COMPETITION).official is True
    assert assemble.competition_ref(UNOFFICIAL).official is False


def test_competition_ref_carries_the_kind() -> None:
    assert assemble.competition_ref(COMPETITION).kind == "league"
    assert assemble.competition_ref(CUP).kind == "cup"
    assert assemble.game_summary(make_game(), Sport.FOOTBALL, REFS).competition.kind == "league"


@pytest.mark.parametrize(
    ("label", "slug"),
    [("1976/77", "1976-77"), ("1999/00", "1999-00"), ("1937", "1937")],
)
def test_season_slug_and_label(label: str, slug: str) -> None:
    assert season_slug(label) == slug
    assert season_label(slug) == label
    assert re.fullmatch(SEASON_SLUG_PATTERN, slug)


def test_season_ref() -> None:
    ref = assemble.season_ref(Season(id=7, label="1999/00", start_year=1999))
    assert (ref.id, ref.label, ref.slug, ref.start_year) == (7, "1999/00", "1999-00", 1999)


@pytest.mark.parametrize("sport", SPORTS)
def test_a_blank_home_away_is_null(sport: Sport) -> None:
    game = make_game(home_away=None)
    assert assemble.game_summary(game, sport, REFS).home_away is None


@pytest.mark.parametrize(
    ("table", "literal"),
    [
        (assemble.HOME_AWAY_NAMES, HomeAwayName),
        (assemble.RESULT_NAMES, ResultName),
        (assemble.AWARDED_NAMES, AwardedName),
        (assemble.PENALTIES_NAMES, PenaltiesName),
        (assemble.POSITION_NAMES, PositionName),
        (assemble.FOOT_NAMES, FootName),
        (assemble.SONG_KIND_NAMES, SongKindName),
    ],
    ids=["home_away", "result", "awarded", "penalties", "position", "foot", "song_kind"],
)
def test_an_enum_name_table_is_the_literal_the_schema_declares(
    table: dict[Enum, str], literal: object
) -> None:
    """A table is built from the enum, a schema declares its `Literal` by hand: they must agree,
    so a member added to one cannot be missing from the other."""
    assert set(table.values()) == set(get_args(literal))
    assert len(set(table.values())) == len(table) == len(type(next(iter(table))))
