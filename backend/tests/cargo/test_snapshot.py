import hashlib
import json
import urllib.parse
from pathlib import Path

from maccabipedia.cargo import config, snapshot
from maccabipedia.cargo.client import CargoClient, Response


def fake_opener(url: str, headers: object, timeout: float) -> Response:
    if "list=categorymembers" in url:  # a title games category
        members = [{"pageid": 7, "ns": 0, "title": "title game", "type": "page"}]
        answer = {"query": {"categorymembers": members}}
        return Response(200, "application/json", json.dumps(answer).encode())
    if "pageids=" in url:  # a song page's wikitext
        ids = urllib.parse.parse_qs(urllib.parse.urlsplit(url).query)["pageids"][0].split("|")
        pages = [
            {
                "pageid": int(n),
                "title": f"s{n}",
                "revisions": [{"slots": {"main": {"content": "t"}}}],
            }
            for n in ids
        ]
        return Response(200, "application/json", json.dumps({"query": {"pages": pages}}).encode())
    if "action=query" in url:  # a season page's wikitext
        titles = urllib.parse.parse_qs(urllib.parse.urlsplit(url).query)["titles"][0].split("|")
        pages = [
            {"pageid": n, "title": t, "revisions": [{"slots": {"main": {"content": "t"}}}]}
            for n, t in enumerate(titles, 1)
        ]
        return Response(200, "application/json", json.dumps({"query": {"pages": pages}}).encode())
    body: object
    if "cargofields" in url:
        body = {"cargofields": {"Season": "String", "Opponent": "String"}}
    elif "COUNT(*)=n" in urllib.parse.unquote(url):  # Cargo's own count of a table
        body = [{"n": "1"}]
    else:
        body = [{"Opponent": "בית&quot;ר", "_pageName": "x", "_pageID": "1"}]
    return Response(200, "application/json", json.dumps(body).encode())


def make_client() -> CargoClient:
    return CargoClient(fake_opener, sleep=lambda _: None)


def test_jobs_cover_the_slice() -> None:
    all_jobs = snapshot.jobs()
    assert len([j for j in all_jobs if j.season]) == 27  # 9 games + 9 achievements + 9 players
    # 9 lookups, 3 profiles tables, 3 title games files, 3 song files, 2 season pages files
    # (basketball and volleyball)
    assert len([j for j in all_jobs if j.season is None]) == 20
    assert "games/f_games/1976-77.json" in {j.path for j in all_jobs}
    assert config.SPORTS[0].games_table == "Football_Games"


def test_achievements_get_one_job_per_season_and_table() -> None:
    found = [j for j in snapshot.jobs() if "achievements" in j.path]
    assert len(found) == 9
    by_path = {j.path: j for j in found}
    football = by_path["achievements/f_achievements/1976-77.json"]
    assert (football.table, football.sport, football.season) == (
        "Achievements",
        "football",
        "1976/77",
    )
    assert football.where == "Season='1976/77'"
    assert by_path["achievements/b_achievements/2011-12.json"].table == "Basketball_Achievements"
    assert by_path["achievements/v_achievements/2022-23.json"].table == "Volleyball_Achievements"


def test_players_are_asked_for_by_game_page_in_chunks(tmp_path: Path) -> None:
    games = [{"_pageID": page_id} for page_id in range(config.PLAYERS_CHUNK + 5, 0, -1)]
    root = tmp_path / "raw" / "cargo"
    (root / "games" / "f_games").mkdir(parents=True)
    (root / "games" / "f_games" / "1976-77.json").write_text(json.dumps(games), encoding="utf-8")
    job = next(j for j in snapshot.jobs() if j.path == "players/f_players/1976-77.json")
    assert job.table == "Games_Events"
    assert job.ids_from == "games/f_games/1976-77.json"
    urls: list[str] = []

    def opener(url: str, headers: object, timeout: float) -> Response:
        urls.append(url)
        return Response(200, "application/json", b'[{"_pageID": 1}]')

    client = CargoClient(opener, sleep=lambda _: None)
    rows = snapshot._export_players(client, job, ["PlayerName"], root)
    assert len(urls) == 2  # 65 games: a chunk of 60 and a chunk of 5
    assert "_pageID+IN+%281%2C2%2C3" in urls[0] and "%2C60%29" in urls[0]
    assert "%2861%2C62%2C63%2C64%2C65%29" in urls[1]
    assert len(rows) == 2


def test_file_names_are_lowercase_with_sport_prefix() -> None:
    paths = {j.path for j in snapshot.jobs()}
    assert "games/b_games/2011-12.json" in paths
    assert "games/v_games/1997-98.json" in paths
    assert {"lookups/b_opponents.json", "lookups/v_competitions.json"} <= paths
    assert {"lookups/f_opponents.json", "lookups/f_stadiums.json"} <= paths
    assert all(p == p.lower() for p in paths)


def test_run_writes_raw_files_and_manifest(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, make_client())
    root = tmp_path / "raw" / "cargo"
    game_file = root / "games" / "f_games" / "1976-77.json"
    # values stay untouched (still escaped), UTF-8
    assert "בית&quot;ר" in game_file.read_text(encoding="utf-8")
    manifest = json.loads((root / "manifest.json").read_text(encoding="utf-8"))
    assert len(manifest["files"]) == 47
    entry = next(f for f in manifest["files"] if f["path"] == "games/f_games/1976-77.json")
    assert entry["rows"] == 1
    assert entry["season"] == "1976/77"
    assert entry["sport"] == "football"
    assert entry["fields"] == ["Season", "Opponent", "_pageName", "_pageID"]
    assert entry["sha256"] == hashlib.sha256(game_file.read_bytes()).hexdigest()
    lookup = next(f for f in manifest["files"] if f["path"] == "lookups/f_stadiums.json")
    assert lookup["season"] is None


def test_second_run_makes_no_request(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, make_client())
    manifest = (tmp_path / "raw" / "cargo" / "manifest.json").read_bytes()
    second = make_client()
    snapshot.run(tmp_path, False, second)
    assert second.request_count == 0
    assert (tmp_path / "raw" / "cargo" / "manifest.json").read_bytes() == manifest


def test_new_season_files_are_fetched_alone(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, make_client())
    root = tmp_path / "raw" / "cargo"
    manifest_path = root / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest["files"] = [f for f in manifest["files"] if "achievements" not in f["path"]]
    manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
    again = make_client()
    snapshot.run(tmp_path, False, again)
    # 3 cargofields (one per achievements table) + 9 exports; the games and lookups are reused.
    assert again.request_count == 12


def test_refresh_fetches_everything_again(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, make_client())
    again = make_client()
    snapshot.run(tmp_path, True, again)
    assert again.request_count > 0


def test_missing_file_is_fetched_again(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, make_client())
    (tmp_path / "raw" / "cargo" / "lookups" / "f_stadiums.json").unlink()
    again = make_client()
    snapshot.run(tmp_path, False, again)
    assert again.request_count == 2  # cargofields + one export page
    assert (tmp_path / "raw" / "cargo" / "lookups" / "f_stadiums.json").exists()
