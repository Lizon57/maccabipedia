"""The list of a sport's venues (T146) and the venue page (T148), on the sample."""

from dataclasses import replace
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from maccabipedia.api.app import create_app
from maccabipedia.api.schemas.venue import VenueRow
from maccabipedia.api.store.read_model import ReadModel
from maccabipedia.api.store.static import read_records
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


@pytest.mark.parametrize("sport", list(Sport))
def test_a_page_adds_up_to_its_card_and_a_short_one_has_no_memory_or_leaders(
    sample_store: Store, sport: Sport
) -> None:
    for card in sample_store.venues(sport).venues:
        page = sample_store.venue(sport, card.id)
        every = sample_store.venue_games(sport, card.id)
        assert page is not None and every is not None
        assert (page.id, page.name, page.view.record) == (card.id, card.name, card.record)
        assert (page.city, page.country) == (card.city, card.country)
        assert page.home_games == card.home_games
        assert page.games == every.games[: len(page.games)] and len(page.games) <= 10
        assert len(every.games) == card.record.games
        assert {game.venue_page_id for game in every.games} == {card.id}
        short = card.record.games <= 5
        if page.view.memory is not None:
            best = page.view.memory.biggest_win
            assert (card.biggest_win is None) == (best is None)
            if best is not None:
                assert card.biggest_win is not None
                assert (card.biggest_win.score, card.biggest_win.played_on) == (
                    best.score,
                    best.played_on,
                )
        assert (page.view.memory is None) == short
        if short:
            assert page.view.leaders is None
            assert sample_store.venue_leaders(sport, card.id, "all", "appearances") is None


def test_a_busy_place_has_the_games_to_remember_and_the_leaders(sample_store: Store) -> None:
    card = _row(sample_store, Sport.FOOTBALL, "אצטדיון בלומפילד")
    page = sample_store.venue(Sport.FOOTBALL, card.id)
    assert page is not None and page.view.memory is not None and page.view.leaders is not None
    full = sample_store.venue_leaders(Sport.FOOTBALL, card.id, "all", "appearances")
    assert full is not None and len(full.list.rows) == full.list.count > 0


def test_a_game_names_its_venues_page(sample_store: Store) -> None:
    card = _row(sample_store, Sport.FOOTBALL, "אצטדיון בלומפילד")
    every = sample_store.venue_games(Sport.FOOTBALL, card.id)
    assert every is not None
    game = sample_store.game(Sport.FOOTBALL, every.games[0].id)
    assert game is not None and game.venue_page_id == card.id


def test_a_members_id_an_unknown_one_and_another_sports_are_404(sample_store: Store) -> None:
    card = _row(sample_store, Sport.FOOTBALL, "אצטדיון בלומפילד")
    venues = sample_store.model.facts(Sport.FOOTBALL).refs.venues.values()
    member = next(v.id for v in venues if v.group_id == card.id and v.id != card.id)
    with TestClient(create_app(lambda: sample_store)) as client:
        base = "/api/sports/football/venues"
        for path in (f"{base}/{card.id}", f"{base}/{card.id}/games"):
            assert client.get(path).status_code == 200
        for path in (f"{base}/{member}", f"{base}/{member}/games", f"{base}/999999999"):
            assert client.get(path).status_code == 404, path
        assert client.get(f"{base}/{card.id}/leaders/all/appearances").status_code == 200
        assert client.get(f"/api/sports/basketball/venues/{card.id}").status_code == 404


def test_a_place_with_friendlies_only_has_no_page_and_no_link(sample: Path) -> None:
    records = read_records(sample)
    football = records.sports[Sport.FOOTBALL]
    friendlies = [c.model_copy(update={"is_official": False}) for c in football.competitions]
    sports = {**records.sports, Sport.FOOTBALL: replace(football, competitions=friendlies)}
    store = Store(ReadModel(replace(records, sports=sports)))
    game = next(g for g in store.model.facts(Sport.FOOTBALL).games if g.venue_id is not None)
    assert game.venue_id is not None
    place = store.model.facts(Sport.FOOTBALL).refs.venues[game.venue_id].group_id
    assert store.venue(Sport.FOOTBALL, place) is None
    detail = store.game(Sport.FOOTBALL, game.id)
    assert detail is not None and detail.venue is not None and detail.venue_page_id is None
