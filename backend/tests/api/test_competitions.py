"""The list of a sport's competitions and a competition's page (T134), on the sample."""

from dataclasses import replace
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from maccabipedia.api.app import create_app
from maccabipedia.api.schemas.competition import CompetitionPage, CompetitionSeason
from maccabipedia.api.store.read_model import ReadModel
from maccabipedia.api.store.static import read_records
from maccabipedia.api.store.store import Store
from maccabipedia.domain import shelf
from maccabipedia.domain.enums import Sport


def _page(store: Store, sport: Sport, name: str) -> CompetitionPage:
    row = next(row for row in store.competitions(sport).competitions if row.name == name)
    page = store.competition(sport, row.id)
    assert page is not None
    return page


def _season(page: CompetitionPage, label: str) -> CompetitionSeason:
    return next(each for each in page.seasons if each.season.label == label)


@pytest.mark.parametrize(
    ("result", "expected"),
    [
        ("גמר", True),
        ("מקום 2", True),
        ("חצי גמר", False),
        ("רבע גמר", False),
        ("גמר*", False),
        ("בית הגמר", False),
        ("שלב הבתים - מקום 2", False),
        ("מקום 1-2", False),
        ("זכיה", False),
        (None, False),
    ],
)
def test_only_a_final_lost_or_a_second_place_is_runner_up(
    result: str | None, expected: bool
) -> None:
    assert shelf.is_runner_up(result) is expected


# Football State Cup in the sample: one game (1976/77, the title), a title of 1937/38 with no
# game, and 1966/68 with two editions, won in 1966/67 and lost in the final of 1967/68.
def test_a_season_with_a_result_and_no_game_is_a_row_and_two_editions_are_one(
    sample_store: Store,
) -> None:
    page = _page(sample_store, Sport.FOOTBALL, "גביע המדינה")
    assert [each.season.label for each in page.seasons] == ["1976/77", "1966/68", "1937/38"]
    assert (page.seasons_count, page.won, page.runner_up) == (3, 3, 1)
    two = _season(page, "1966/68")
    assert (two.games, two.wins, two.draws, two.losses) == (0, 0, 0, 0)
    assert [(a.edition, a.title, a.stage) for a in two.achievements] == [
        ("1966/67", "trophy", None),
        ("1967/68", None, "גמר"),
    ]
    assert two.title_game is None


# The sample's league of 1976/77 in basketball is under its old name, that of 2011/12 under the
# new one: 2 + 9 games.
def test_a_renamed_competition_is_one_page_under_its_latest_name(sample_store: Store) -> None:
    page = _page(sample_store, Sport.BASKETBALL, "ליגת העל")
    assert page.names == ["הליגה הלאומית"]
    assert page.view.record.games == 11
    assert [(each.name, each.games) for each in page.seasons] == [
        ("ליגת העל", 9),
        ("הליגה הלאומית", 2),
    ]
    assert page.cup == "plate"
    old = _season(page, "1976/77")
    assert old.title_game is not None and old.title_game.title == "championship"
    assert page.view.competitions == []
    assert page.view.leaders is not None
    assert [kind.kind for kind in page.view.leaders.kinds] == ["all"]


@pytest.mark.parametrize("sport", list(Sport))
def test_a_page_adds_up_to_its_card_and_a_short_one_has_no_memory_or_leaders(
    sample_store: Store, sport: Sport
) -> None:
    listed = sample_store.competitions(sport).competitions
    order = [(-row.record.games, row.name) for row in listed]
    assert order == sorted(order) and order
    for card in listed:
        page = sample_store.competition(sport, card.id)
        every = sample_store.competition_games(sport, card.id)
        assert page is not None and every is not None
        assert (page.name, page.cup, page.view.record) == (card.name, card.cup, card.record)
        assert (page.won, page.runner_up) == (card.won, card.runner_up)
        assert page.seasons_count == card.seasons_count == len(page.seasons)
        assert (card.first_season, card.last_season) == (
            page.seasons[-1].season,
            page.seasons[0].season,
        )
        assert sum(each.games for each in page.seasons) == card.record.games == len(every.games)
        assert page.games == every.games[:10]
        short = card.record.games <= 5
        assert (page.view.memory is None) == short
        if short:
            assert page.view.leaders is None
            assert sample_store.competition_leaders(sport, card.id, "all", "appearances") is None


def test_the_last_title_is_the_newest_season_won_and_null_when_none(sample_store: Store) -> None:
    rows = [
        (sport, row) for sport in Sport for row in sample_store.competitions(sport).competitions
    ]
    for sport, row in rows:
        page = sample_store.competition(sport, row.id)
        assert page is not None
        titled = [
            each.season
            for each in page.seasons
            if any(a.title is not None for a in each.achievements)
        ]
        assert row.last_won == (titled[0] if titled else None)
        assert (row.last_won is None) == (row.won == 0)
    cup = next(r for s, r in rows if s is Sport.FOOTBALL and r.name == "גביע המדינה")
    assert cup.last_won is not None and cup.last_won.label == "1976/77"
    assert any(row.last_won is None for _, row in rows)


def test_a_title_with_no_game_gives_no_page(sample: Path) -> None:
    records = read_records(sample)
    volleyball = records.sports[Sport.VOLLEYBALL]
    second = next(c for c in volleyball.competitions if c.name == "ליגה ב")
    games = [game for game in volleyball.games if game.competition_id != second.id]
    ids = {game.id for game in games}
    kept = replace(
        volleyball,
        games=games,
        lineups=[row for row in volleyball.lineups if row.game_id in ids],
    )
    store = Store(ReadModel(replace(records, sports={**records.sports, Sport.VOLLEYBALL: kept})))
    assert any(row.competition_id == second.id for row in kept.achievements)
    assert second.group_id not in {
        row.id for row in store.competitions(Sport.VOLLEYBALL).competitions
    }
    assert store.competition(Sport.VOLLEYBALL, second.group_id) is None


def test_the_routes_and_their_404s(sample_store: Store) -> None:
    page = _page(sample_store, Sport.BASKETBALL, "ליגת העל")
    refs = sample_store.model.facts(Sport.BASKETBALL).refs
    member = next(c.id for c in refs.competitions.values() if c.group_id == page.id != c.id)
    unofficial = next(c.group_id for c in refs.competitions.values() if not c.is_official)
    with TestClient(create_app(lambda: sample_store)) as client:
        base = "/api/sports/basketball/competitions"
        assert client.get(base).status_code == 200
        for path in (f"{base}/{page.id}", f"{base}/{page.id}/games"):
            assert client.get(path).status_code == 200
        for wrong in (member, unofficial, 999999999):
            assert client.get(f"{base}/{wrong}").status_code == 404, wrong
            assert client.get(f"{base}/{wrong}/games").status_code == 404, wrong
        leaders = f"{base}/{page.id}/leaders"
        assert client.get(f"{leaders}/all/appearances").status_code == 200
        assert client.get(f"{leaders}/league/appearances").status_code == 404
        assert client.get(f"/api/sports/football/competitions/{page.id}").status_code == 404


def test_a_game_and_a_season_name_the_competitions_page(sample_store: Store) -> None:
    facts = sample_store.model.facts(Sport.FOOTBALL)
    official = [g for g in facts.games if facts.refs.competitions[g.competition_id].is_official]
    friendly = next(g for g in facts.games if g not in official)
    for game, has_page in ((official[0], True), (friendly, False)):
        detail = sample_store.game(Sport.FOOTBALL, game.id)
        assert detail is not None
        group_id = facts.refs.competitions[game.competition_id].group_id
        assert detail.competition_page_id == (group_id if has_page else None)
    season = sample_store.season_games(Sport.FOOTBALL, "2021-22")
    assert season is not None
    assert season.competition_pages == {
        game.competition.id: facts.refs.competitions[game.competition.id].group_id
        for game in season.games
        if game.competition.official
    }
    assert any(not game.competition.official for game in season.games)
