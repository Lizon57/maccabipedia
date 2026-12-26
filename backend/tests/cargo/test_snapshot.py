import json
import urllib.parse
from pathlib import Path

from maccabipedia.cargo import config, snapshot
from maccabipedia.cargo.client import CargoClient, Response


def test_players_are_asked_for_by_game_page_in_chunks(tmp_path: Path) -> None:
    games = [{"_pageID": page_id} for page_id in range(config.PLAYERS_CHUNK + 5, 0, -1)]
    root = tmp_path / "raw" / "cargo"
    (root / "games" / "f_games").mkdir(parents=True)
    (root / "games" / "f_games" / "1976-77.json").write_text(json.dumps(games), encoding="utf-8")
    plan = {sport.sport: snapshot.SportSeasons({"1976/77": 1}) for sport in config.SPORTS}
    job = next(j for j in snapshot.jobs(plan) if j.path == "players/f_players/1976-77.json")
    assert job.table == "Games_Events"
    assert job.ids_from == "games/f_games/1976-77.json"
    urls: list[str] = []

    def opener(url: str, headers: object, timeout: float) -> Response:
        if "COUNT" in urllib.parse.unquote(url):  # every chunk is compared with the count
            return Response(200, "application/json", b'[{"n": "1"}]')
        urls.append(url)
        return Response(200, "application/json", b'[{"_pageID": 1}]')

    client = CargoClient(opener, sleep=lambda _: None)
    rows = snapshot._export_players(client, job, ["PlayerName"], root)
    assert len(urls) == 2  # 65 games: a chunk of 60 and a chunk of 5
    assert "_pageID+IN+%281%2C2%2C3" in urls[0] and "%2C60%29" in urls[0]
    assert "%2861%2C62%2C63%2C64%2C65%29" in urls[1]
    assert len(rows) == 2


def test_file_names_are_lowercase_with_sport_prefix() -> None:
    plan = {
        sport.sport: snapshot.SportSeasons({"2011/12": 1, "1997/98": 1}, {"1966/68": 1})
        for sport in config.SPORTS
    }
    paths = {j.path for j in snapshot.jobs(plan)}
    assert "games/b_games/2011-12.json" in paths
    assert "games/v_games/1997-98.json" in paths
    assert "achievements/f_achievements/1966-68.json" in paths
    assert {"lookups/b_opponents.json", "lookups/v_competitions.json"} <= paths
    assert {"lookups/f_opponents.json", "lookups/f_stadiums.json"} <= paths
    assert all(p == p.lower() for p in paths)
