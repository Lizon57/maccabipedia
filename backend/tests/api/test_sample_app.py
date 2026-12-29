"""The full app on the sample (smoke): every endpoint over built data.

``default_app()`` reads ``MP_DATA_DIR``, so it is pointed at the sample. The numbers are worked
out by hand from the raw fixture rows and the sample's additions (``tests/sample.py``).
"""

import hashlib
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from maccabipedia.api.app import default_app
from maccabipedia.api.cli import default_openapi_path
from maccabipedia.paths import DATA_DIR_VARIABLE

SPORTS = ["football", "basketball", "volleyball"]


@pytest.fixture(scope="module")
def client(sample: Path) -> Iterator[TestClient]:
    with pytest.MonkeyPatch.context() as patch:
        patch.setenv(DATA_DIR_VARIABLE, str(sample))
        with TestClient(default_app()) as test_client:
            yield test_client


def _season(client: TestClient, sport: str, slug: str) -> dict[str, Any]:
    response = client.get(f"/api/sports/{sport}/seasons/{slug}")
    assert response.status_code == 200
    page: dict[str, Any] = response.json()
    return page


def _shelf(page: dict[str, Any]) -> list[tuple[str, str | None, str | None]]:
    return [(a["competition"]["name"], a["stage"], a["title"]) for a in page["achievements"]]


def _facts(page: dict[str, Any]) -> tuple[int, int, int, int, int, int, int]:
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


def test_health_and_sports(client: TestClient, sample: Path) -> None:
    health = client.get("/api/health").json()
    assert health["status"] == "ok"
    manifest = sample / "static" / "manifest.json"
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
    slug = next(s["season"]["slug"] for s in seasons.json() if s["record"]["games"] > 0)
    page = client.get(f"/api/sports/{sport}/seasons/{slug}")
    assert page.status_code == 200
    first = page.json()["games"][0]
    game = client.get(f"/api/sports/{sport}/games/{first['id']}")
    assert game.status_code == 200
    assert game.json()["id"] == first["id"]
    assert game.json()["sport"] == sport


def test_known_facts(client: TestClient) -> None:
    page = _season(client, "basketball", "1976-77")
    assert page["record"]["games"] == 6  # 8 games, two in the unofficial `ליגה לאומית`
    assert len(page["games"]) == 8
    by_page_id = {}
    for sport in ("basketball", "football"):
        for season in client.get(f"/api/sports/{sport}/seasons").json():
            slug = season["season"]["slug"]
            for summary in _season(client, sport, slug)["games"]:
                game = client.get(f"/api/sports/{sport}/games/{summary['id']}").json()
                by_page_id[game["wiki_page_id"]] = game
    awarded = by_page_id[64608]
    assert awarded["awarded"] == "win"
    assert awarded["score"] == {"maccabi": 2, "opponent": 1}
    assert awarded["played_score"] is None
    assert awarded["result"] == "win"
    cup = by_page_id[23940]
    assert cup["score"] == {"maccabi": 1, "opponent": 1}
    assert cup["penalties"] == "won"
    assert cup["result"] == "win"


def test_official_records_as_the_wiki(client: TestClient) -> None:
    # (games, wins, draws, losses, scored, conceded, clean sheets), official games only.
    # Football 1976/77: 9 games, 6 wins (8254 8256 8267 8273 9000002 and the awarded 9000001),
    # draws 8255 8261, loss the awarded 9000003; goals 4+1+2+1+3+1+2+2+0 = 16, conceded
    # 2+1+0+1+0+0+0+1+3 = 8; clean sheets 8256 9000001 8267 8273.
    assert _facts(_season(client, "football", "1976-77")) == (9, 6, 2, 1, 16, 8, 4)
    # 2021/22: 23936 (2:1) and 23940 (1:1, won on penalties); the two friendlies do not count.
    assert _facts(_season(client, "football", "2021-22")) == (2, 2, 0, 0, 3, 2, 0)
    # 1993/94: 1:0, 2:3, 1:1 lost on penalties, 2:1.
    assert _facts(_season(client, "football", "1993-94")) == (4, 2, 0, 2, 6, 5, 1)
    # Basketball 1976/77: 118 + 2 (awarded) + 91 + 112 + 78 + 78 = 479; 79 + 1 + 79 + 91 + 77 + 77
    # = 404; the games 9000011 and 9000012 are unofficial.
    bball = _season(client, "basketball", "1976-77")["record"]
    assert (bball["games"], bball["wins"], bball["losses"]) == (6, 6, 0)
    assert (bball["scored"], bball["conceded"]) == (479, 404)
    # Volleyball 2022/23, in sets: 3+2+0+3 = 8 and 1+3+3+0 = 7.
    vball = _season(client, "volleyball", "2022-23")["record"]
    assert (vball["scored"], vball["conceded"]) == (8, 7)


def test_season_list_has_each_season_s_titles_and_league_place(client: TestClient) -> None:
    """The same titles, names and cups as `/api/titles`, which counts them by hand there."""
    page = client.get("/api/titles").json()
    for entry in page["sports"]:
        listed = client.get(f"/api/sports/{entry['sport']}/seasons").json()
        from_list = sorted(
            (s["season"]["slug"], title["name"], title["cup"])
            for s in listed
            for title in s["titles"]
        )
        from_shelves = sorted(
            (win["slug"], group["name"], group["cup"])
            for group in entry["groups"]
            for win in group["wins"]
        )
        assert from_list == from_shelves
        assert [s["season"]["slug"] for s in listed if s["promoted"]] == [
            win["slug"] for win in reversed(entry["promotions"])
        ]
    football = {s["season"]["slug"]: s for s in client.get("/api/sports/football/seasons").json()}
    # the championship first, and a won league has no place
    assert [t["cup"] for t in football["1976-77"]["titles"]] == ["plate", "state_cup"]
    assert football["1976-77"]["league_stage"] is None
    assert football["1993-94"]["league_stage"] == "מקום 2"
    assert football["1993-94"]["titles"] == []


def test_season_list_records_are_official_only(client: TestClient) -> None:
    by_slug = {
        s["season"]["slug"]: s["record"]["games"]
        for s in client.get("/api/sports/football/seasons").json()
    }
    assert by_slug == {  # 4 games in 2021/22
        "1937-38": 0,
        "1947-48": 4,
        "1966-68": 0,
        "1976-77": 9,
        "1993-94": 4,
        "2021-22": 2,
    }


def test_football_1993_94_shelf_has_three_cards_and_no_title(client: TestClient) -> None:
    page = _season(client, "football", "1993-94")
    assert _shelf(page) == [
        ("ליגה לאומית", "מקום 2", None),
        ("גביע הטוטו", "חצי גמר", None),
        ("גביע האינטרטוטו", "שלב הבתים - מקום 5", None),
    ]
    assert all(a["title"] is None for a in page["achievements"])
    assert "גביע לייבו" not in [a["competition"]["name"] for a in page["achievements"]]
    # The games list is complete: the unofficial games are there, flagged.
    games_2021 = _season(client, "football", "2021-22")["games"]
    assert [g["competition"]["official"] for g in games_2021] == [False, False, True, True]


def test_other_slice_shelves(client: TestClient) -> None:
    f76 = _shelf(_season(client, "football", "1976-77"))
    assert [(n, t) for n, _, t in f76] == [
        ("ליגה לאומית", "championship"),
        ("גביע המדינה", "trophy"),
    ]
    # 2021/22 has the tote cup won on penalties (T75)
    assert _shelf(_season(client, "football", "2021-22")) == [("גביע הטוטו", None, "trophy")]
    b76 = _shelf(_season(client, "basketball", "1976-77"))
    assert [(n, t) for n, _, t in b76] == [
        ("הליגה הלאומית", "championship"),
        ("גביע המדינה", "trophy"),
        ("גביע אירופה לאלופות", "trophy"),
    ]
    assert _shelf(_season(client, "football", "1937-38")) == [("גביע המדינה", None, "trophy")]


@pytest.mark.parametrize(
    ("sport", "slug", "expected"),
    [
        (
            "football",
            "1976-77",
            {"ליגה לאומית": "league", "גביע המדינה": "cup"},
        ),
        ("football", "2021-22", {"הליגה האזורית": "international", "גביע הטוטו": "other"}),
        ("volleyball", "1997-98", {"CEV CUP": "international"}),
        ("volleyball", "2022-23", {"גביע האתגר": "international", "ליגת העל": "league"}),
    ],
)
def test_competition_kinds(
    client: TestClient, sport: str, slug: str, expected: dict[str, str]
) -> None:
    games = _season(client, sport, slug)["games"]
    kinds = {g["competition"]["name"]: g["competition"]["kind"] for g in games}
    assert {name: kinds.get(name) for name in expected} == expected


def test_a_season_with_only_a_title_is_served_empty(client: TestClient) -> None:
    page = _season(client, "football", "1937-38")
    assert page["games"] == [] and page["record"]["games"] == 0
    assert client.get("/api/sports/football/seasons/1942-43").status_code == 404


def test_a_promotion_a_repeated_cup_and_unknown_goals_on_the_pages(client: TestClient) -> None:
    # Volleyball 1972/73: `ליגה ב` (second tier) won is a promotion; the shield is no card
    volleyball = _season(client, "volleyball", "1972-73")
    promotion = [a for a in volleyball["achievements"] if a["title"] == "promotion"]
    assert [a["competition"]["name"] for a in promotion] == ["ליגה ב"]
    assert [a["competition"]["name"] for a in volleyball["achievements"]] == ["ליגה ב"]
    # Football 1966/68: the State Cup twice, told apart by its edition
    cups = _season(client, "football", "1966-68")["achievements"]
    assert [(a["edition"], a["title"], a["stage"]) for a in cups] == [
        ("1966/67", "trophy", None),
        ("1967/68", None, "גמר"),
    ]
    # Football 1947/48: goals known in 2 of 4 games, so the season names no top scorer
    squad = _season(client, "football", "1947-48")["squad"]
    assert squad["scorers_ranked"] is False
    assert not any(p["top_scorer"] for p in squad["players"])


def test_404s(client: TestClient) -> None:
    assert client.get("/api/sports/handball/seasons").status_code == 404
    assert client.get("/api/sports/football/seasons/1976").status_code == 404
    assert client.get("/api/sports/football/games/999999999").status_code == 404


def test_the_menu_is_each_sports_four_newest_seasons_newest_first(client: TestClient) -> None:
    menu = client.get("/api/menu").json()
    assert [entry["sport"] for entry in menu["sports"]] == SPORTS
    for entry in menu["sports"]:
        listed = [s["season"] for s in client.get(f"/api/sports/{entry['sport']}/seasons").json()]
        assert entry["seasons"] == listed[-4:][::-1]
    # Football has six seasons in the sample, the four newest show.
    football = next(entry for entry in menu["sports"] if entry["sport"] == "football")
    assert [s["slug"] for s in football["seasons"]] == ["2021-22", "1993-94", "1976-77", "1966-68"]


def test_every_listed_page_answers_and_no_other_kind_is_listed(client: TestClient) -> None:
    pages = client.get("/api/pages").json()
    assert [entry["sport"] for entry in pages["sports"]] == SPORTS
    by_sport = {entry["sport"]: entry for entry in pages["sports"]}
    for sport, entry in by_sport.items():
        listed = [s["season"]["slug"] for s in client.get(f"/api/sports/{sport}/seasons").json()]
        assert entry["seasons"] == listed
        for slug in entry["seasons"]:
            assert client.get(f"/api/sports/{sport}/seasons/{slug}").status_code == 200
        for game_id in entry["games"]:
            assert client.get(f"/api/sports/{sport}/games/{game_id}").status_code == 200
    for player_id in pages["players"]:
        assert client.get(f"/api/players/{player_id}").status_code == 200
    for song_id in pages["songs"]:
        assert client.get(f"/api/songs/{song_id}").status_code == 200
    # An ID is listed under one kind and one sport only (IDs are global, D57).
    football, basketball = by_sport["football"]["games"], by_sport["basketball"]["games"]
    assert football and basketball
    assert not set(football) & set(basketball)
    assert not set(football) & set(pages["players"])
    assert not set(football) & set(pages["songs"])
    assert not set(pages["players"]) & set(pages["songs"])
    for game_id in basketball[:3]:
        assert client.get(f"/api/sports/football/games/{game_id}").status_code == 404
    for game_id in football[:3]:
        assert client.get(f"/api/players/{game_id}").status_code == 404


def test_a_season_names_its_neighbours_as_the_list_orders_them(client: TestClient) -> None:
    for sport in SPORTS:
        listed = [s["season"] for s in client.get(f"/api/sports/{sport}/seasons").json()]
        for index, season in enumerate(listed):
            page = _season(client, sport, season["slug"])
            assert page["previous"] == (listed[index - 1] if index > 0 else None)
            assert page["next"] == (listed[index + 1] if index + 1 < len(listed) else None)


def _numbers(client: TestClient, sport: str, slug: str) -> dict[str, Any]:
    """The season's numbers as {kind: {name: (recorded, total, average, against)}}."""
    found = _season(client, sport, slug)["numbers"]
    return {
        kind["kind"]: {
            n["name"]: (n["recorded"], n["total"], n["average"], n["against"])
            for n in kind["numbers"]
        }
        for kind in found["kinds"]
    }


def test_season_numbers_of_football(client: TestClient) -> None:
    # 1976/77: 9 official games (the record test above): 16:8, clean sheets 4. Cards are known in
    # the 3 games that have a boxscore (8254, 8255, 8273), under half of 9: no total. The cup
    # game 8273 (2:0, a clean sheet) has the first yellow and a second yellow: 1 yellow, 1 red;
    # the league's 8 games: 14:8, clean sheets 3, cards known in 2 of 8.
    found = _numbers(client, "football", "1976-77")
    assert list(found) == ["all", "league", "cup"]
    assert found["all"]["score"] == (9, 16, 16 / 9, 8)
    assert found["all"]["clean_sheets"][:2] == (9, 4)
    assert found["all"]["yellow"][:2] == (3, None) and found["all"]["red"][:2] == (3, None)
    assert found["league"]["score"] == (8, 14, 14 / 8, 8)
    assert found["league"]["clean_sheets"][:2] == (8, 3)
    assert found["league"]["yellow"][:2] == (2, None)
    assert found["cup"]["score"] == (1, 2, 2.0, 0)
    assert found["cup"]["yellow"] == (1, 1, 1.0, None) and found["cup"]["red"][:2] == (1, 1)
    page = _season(client, "football", "1976-77")["numbers"]
    assert [(k["kind"], k["games"], k["wins"], k["draws"], k["losses"]) for k in page["kinds"]] == [
        ("all", 9, 6, 2, 1),
        ("league", 8, 5, 2, 1),
        ("cup", 1, 1, 0, 0),
    ]
    assert page["unrecorded"] == [] and page["sparse"] == []
    # 1947/48: 2:0, 3:1, 0:0, 1:0: 3 wins and a draw, 6:1, clean sheets 3; before 1971/72 no
    # card is known, so they are left out of the season.
    old = _season(client, "football", "1947-48")["numbers"]
    assert (old["kinds"][0]["wins"], old["kinds"][0]["draws"]) == (3, 1)
    assert old["unrecorded"] == ["yellow", "red"]
    assert _numbers(client, "football", "1947-48")["all"] == {
        "score": (4, 6, 1.5, 1),
        "clean_sheets": (4, 3, None, None),
    }


def test_season_numbers_of_basketball(client: TestClient) -> None:
    # 2011/12: 10 official games; 8 have full lines (7 games of 7 people and 53932 with 2: 51
    # lines), so every stat is recorded in 8 of 10 (half or more: shown): rebounds
    # 6*51 = 306, assists 4*51 = 204, blocks 51, steals 2*51 = 102, turnovers 3*51 = 153,
    # fouls 2*51 = 102; per game over the 8 games. The international game has points only.
    found = _numbers(client, "basketball", "2011-12")
    assert list(found) == ["all", "league", "international"]
    assert found["all"]["rebounds"] == (8, 306, 306 / 8, None)
    assert found["all"]["assists"][:2] == (8, 204) and found["all"]["fouls"][:2] == (8, 102)
    assert found["all"]["blocks"][:2] == (8, 51) and found["all"]["steals"][:2] == (8, 102)
    assert found["all"]["turnovers"][:2] == (8, 153)
    assert found["league"]["rebounds"][:2] == (8, 306)  # 8 of 9 league games
    assert found["international"]["rebounds"] == (0, None, None, None)
    # 1976/77: no game records assists, steals, turnovers or fouls; the one box with rebounds
    # and blocks (64595) is in 1 of 3 international games: under half in every kind. Nothing to
    # show but the score, in four kinds.
    old = _season(client, "basketball", "1976-77")["numbers"]
    assert old["unrecorded"] == ["assists", "steals", "turnovers", "fouls"]
    assert old["sparse"] == ["rebounds", "blocks"]
    assert [k["kind"] for k in old["kinds"]] == ["all", "league", "cup", "international"]
    assert all([n["name"] for n in k["numbers"]] == ["score"] for k in old["kinds"])
    assert all(k["draws"] is None for k in old["kinds"])


def test_season_numbers_of_volleyball(client: TestClient) -> None:
    # 2022/23: sets 3+2+0+3 = 8 for and 1+3+3+0 = 7 against. Points from the stored sets
    # (golden set included): game 36517 111:101, 36521 101:110, 36526 57:75, 36545 75:63: 344:349.
    # The league game 36545 alone: 75:63.
    found = _numbers(client, "volleyball", "2022-23")
    assert found["all"]["score"] == (4, 8, 2.0, 7)
    assert found["all"]["points"] == (4, 344, 86.0, 349)
    assert found["league"]["points"] == (1, 75, 75.0, 63)
    assert found["international"]["points"][:2] == (3, 269)  # 111+101+57
    assert _season(client, "volleyball", "2022-23")["numbers"]["kinds"][0]["draws"] is None


def test_a_season_with_no_game_has_no_numbers(client: TestClient) -> None:
    assert _season(client, "football", "1937-38")["numbers"] is None
