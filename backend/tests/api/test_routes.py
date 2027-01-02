"""The routes over the sample's store: status, addresses, encoding. What the answers hold is in
``test_sample_app.py`` and ``test_store_contract.py``."""

import hashlib
import re
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from maccabipedia.api.app import create_app, spec_text
from maccabipedia.api.pages import site
from maccabipedia.api.store.store import Store
from tests.api.conftest import SampleIds
from tests.api.facts import facts_of


@pytest.fixture(scope="module")
def client(sample_store: Store) -> Iterator[TestClient]:
    with TestClient(create_app(lambda: sample_store)) as test_client:
        yield test_client


def test_health(client: TestClient, sample_store: Store) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    body = response.json()
    assert list(body) == ["status", "data_version", "openapi_sha256"]
    assert body["status"] == "ok"
    assert body["data_version"] == sample_store.data_version()
    assert re.fullmatch("[0-9a-f]{64}", body["openapi_sha256"])
    spec = spec_text(create_app(lambda: sample_store))
    assert body["openapi_sha256"] == hashlib.sha256(spec.encode()).hexdigest()


def test_a_sport_without_a_season_lists_none() -> None:
    assert site.build_seasons(facts_of()) == []


def test_achievements_shape(client: TestClient) -> None:
    body = client.get("/api/sports/football/seasons/1993-94").json()
    first = body["achievements"][0]
    assert first["competition"].pop("id") > 0
    assert first == {
        "competition": {"name": "ליגה לאומית", "official": True, "kind": "league"},
        "edition": None,
        "stage": "מקום 2",
        "title": None,
    }


def test_get_game_with_previous_and_hebrew_unescaped(
    client: TestClient, sample_ids: SampleIds
) -> None:
    response = client.get(f"/api/sports/football/games/{sample_ids.football_game}")
    assert response.status_code == 200
    body = response.json()
    assert body["id"] == sample_ids.football_game
    assert body["previous"]["id"] == sample_ids.previous_game
    assert body["next"] is None
    assert body["penalties"] == "won"
    assert "גביע הטוטו" in response.text
    assert "\\u" not in response.text


@pytest.mark.parametrize(
    "path",
    [
        "/api/sports/handball/seasons",
        "/api/sports/handball/seasons/1993-94",
        "/api/sports/handball/games/1042",
        "/api/sports/football/seasons/1976-1977",
        "/api/sports/football/seasons/76-77",
        "/api/sports/football/seasons/1976-7",
        "/api/sports/football/seasons/1976_77",
        "/api/sports/football/seasons/1976",
        "/api/sports/football/seasons/2030-31",
        "/api/sports/basketball/seasons/1993-94",
        "/api/sports/football/seasons/1993-94/games",  # the old address (T52)
        "/api/sports/football/games/abc",
        "/api/sports/football/games/999999",
        "/api/sports/football/games/{basketball_game}",
        "/api/songs/999999",
        "/api/songs/abc",
        "/api/sports/football/opponents/999999",
        "/api/sports/basketball/opponents/{club}",  # another sport's club
        "/api/sports/football/opponents/abc",
        "/api/sports/football/opponents/999999/games",
        "/api/sports/basketball/opponents/{club}/games",
        "/api/sports/football/opponents/{club}/games?name=x",  # it takes no query
    ],
)
def test_bad_or_unknown_path_is_404(client: TestClient, sample_ids: SampleIds, path: str) -> None:
    address = path.format(basketball_game=sample_ids.basketball_game, club=sample_ids.club)
    response = client.get(address)
    assert response.status_code == 404
    assert response.json() == {"detail": "Not Found"}


def test_an_opponent_answers_for_its_sport_only(client: TestClient, sample_ids: SampleIds) -> None:
    response = client.get(f"/api/sports/football/opponents/{sample_ids.club}")
    assert response.status_code == 200
    assert response.json()["views"][0]["name"] is None


def test_an_opponents_games_are_all_of_them(client: TestClient, sample_ids: SampleIds) -> None:
    path = f"/api/sports/football/opponents/{sample_ids.club}"
    page, every = client.get(path).json(), client.get(f"{path}/games")
    assert every.status_code == 200
    assert len(every.json()["games"]) == page["views"][0]["record"]["games"]


def test_a_song_answers_with_its_lists_never_null(
    client: TestClient, sample_ids: SampleIds
) -> None:
    response = client.get(f"/api/songs/{sample_ids.song}")
    assert response.status_code == 200
    body = response.json()
    assert body["id"] == sample_ids.song and body["kind"] == "stands"
    for name in ("same_tune", "about", "sources", "source_link", "extras", "performer"):
        assert isinstance(body[name], list)


def test_the_song_list_answers_with_rows_and_no_words(client: TestClient) -> None:
    response = client.get("/api/songs")
    assert response.status_code == 200
    row = response.json()["songs"][0]
    assert set(row) == {
        "id",
        "name",
        "sport",
        "kind",
        "season",
        "organisation",
        "youtube_id",
        "premiere_game",
        "search",
    }


DOCS_PAGES = ["/docs", "/redoc", "/openapi.json"]


@pytest.mark.parametrize("path", DOCS_PAGES)
def test_docs_pages_are_off_unless_asked_for(client: TestClient, path: str) -> None:
    assert client.get(path).status_code == 404


@pytest.mark.parametrize("path", DOCS_PAGES)
def test_docs_pages_are_on_with_the_flag(sample_store: Store, path: str) -> None:
    with TestClient(create_app(lambda: sample_store, docs=True)) as docs_client:
        assert docs_client.get(path).status_code == 200


def test_docs_flag_does_not_change_the_spec(sample_store: Store) -> None:
    with_docs = create_app(lambda: sample_store, docs=True)
    assert spec_text(with_docs) == spec_text(create_app(lambda: sample_store))


def test_the_players_routes_answer_and_refuse_what_is_unknown(client: TestClient) -> None:
    for path in ("", "/squad", "/leaders", "/leaders/cup/appearances", "/titles", "/titles/all"):
        assert client.get(f"/api/sports/football/players{path}").status_code == 200, path
    # a stat the sport has no list of, then a kind and a stat nobody has
    for path in ("leaders/all/points", "leaders/every/goals", "leaders/all/saves"):
        assert client.get(f"/api/sports/football/players/{path}").status_code == 404, path
    for path in ("", "/titles", "/titles/all"):
        assert client.get(f"/api/sports/handball/players{path}").status_code == 404, path
    # the filters of the lists (T197)
    for path in (
        "leaders?origin=home&position=none&when=now&per=game",
        "leaders/all/goals?origin=foreign&when=1970&per=game",
        "titles?cup=other&position=goalkeeper",
        "titles/all?cup=plate&when=2020",
    ):
        assert client.get(f"/api/sports/football/players/{path}").status_code == 200, path
    for path in (
        "leaders?origin=guest",
        "leaders?position=keeper",
        "leaders?when=1975",
        "leaders?when=01970",
        "leaders?per=season",
        "leaders?cup=plate",
        "leaders/all/appearances?per=game",
        "titles?cup=super_cup",
        "titles?per=game",
    ):
        assert client.get(f"/api/sports/football/players/{path}").status_code == 404, path
