"""The list of a sport's venues (T146), on the sample."""

import pytest
from fastapi.testclient import TestClient

from maccabipedia.api.app import create_app
from maccabipedia.api.schemas.venue import VenueRow
from maccabipedia.api.store.store import Store
from maccabipedia.domain.enums import Sport
from maccabipedia.text.names import match_key


def _row(store: Store, sport: Sport, name: str) -> VenueRow:
    return next(row for row in store.venues(sport).venues if row.name == name)


@pytest.mark.parametrize("sport", list(Sport))
def test_the_list_counts_every_official_game_with_a_known_place(
    sample_store: Store, sport: Sport
) -> None:
    listed = sample_store.venues(sport)
    facts = sample_store.model.facts(sport)
    refs = facts.refs
    expected: dict[int, list[int]] = {}
    for game in facts.games:
        if game.venue_id is not None and refs.competitions[game.competition_id].is_official:
            expected.setdefault(refs.venues[game.venue_id].group_id, []).append(game.id)
    assert listed.sport is sport
    assert {row.id: row.record.games for row in listed.venues} == {
        venue: len(games) for venue, games in expected.items()
    }
    order = [(-row.record.games, row.name) for row in listed.venues]
    assert order == sorted(order) and order


def test_a_place_with_two_names_is_one_row_found_by_both(sample_store: Store) -> None:
    row = _row(sample_store, Sport.FOOTBALL, "אצטדיון בלומפילד")
    assert row.search == f"{match_key('אצטדיון בלומפילד')} {match_key('בלומפילד')}"
    assert (row.city, row.country) == ("תל אביב-יפו", "ישראל")
    assert (row.opened, row.seats) == (1932, 29400)


def test_the_hall_is_shown_by_the_owners_name_and_found_by_every_name(sample_store: Store) -> None:
    names = [row.name for row in sample_store.venues(Sport.BASKETBALL).venues]
    assert "יד אליהו" in names and "היכל נוקיה" not in names
    assert match_key("היכל נוקיה") in _row(sample_store, Sport.BASKETBALL, "יד אליהו").search


# The sample's league home games with a place, by hand: 1947/48 all 4 at בלומפילד (a home season);
# 1976/77 3 of 5 at בלומפילד and 2 at ימק"א (60%: nobody's); 1993/94 the only one at רמת גן.
# Home games, of every competition: all 8 at בלומפילד; 1 of 3 at רמת גן, 2 of 3 at ימק"א.
@pytest.mark.parametrize(
    ("name", "places", "home_seasons", "home_games"),
    [
        ("אצטדיון בלומפילד", ["home"], 1, 8),
        ("אצטדיון רמת גן", ["home", "neutral"], 1, 1),
        ('אצטדיון ימק"א', ["home", "away"], 0, 2),
        ("אצטדיון הקופסה", ["away"], 0, 0),
    ],
)
def test_what_was_played_there_and_the_seasons_it_was_home(
    sample_store: Store, name: str, places: list[str], home_seasons: int, home_games: int
) -> None:
    row = _row(sample_store, Sport.FOOTBALL, name)
    assert (row.places, row.home_seasons, row.home_games) == (places, home_seasons, home_games)


def test_the_route_answers_for_a_sport_and_refuses_another(sample_store: Store) -> None:
    with TestClient(create_app(lambda: sample_store)) as client:
        answer = client.get("/api/sports/football/venues")
        assert answer.status_code == 200 and answer.json()["sport"] == "football"
        assert client.get("/api/sports/chess/venues").status_code == 404
