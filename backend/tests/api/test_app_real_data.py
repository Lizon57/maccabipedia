"""The full app on `data/static/` (smoke): every endpoint over real data."""

from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from maccabipedia.api.app import default_app

SPORTS = ["football", "basketball", "volleyball"]


@pytest.fixture(scope="module")
def client() -> Iterator[TestClient]:
    with TestClient(default_app()) as test_client:
        yield test_client


def _first_season_slug(client: TestClient, sport: str) -> str | None:
    seasons = client.get(f"/api/sports/{sport}/seasons").json()
    return str(seasons[0]["season"]["slug"]) if seasons else None


def test_health_and_sports(client: TestClient) -> None:
    assert client.get("/api/health").json() == {"status": "ok"}
    sports = client.get("/api/sports").json()
    assert [item["sport"] for item in sports] == SPORTS


@pytest.mark.parametrize("sport", SPORTS)
def test_each_sport_season_and_game(client: TestClient, sport: str) -> None:
    seasons = client.get(f"/api/sports/{sport}/seasons")
    assert seasons.status_code == 200
    for item in seasons.json():
        record = item["record"]
        assert (
            record["wins"] + record["draws"] + record["losses"] + record["no_result"]
            == (record["games"])
        )
    slug = _first_season_slug(client, sport)
    if slug is None:
        pytest.skip(f"no {sport} games in the data")
    page = client.get(f"/api/sports/{sport}/seasons/{slug}/games")
    assert page.status_code == 200
    first = page.json()["games"][0]
    game = client.get(f"/api/sports/{sport}/games/{first['id']}")
    assert game.status_code == 200
    assert game.json()["id"] == first["id"]
    assert game.json()["sport"] == sport


def test_next_links_back_through_previous(client: TestClient) -> None:
    page = client.get("/api/sports/football/seasons/1993-94/games").json()
    game = client.get(f"/api/sports/football/games/{page['games'][0]['id']}").json()
    following = game["next"]
    assert following is not None
    back = client.get(f"/api/sports/football/games/{following['id']}").json()
    assert back["previous"]["id"] == game["id"]


def test_known_facts(client: TestClient) -> None:
    page = client.get("/api/sports/basketball/seasons/1976-77/games").json()
    assert page["record"]["games"] == len(page["games"]) == 42
    by_page_id = {}
    for sport in ("basketball", "football"):
        for season in client.get(f"/api/sports/{sport}/seasons").json():
            slug = season["season"]["slug"]
            for summary in client.get(f"/api/sports/{sport}/seasons/{slug}/games").json()["games"]:
                game = client.get(f"/api/sports/{sport}/games/{summary['id']}").json()
                by_page_id[game["wiki_page_id"]] = game
    awarded = by_page_id[64609]
    assert awarded["awarded"] == "win"
    assert awarded["score"] == {"maccabi": 2, "opponent": 1}
    assert awarded["played_score"] is None
    assert awarded["result"] == "win"
    cup = by_page_id[8979]
    assert cup["score"] == {"maccabi": 3, "opponent": 3}
    assert cup["penalties"] == "won"
    assert cup["result"] == "win"


def test_404s(client: TestClient) -> None:
    assert client.get("/api/sports/handball/seasons").status_code == 404
    assert client.get("/api/sports/football/seasons/1976/games").status_code == 404
    assert client.get("/api/sports/football/games/999999999").status_code == 404
