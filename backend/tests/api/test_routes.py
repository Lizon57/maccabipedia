"""Routes over the fake store: they depend only on `Store`."""

import hashlib
import re
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from maccabipedia.api.app import create_app, spec_text
from tests.api.fake_store import (
    BASKETBALL_GAME_ID,
    FOOTBALL_GAME_ID,
    FOOTBALL_PREVIOUS_ID,
    SONG_ID,
    FakeStore,
)


@pytest.fixture(scope="module")
def client() -> Iterator[TestClient]:
    with TestClient(create_app(FakeStore)) as test_client:
        yield test_client


def test_health(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    body = response.json()
    assert list(body) == ["status", "data_version", "openapi_sha256"]
    assert body["status"] == "ok"
    assert body["data_version"] == FakeStore().data_version()
    assert re.fullmatch("[0-9a-f]{64}", body["openapi_sha256"])
    assert (
        body["openapi_sha256"]
        == hashlib.sha256(spec_text(create_app(FakeStore)).encode()).hexdigest()
    )


def test_list_sports(client: TestClient) -> None:
    response = client.get("/api/sports")
    assert response.status_code == 200
    assert [item["sport"] for item in response.json()] == ["football", "basketball", "volleyball"]


def test_list_seasons_ascending_with_single_year(client: TestClient) -> None:
    response = client.get("/api/sports/football/seasons")
    assert response.status_code == 200
    slugs = [item["season"]["slug"] for item in response.json()]
    assert slugs == ["1937", "1993-94"]


def test_list_seasons_empty_for_sport_without_games(client: TestClient) -> None:
    response = client.get("/api/sports/volleyball/seasons")
    assert response.status_code == 200
    assert response.json() == []


@pytest.mark.parametrize(("slug", "games"), [("1993-94", 2), ("1937", 1)])
def test_season_games(client: TestClient, slug: str, games: int) -> None:
    response = client.get(f"/api/sports/football/seasons/{slug}/games")
    assert response.status_code == 200
    body = response.json()
    assert body["sport"] == "football"
    assert body["season"]["slug"] == slug
    assert len(body["games"]) == games
    assert body["record"]["games"] == games
    assert body["record"]["clean_sheets"] == 0
    assert body["games"][0]["competition"]["official"] is True
    assert body["games"][0]["competition"]["kind"] == "cup"
    assert [a["competition"]["name"] for a in body["achievements"]] == (
        ["ליגה לאומית", "גביע המדינה", "גביע הטוטו"] if slug == "1993-94" else []
    )


def test_achievements_shape(client: TestClient) -> None:
    body = client.get("/api/sports/football/seasons/1993-94/games").json()
    assert body["achievements"][0] == {
        "competition": {"id": 11, "name": "ליגה לאומית", "official": True, "kind": "league"},
        "stage": "מקום 2",
        "title": None,
    }
    assert body["achievements"][1]["title"] == "trophy"
    assert body["achievements"][1]["stage"] is None


def test_get_game_with_previous_and_hebrew_unescaped(client: TestClient) -> None:
    response = client.get(f"/api/sports/football/games/{FOOTBALL_GAME_ID}")
    assert response.status_code == 200
    body = response.json()
    assert body["id"] == FOOTBALL_GAME_ID
    assert body["previous"]["id"] == FOOTBALL_PREVIOUS_ID
    assert body["next"] is None
    assert body["penalties"] == "won"
    assert "גביע המדינה" in response.text
    assert "\\u" not in response.text


@pytest.mark.parametrize(
    "path",
    [
        "/api/sports/handball/seasons",
        "/api/sports/handball/seasons/1993-94/games",
        "/api/sports/handball/games/1042",
        "/api/sports/football/seasons/1976-1977/games",
        "/api/sports/football/seasons/76-77/games",
        "/api/sports/football/seasons/1976-7/games",
        "/api/sports/football/seasons/1976_77/games",
        "/api/sports/football/seasons/1976/games",
        "/api/sports/football/seasons/2030-31/games",
        "/api/sports/basketball/seasons/1993-94/games",
        "/api/sports/football/games/abc",
        "/api/sports/football/games/999999",
        f"/api/sports/football/games/{BASKETBALL_GAME_ID}",
        "/api/songs/999999",
        "/api/songs/abc",
        "/api/sports/football/opponents/1",
        "/api/sports/basketball/opponents/593",  # another sport's club
        "/api/sports/football/opponents/abc",
    ],
)
def test_bad_or_unknown_path_is_404(client: TestClient, path: str) -> None:
    response = client.get(path)
    assert response.status_code == 404
    assert response.json() == {"detail": "Not Found"}


def test_an_opponent_answers_for_its_sport_only(client: TestClient) -> None:
    response = client.get("/api/sports/football/opponents/593")
    assert response.status_code == 200
    assert response.json()["views"][0]["name"] is None


def test_a_song_answers_with_its_lists_never_null(client: TestClient) -> None:
    response = client.get(f"/api/songs/{SONG_ID}")
    assert response.status_code == 200
    body = response.json()
    assert body["id"] == SONG_ID and body["kind"] == "stands" and body["sport"] == "football"
    assert body["stanzas"][0][0]["notes"] == [1]
    for name in ("same_tune", "about", "sources", "source_link", "extras", "performer"):
        assert body[name] == []


def test_the_song_list_answers_with_rows_and_no_words(client: TestClient) -> None:
    response = client.get("/api/songs")
    assert response.status_code == 200
    (row,) = response.json()["songs"]
    assert row["id"] == SONG_ID and row["youtube_id"] == "aaaaaaaaaaa"
    assert set(row) == {
        "id",
        "name",
        "sport",
        "kind",
        "season",
        "organisation",
        "youtube_id",
        "has_premiere_game",
        "search",
    }


def test_menu_and_pages_have_one_entry_per_sport(client: TestClient) -> None:
    menu = client.get("/api/menu").json()
    assert [entry["sport"] for entry in menu["sports"]] == ["football", "basketball", "volleyball"]
    assert [s["slug"] for s in menu["sports"][0]["seasons"]] == ["1993-94", "1937"]
    pages = client.get("/api/pages").json()
    assert [entry["sport"] for entry in pages["sports"]] == ["football", "basketball", "volleyball"]
    assert pages["sports"][0]["games"] == [FOOTBALL_GAME_ID]
    assert pages["songs"] == [SONG_ID]
    assert [entry["opponents"] for entry in pages["sports"]] == [[593], [], []]
