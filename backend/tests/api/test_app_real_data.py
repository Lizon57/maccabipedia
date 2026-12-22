"""The full app on `data/static/` (smoke): every endpoint over real data."""

import hashlib
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from maccabipedia.api.app import default_app
from maccabipedia.api.cli import default_openapi_path
from maccabipedia.cli import default_data_dir

SPORTS = ["football", "basketball", "volleyball"]


@pytest.fixture(scope="module")
def client() -> Iterator[TestClient]:
    with TestClient(default_app()) as test_client:
        yield test_client


def _first_season_slug(client: TestClient, sport: str) -> str | None:
    seasons = client.get(f"/api/sports/{sport}/seasons").json()
    return str(seasons[0]["season"]["slug"]) if seasons else None


def test_health_and_sports(client: TestClient) -> None:
    health = client.get("/api/health").json()
    assert health["status"] == "ok"
    manifest = default_data_dir() / "static" / "manifest.json"
    assert health["data_version"] == hashlib.sha256(manifest.read_bytes()).hexdigest()
    spec = default_openapi_path().read_bytes()
    assert health["openapi_sha256"] == hashlib.sha256(spec).hexdigest()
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


def _season(client: TestClient, sport: str, slug: str) -> dict:  # type: ignore[type-arg]
    response = client.get(f"/api/sports/{sport}/seasons/{slug}/games")
    assert response.status_code == 200
    return response.json()  # type: ignore[no-any-return]


def _shelf(page: dict) -> list[tuple[str, str | None, str | None]]:  # type: ignore[type-arg]
    return [(a["competition"]["name"], a["stage"], a["title"]) for a in page["achievements"]]


def _facts(page: dict) -> tuple[int, int, int, int, int, int, int]:  # type: ignore[type-arg]
    r = page["record"]
    return (
        r["games"],
        r["wins"],
        r["draws"],
        r["losses"],
        r["scored"],
        r["conceded"],
        r["clean_sheets"],
    )


def test_official_records_as_the_wiki(client: TestClient) -> None:
    assert _facts(_season(client, "football", "1976-77")) == (35, 21, 10, 4, 60, 27, 15)
    assert _facts(_season(client, "football", "2021-22"))[:1] == (57,)
    assert _facts(_season(client, "football", "2021-22"))[4:] == (100, 54, 18)
    assert _season(client, "football", "1993-94")["record"]["games"] == 55
    bball = _season(client, "basketball", "1976-77")["record"]
    assert (bball["games"], bball["wins"], bball["losses"]) == (42, 35, 7)
    vball = _season(client, "volleyball", "2022-23")["record"]
    assert (vball["scored"], vball["conceded"]) == (133, 36)


def test_season_list_records_are_official_only(client: TestClient) -> None:
    by_slug = {
        s["season"]["slug"]: s["record"]["games"]
        for s in client.get("/api/sports/football/seasons").json()
    }
    assert by_slug["2021-22"] == 57
    assert by_slug["1993-94"] == 55


def test_football_1993_94_shelf_has_four_cards_and_one_title(client: TestClient) -> None:
    page = _season(client, "football", "1993-94")
    assert _shelf(page) == [
        ("ליגה לאומית", "מקום 2", None),
        ("גביע המדינה", None, "trophy"),
        ("גביע הטוטו", "חצי גמר", None),
        ("גביע האינטרטוטו", "שלב הבתים - מקום 5", None),
    ]
    assert sum(a["title"] is not None for a in page["achievements"]) == 1
    assert "גביע לייבו" not in [a["competition"]["name"] for a in page["achievements"]]
    # The games list is complete: the unofficial games are there, flagged.
    assert any(not g["competition"]["official"] for g in page["games"])


def test_other_slice_shelves(client: TestClient) -> None:
    f76 = _shelf(_season(client, "football", "1976-77"))
    assert [(n, t) for n, _, t in f76] == [
        ("ליגה לאומית", "championship"),
        ("גביע המדינה", "trophy"),
    ]
    f21 = _shelf(_season(client, "football", "2021-22"))
    assert f21[0][0] == "ליגת העל" and f21[0][2] is None
    assert not any(title for _, _, title in f21)
    b76 = _shelf(_season(client, "basketball", "1976-77"))
    assert [(n, t) for n, _, t in b76] == [
        ("הליגה הלאומית", "championship"),
        ("גביע המדינה", "trophy"),
        ("גביע אירופה לאלופות", "trophy"),
    ]


@pytest.mark.parametrize(
    ("sport", "slug", "expected"),
    [
        (
            "football",
            "2021-22",
            {"ליגת העל": "league", "גביע המדינה": "cup", "גביע הטוטו": "other"},
        ),
        ("volleyball", "1997-98", {"CEV CUP": "international"}),
        ("volleyball", "2022-23", {"גביע האתגר": "international", "גביע אטקין": "other"}),
    ],
)
def test_competition_kinds(
    client: TestClient, sport: str, slug: str, expected: dict[str, str]
) -> None:
    games = _season(client, sport, slug)["games"]
    kinds = {g["competition"]["name"]: g["competition"]["kind"] for g in games}
    assert {name: kinds.get(name) for name in expected} == expected


def test_404s(client: TestClient) -> None:
    assert client.get("/api/sports/handball/seasons").status_code == 404
    assert client.get("/api/sports/football/seasons/1976/games").status_code == 404
    assert client.get("/api/sports/football/games/999999999").status_code == 404
