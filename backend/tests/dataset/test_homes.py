"""Maccabi's homes (T146): a place that was home for a whole season, one case per rule."""

from datetime import date

from maccabipedia.domain.enums import HomeAway
from maccabipedia.domain.homes import home_seasons
from maccabipedia.domain.models import Competition, Game, Venue

OURS, OTHER, OLD_NAME = 1, 2, 3
LEAGUE, CUP = 10, 11
NEWEST = 99


def _venue(row_id: int, group_id: int) -> Venue:
    return Venue(
        id=row_id,
        name=f"n{row_id}",
        group_id=group_id,
        group_name=f"n{group_id}",
        city=None,
        country=None,
        opened=None,
        seats=None,
    )


VENUES = {OURS: _venue(OURS, 1), OTHER: _venue(OTHER, 2), OLD_NAME: _venue(OLD_NAME, 1)}


def _competition(row_id: int, *, league: bool) -> Competition:
    return Competition(
        id=row_id,
        name=f"c{row_id}",
        current_name=None,
        is_league=league,
        is_cup=not league,
        is_international=False,
        is_official=True,
        is_second_tier=False,
        shelf_rank=None,
        group_id=row_id,
    )


COMPETITIONS = {LEAGUE: _competition(LEAGUE, league=True), CUP: _competition(CUP, league=False)}


def games(
    *venues: int | None,
    season: int = 5,
    competition: int = LEAGUE,
    place: HomeAway = HomeAway.HOME,
) -> list[Game]:
    return [
        Game(
            id=index,
            season_id=season,
            played_on=date(1976, 9, 1),
            kickoff=None,
            competition_id=competition,
            fixture=None,
            opponent_id=1,
            home_away=place,
            venue_id=venue,
            crowd=None,
            score_maccabi=None,
            score_opponent=None,
            penalties=None,
            awarded=None,
            awarded_maccabi=None,
            awarded_opponent=None,
            won_title=False,
            wiki_page_id=index,
            wiki_page_name="",
        )
        for index, venue in enumerate(venues)
    ]


def homes(*seasons: list[Game]) -> dict[int, int]:
    played = [game for season in seasons for game in season]
    return home_seasons(played, COMPETITIONS, VENUES, NEWEST)


def test_three_in_four_is_a_whole_season_and_less_is_not() -> None:
    assert homes(games(OURS, OURS, OURS, OTHER)) == {1: 1}
    assert homes(games(OURS, OURS, OTHER)) == {}


def test_seasons_add_up_under_every_name_of_the_place() -> None:
    assert homes(games(OURS, OLD_NAME), games(OLD_NAME, season=6), games(OTHER, season=7)) == {
        1: 2,
        2: 1,
    }


def test_half_the_places_must_be_known() -> None:
    assert homes(games(OURS, OURS, None, None)) == {1: 1}
    assert homes(games(OURS, OURS, None, None, None)) == {}
    assert homes(games(None)) == {}


def test_only_league_games_at_home_count() -> None:
    assert homes(games(OURS, competition=CUP)) == {}
    assert homes(games(OURS, place=HomeAway.AWAY), games(OURS, place=HomeAway.RADIUS)) == {}
    # cup games elsewhere take nothing from a home
    assert homes(games(OURS), games(OTHER, OTHER, competition=CUP)) == {1: 1}


def test_the_newest_season_is_not_whole_yet() -> None:
    assert homes(games(OURS, season=NEWEST)) == {}
