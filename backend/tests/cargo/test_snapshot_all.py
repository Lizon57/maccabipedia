"""``export``: discovery, row-count checks, resume (fake wiki, no network)."""

import hashlib
import json
import re
import urllib.parse
from collections.abc import Mapping
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest

from maccabipedia.cargo import config, snapshot, sources
from maccabipedia.cargo.client import CargoClient, CargoError, Response


class Killed(Exception):
    """The run was killed (not a network error: nothing in the client swallows it)."""


class FakeWiki:
    """Answers the client's URLs from in-memory tables, like Cargo does (rows as text)."""

    def __init__(self) -> None:
        self.tables: dict[str, list[dict[str, Any]]] = {}
        self.fields: dict[str, list[str]] = {}
        self.log: list[dict[str, str]] = []
        self.agents: set[str] = set()
        self.kill_on_table: str | None = None  # raise Killed at the first row export of it
        self.short_first: set[str] = set()  # the first row export of these tables misses a row
        self.always_short: set[str] = set()
        self.missing_pages: set[str] = set()  # season page titles that do not exist
        self.squad_text = "<noinclude>doc</noinclude>א, ב<br />"  # each squad template (T44)
        self._seen: set[str] = set()
        # the template pages of the season tables (T78): three, listed two at a time
        # its clock, the changes it lists (page ID, time) and the oldest entry it still keeps
        self.now = "2026-12-29T12:00:00Z"
        self.changes: list[tuple[int, str]] = []
        self.seconds_a_request = 0  # how far the clock moves at every request
        self.oldest = "2026-10-01T00:00:00Z"
        self.table_ids = [6001, 6002, 6003]
        self.table_text = "v1"
        # the file pages of the items (T57): three a prefix, listed two at a time
        self.item_text = "v1"
        self.item_pages = 3
        # the album categories (T51): listed two at a time, with others between that are dropped
        self.album_text = "v1"
        self.albums: list[tuple[str, int]] = [
            ("אחר", 5),
            ("מדבקות וקלפים של א (כדורגל)", 7),
            ("מדבקות אחרות", 2),
            ("א/תמונות", 11),
            ("ב (כדורסל)/תמונות", 3),
            ("תמונות", 4),
        ]
        prefixes = [p for kind in config.ITEM_KINDS for p in kind.prefixes]
        self.item_base = {p: 70000 + 100 * n for n, p in enumerate(prefixes)}  # first page ID
        # three song pages in each sport's branch (Cargo's `Songs`: 1001, 1002, 1003)
        self.tables[config.SONGS_CARGO_TABLE] = [
            {"_pageID": str(9000 + 10 * branch + n), "BranchId": str(1000 + branch)}
            for branch in (1, 2, 3)
            for n in range(3)
        ]
        # two library pages (T194), their IDs in a range of their own
        self.tables[config.LIBRARY_CARGO_TABLE] = [{"_pageID": "11001"}, {"_pageID": "11002"}]
        page_id = 100
        for sport in config.SPORTS:
            games = self._seasons(sport.games_table, {"1937": 2, "1976/77": 3, "1966/68": 1})
            for game in games:
                page_id += 1
                game["_pageID"] = str(page_id)
                game["_pageName"] = f"game {page_id}"
                self.tables.setdefault(sport.players_table, []).extend(
                    {"_pageID": str(page_id), "PlayerName": f"p{n}"} for n in range(2)
                )
            # a titles-only season (no games), and one single-year season sent as a number
            titles = self._seasons(
                sport.achievements_table, {"1937": 1, "1976/77": 2, "1943/44": 1}
            )
            for title in titles:
                page = str(4000 + config.SPORTS.index(sport))
                title["_pageID"], title["_pageName"] = page, "season page"
            for table in sport.lookup_tables:
                self.tables[table] = [{"Name": "a", "_pageID": "1"}, {"Name": "b", "_pageID": "2"}]
            self.tables[sport.profiles_table] = [
                {"FullHebName": "a", "_pageName": "p", "_pageID": "7"},
                {"FullHebName": "b", "_pageName": "q", "_pageID": "8"},
            ]
            self.fields[sport.profiles_table] = ["FullHebName"]
            if sport.staff_table:
                self.tables[sport.staff_table] = [
                    {"FullHebName": "c", "_pageName": "r", "_pageID": "9"}
                ]
                self.fields[sport.staff_table] = ["FullHebName"]
            for table in (sport.games_table, sport.achievements_table, sport.players_table):
                self.fields[table] = ["Season", "Opponent"]
            for table in sport.lookup_tables:
                self.fields[table] = ["Name"]

    def _file_pages(self, query: dict[str, str]) -> Response:
        prefix = query["gapprefix"]
        self.log.append({"kind": "files", "table": "items", "where": prefix})
        assert query["gapnamespace"] == "6" and query["gapfilterredir"] == "nonredirects"
        assert query["gaplimit"] == "50" and query["iiprop"] == "sha1"
        base = self.item_base[prefix]
        start = int(query.get("gapcontinue", "0"))
        pages = [
            {
                "pageid": base + n,
                "ns": 6,
                "title": f"קובץ:{prefix} {n}.jpg",
                "revisions": [{"slots": {"main": {"content": f"{self.item_text} of {base + n}"}}}],
                "imageinfo": [{"sha1": f"sha{base + n}"}],
            }
            for n in reversed(range(start, min(start + 2, self.item_pages)))  # not in order
        ]
        reply: dict[str, Any] = {"batchcomplete": True, "query": {"pages": pages}}
        if start + 2 < self.item_pages:
            reply["continue"] = {"gapcontinue": str(start + 2), "continue": "gapcontinue||"}
        return Response(200, "application/json; charset=utf-8", json.dumps(reply).encode())

    def _recent_changes(self, query: dict[str, str]) -> Response:
        """``list=recentchanges``: newest first down to ``rcend``, two a request."""
        assert query["rctype"] == "edit|new|log"
        if query.get("rcdir") == "newer":
            self.log.append({"kind": "oldest", "table": "changes", "where": ""})
            found: list[dict[str, Any]] = [{"type": "edit", "timestamp": self.oldest}]
            reply: dict[str, Any] = {"query": {"recentchanges": found}}
        else:
            self.log.append({"kind": "changes", "table": "changes", "where": query["rcend"]})
            listed = sorted(
                ((when, page_id) for page_id, when in self.changes if when >= query["rcend"]),
                reverse=True,
            )
            start = int(query.get("rccontinue", "0"))
            found = [
                {"type": "edit", "pageid": page_id, "timestamp": when}
                for when, page_id in listed[start : start + 2]
            ]
            reply = {"query": {"recentchanges": found}}
            if start + 2 < len(listed):
                reply["continue"] = {"rccontinue": str(start + 2), "continue": "-||"}
        return Response(200, "application/json; charset=utf-8", json.dumps(reply).encode())

    def _seasons(self, table: str, counts: Mapping[str, int]) -> list[dict[str, Any]]:
        rows: list[dict[str, Any]] = []
        for label, count in counts.items():
            # Cargo sends a numeric season as a number
            season: Any = int(label) if label.isdigit() else label
            rows.extend({"Season": season, "Opponent": "x"} for _ in range(count))
        self.tables[table] = rows
        return rows

    def exports(self, table: str | None = None) -> list[dict[str, str]]:
        return [r for r in self.log if r["kind"] == "rows" and table in (None, r["table"])]

    def __call__(self, url: str, headers: Mapping[str, str], timeout: float) -> Response:
        self.agents.add(headers["User-Agent"])
        clock = datetime.fromisoformat(self.now) + timedelta(seconds=self.seconds_a_request)
        self.now = clock.strftime("%Y-%m-%dT%H:%M:%SZ")
        query = {
            k: v[0] for k, v in urllib.parse.parse_qs(urllib.parse.urlsplit(url).query).items()
        }
        if query.get("meta") == "siteinfo":  # api.php: the wiki's clock
            self.log.append({"kind": "clock", "table": "changes", "where": ""})
            body_of_time = {"query": {"general": {"time": self.now}}}
            return Response(200, "application/json", json.dumps(body_of_time).encode())
        if query.get("list") == "recentchanges":
            return self._recent_changes(query)
        if query.get("list") == "allcategories":  # api.php: every category, in pages of two
            self.log.append({"kind": "categories", "table": "albums", "where": ""})
            assert query["acprop"] == "size" and query["aclimit"] == "500"
            start = int(query.get("accontinue", "0"))
            found = [
                {"category": name, "size": files, "pages": 0, "files": files, "subcats": 0}
                for name, files in self.albums[start : start + 2]
            ]
            reply = {"batchcomplete": True, "query": {"allcategories": found}}
            if start + 2 < len(self.albums):
                reply["continue"] = {"accontinue": str(start + 2), "continue": "-||"}
            return Response(200, "application/json; charset=utf-8", json.dumps(reply).encode())
        if query.get("generator") == "allpages":  # api.php: the file pages of one kind of item
            return self._file_pages(query)
        if query.get("cmtitle") in {sport.venues_category for sport in config.SPORTS}:
            self.log.append({"kind": "category", "table": "venue_pages", "where": query["cmtitle"]})
            first = 5000 + 10 * [s.venues_category for s in config.SPORTS].index(query["cmtitle"])
            members = [
                {"pageid": first + n, "ns": 0, "title": f"venue {first + n}", "type": "page"}
                for n in (2, 1)  # not in `_pageID` order
            ]
            reply = {"batchcomplete": True, "query": {"categorymembers": members}}
            return Response(200, "application/json; charset=utf-8", json.dumps(reply).encode())
        if query.get("list") == "categorymembers":  # api.php: a title games category
            self.log.append({"kind": "category", "table": "title_games", "where": query["cmtitle"]})
            members = [
                {"pageid": 7000 + n, "ns": 0, "title": f"title game {n}", "type": "page"}
                for n in (2, 1)  # not in `_pageID` order
            ]
            reply = {"batchcomplete": True, "query": {"categorymembers": members}}
            return Response(200, "application/json; charset=utf-8", json.dumps(reply).encode())
        if query.get("list") == "allpages":  # api.php: the template pages of the season tables
            self.log.append(
                {"kind": "templates", "table": "season_tables", "where": query["apprefix"]}
            )
            assert query["apnamespace"] == "10" and query["apfilterredir"] == "nonredirects"
            start = int(query.get("apcontinue", "0"))
            found = [
                {"pageid": page_id, "ns": 10, "title": f"תבנית:טבלת {page_id}"}
                for page_id in self.table_ids[start : start + 2]
            ]
            reply = {"batchcomplete": True, "query": {"allpages": found}}
            if start + 2 < len(self.table_ids):
                reply["continue"] = {"apcontinue": str(start + 2), "continue": "-||"}
            return Response(200, "application/json; charset=utf-8", json.dumps(reply).encode())
        if query.get("action") == "query" and "pageids" in query:  # api.php: pages by ID
            ids = query["pageids"].split("|")
            is_table = int(ids[0]) in self.table_ids
            kind = "season_tables" if is_table else "songs"
            if int(ids[0]) < 6000:
                kind = "venue_pages"
            if int(ids[0]) >= 11000:
                kind = "library"
            self.log.append({"kind": "pages", "table": kind, "where": query["pageids"]})
            song_pages = [
                {
                    "pageid": int(page_id),
                    "title": f"שיר:song {page_id}",
                    "revisions": [
                        {
                            "slots": {
                                "main": {
                                    "content": f"{self.table_text} of {page_id}"
                                    if is_table
                                    else f"text of {page_id}"
                                }
                            }
                        }
                    ],
                }
                for page_id in reversed(ids)  # not in `_pageID` order
            ]
            reply = {"batchcomplete": True, "query": {"pages": song_pages}}
            return Response(200, "application/json; charset=utf-8", json.dumps(reply).encode())
        if query.get("titles", "").startswith("תבנית:שחקני סגל"):  # api.php: the squad lists
            self.log.append({"kind": "pages", "table": "current_squads", "where": query["titles"]})
            found_pages = [
                {"title": t, "missing": True}
                if t in self.missing_pages
                else {
                    "pageid": 8000 + number,
                    "title": t,
                    "revisions": [{"slots": {"main": {"content": self.squad_text}}}],
                }
                for number, t in enumerate(query["titles"].split("|"))
            ]
            reply = {"batchcomplete": True, "query": {"pages": found_pages}}
            return Response(200, "application/json; charset=utf-8", json.dumps(reply).encode())
        if query.get("action") == "query":  # api.php: the wikitext of season pages
            titles = query["titles"].split("|")
            self.log.append({"kind": "pages", "table": "season_pages", "where": query["titles"]})
            pages: list[dict[str, Any]] = [
                {"title": t, "missing": True}
                if t in self.missing_pages
                else {
                    "pageid": 5000 + number,
                    "title": t,
                    "revisions": [{"slots": {"main": {"content": f"text of {t}"}}}],
                }
                for number, t in reversed(list(enumerate(titles)))  # not in `_pageID` order
            ]
            reply = {"batchcomplete": True, "query": {"pages": pages}}
            return Response(200, "application/json; charset=utf-8", json.dumps(reply).encode())
        if query.get("action") == "cargofields":
            body: object = {"cargofields": dict.fromkeys(self.fields[query["table"]], "String")}
            self.log.append({"kind": "fields", "table": query["table"], "where": ""})
            return Response(200, "application/json", json.dumps(body).encode())
        table, where = query["tables"], query.get("where", "")
        selected = self._select(self.tables[table], where)
        if "COUNT(*)=n" in query["fields"]:
            kind = "group" if "group by" in query else "count"
            self.log.append({"kind": kind, "table": table, "where": where})
            if kind == "count":
                body = [{"n": str(len(selected))}]
            else:
                groups: dict[str, int] = {}
                for row in selected:
                    groups[str(row["Season"])] = groups.get(str(row["Season"]), 0) + 1
                body = [
                    {"Season": int(s) if s.isdigit() else s, "n": str(n)}
                    for s, n in sorted(groups.items())
                ]
            return Response(200, "application/json", json.dumps(body).encode())
        self.log.append({"kind": "rows", "table": table, "where": where})
        if table == self.kill_on_table:
            raise Killed(table)
        if table in self.always_short or (table in self.short_first and table not in self._seen):
            selected = selected[:-1]
        self._seen.add(table)
        offset, limit = int(query["offset"]), int(query["limit"])
        return Response(
            200, "application/json", json.dumps(selected[offset : offset + limit]).encode()
        )

    @staticmethod
    def _select(rows: list[dict[str, Any]], where: str) -> list[dict[str, Any]]:
        if match := re.fullmatch(r"Season='(.*)'", where):
            return [r for r in rows if str(r["Season"]) == match.group(1)]
        if match := re.fullmatch(r"BranchId=(\d+)", where):
            return [r for r in rows if r["BranchId"] == match.group(1)]
        if match := re.fullmatch(r"_pageID IN \((.*)\)", where):
            ids = set(match.group(1).split(","))
            return [r for r in rows if r["_pageID"] in ids]
        assert not where, where
        return rows


SEASON_TABLES_OF_A_SEASON = {
    table
    for sport in config.SPORTS
    for table in (sport.games_table, sport.achievements_table, sport.players_table)
}


def season_exports(wiki: FakeWiki) -> list[tuple[str, str]]:
    """The rows asked of a per-season file: every other file is asked for on every run."""
    return [
        (r["table"], r["where"]) for r in wiki.exports() if r["table"] in SEASON_TABLES_OF_A_SEASON
    ]


def client_for(wiki: FakeWiki, sleeps: list[float] | None = None) -> CargoClient:
    record = sleeps if sleeps is not None else []
    return CargoClient(wiki, sleep=record.append)


def manifest_of(data_dir: Path) -> dict[str, Any]:
    path = data_dir / "raw" / "cargo" / "manifest.json"
    return json.loads(path.read_text(encoding="utf-8"))  # type: ignore[no-any-return]


def test_all_takes_every_season_the_wiki_lists(tmp_path: Path) -> None:
    wiki = FakeWiki()
    snapshot.run(tmp_path, False, client_for(wiki))
    root = tmp_path / "raw" / "cargo"
    paths = {f["path"] for f in manifest_of(tmp_path)["files"]}
    # games and players: 3 seasons (1937 read as text); titles: 3 (one has no games); 3 lookups,
    # a profiles table, a title games file, a songs file, and a season pages file and a staff table
    # for basketball and volleyball
    assert (
        len(paths) == 3 * (3 + 3 + 3 + 3 + 1 + 1 + 1) + 2 + 2 + 1 + 5 + 1 + 1 + 1 + 1
    )  # + season tables, 5 item files, albums, squads, venue pages, library
    assert "games/f_games/1937.json" in paths
    assert "games/f_games/1966-68.json" in paths
    assert "achievements/f_achievements/1943-44.json" in paths
    assert "games/f_games/1943-44.json" not in paths  # titles only: no games, no players file
    assert "players/f_players/1943-44.json" not in paths
    assert not list(root.rglob("*.tmp"))
    rows = {f["path"]: f["rows"] for f in manifest_of(tmp_path)["files"]}
    assert rows["games/f_games/1937.json"] == 2
    assert rows["games/f_games/1976-77.json"] == 3
    assert rows["players/f_players/1976-77.json"] == 6
    assert rows["lookups/v_venues.json"] == 2
    entry = next(
        f for f in manifest_of(tmp_path)["files"] if f["path"] == "games/f_games/1937.json"
    )
    assert entry["season"] == "1937"
    assert entry["query"].endswith("where=Season='1937'")


def test_the_manifest_entry_of_a_games_file_says_what_was_asked_and_what_came_back(
    tmp_path: Path,
) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    path = "games/f_games/1976-77.json"
    entry = next(f for f in manifest_of(tmp_path)["files"] if f["path"] == path)
    assert (entry["table"], entry["sport"], entry["season"], entry["rows"]) == (
        "Football_Games",
        "football",
        "1976/77",
        3,
    )
    assert entry["fields"] == ["Season", "Opponent", "_pageName", "_pageID"]
    assert (
        entry["sha256"] == hashlib.sha256((tmp_path / "raw/cargo" / path).read_bytes()).hexdigest()
    )
    assert entry["query"].startswith("tables=Football_Games; fields=Season,Opponent,")
    assert snapshot_manifest_version(tmp_path) == snapshot.MANIFEST_VERSION


def snapshot_manifest_version(data_dir: Path) -> int:
    return int(manifest_of(data_dir)["manifest_version"])


def test_raw_values_stay_exactly_as_the_wiki_sent_them(tmp_path: Path) -> None:
    wiki = FakeWiki()
    wiki.tables["Opponents"][0]["Name"] = "בית&quot;ר"  # Cargo escapes; the build decodes, once
    snapshot.run(tmp_path, False, client_for(wiki))
    text = (tmp_path / "raw/cargo/lookups/f_opponents.json").read_text(encoding="utf-8")
    assert "בית&quot;ר" in text
    assert 'בית"ר' not in text


def test_refresh_fetches_every_file_again(tmp_path: Path) -> None:
    first = FakeWiki()
    snapshot.run(tmp_path, False, client_for(first))
    plain = FakeWiki()
    snapshot.run(tmp_path, False, client_for(plain))
    assert not season_exports(plain)  # nothing is out of date
    forced = FakeWiki()
    snapshot.run(tmp_path, True, client_for(forced))
    again = {(r["table"], r["where"]) for r in forced.exports()}
    assert again == {(r["table"], r["where"]) for r in first.exports()}
    assert len(manifest_of(tmp_path)["files"]) == 3 * 15 + 2 + 2 + 1 + 5 + 1 + 1 + 1 + 1


def test_every_file_is_compared_with_the_wikis_count(tmp_path: Path) -> None:
    wiki = FakeWiki()
    snapshot.run(tmp_path, False, client_for(wiki))
    counted = {(r["table"], r["where"]) for r in wiki.log if r["kind"] == "count"}
    assert ("Opponents", "") in counted  # a lookup is counted whole
    assert not any(t == "Football_Games" for t, _ in counted)  # discovery counted these
    assert any(t == "Games_Events" and w.startswith("_pageID IN") for t, w in counted)
    assert len([r for r in wiki.log if r["kind"] == "group"]) == 6  # games + titles x 3 sports


def test_a_file_that_differs_from_the_count_is_fetched_again(tmp_path: Path) -> None:
    wiki = FakeWiki()
    wiki.short_first = {"Football_Games", "Opponents", "Games_Events"}  # edited while we read
    snapshot.run(tmp_path, False, client_for(wiki))
    rows = {f["path"]: f["rows"] for f in manifest_of(tmp_path)["files"]}
    assert rows["games/f_games/1937.json"] == 2
    assert rows["lookups/f_opponents.json"] == 2
    assert rows["players/f_players/1937.json"] == 4
    assert len(wiki.exports("Football_Games")) == 4  # 3 seasons, the first one twice


def test_a_file_that_never_matches_stops_the_export(tmp_path: Path) -> None:
    wiki = FakeWiki()
    wiki.always_short = {"Basketball_Games"}
    with pytest.raises(CargoError, match=r"b_games/1937\.json.*1 rows fetched, the wiki counts 2"):
        snapshot.run(tmp_path, False, client_for(wiki))
    paths = {f["path"] for f in manifest_of(tmp_path)["files"]}
    assert "games/f_games/1937.json" in paths  # finished files stay listed
    assert "games/b_games/1937.json" not in paths


@pytest.mark.parametrize("label", ["1976-77", "76/77", "1976/1977", "לא ידוע", "2000/01 "])
def test_an_odd_season_label_stops_the_export_before_any_file(tmp_path: Path, label: str) -> None:
    wiki = FakeWiki()
    wiki.tables["Volleyball_Achievements"].append({"Season": label, "Opponent": "x"})
    with pytest.raises(CargoError, match="season labels of an unknown shape"):
        snapshot.run(tmp_path, False, client_for(wiki))
    assert not wiki.exports()
    assert not (tmp_path / "raw").exists()


def test_the_manifest_is_saved_after_every_file_and_a_restart_does_not_refetch(
    tmp_path: Path,
) -> None:
    killed = FakeWiki()
    killed.kill_on_table = "Basketball_Games"  # football and its lookups are done by then
    with pytest.raises(Killed):
        snapshot.run(tmp_path, False, client_for(killed))
    finished = {f["path"] for f in manifest_of(tmp_path)["files"]}
    assert (
        len(finished) == 15
    )  # all of football: games, titles, players, lookups, profiles, title games, songs
    assert "players/f_players/1976-77.json" in finished
    assert not list((tmp_path / "raw" / "cargo").rglob("*.tmp"))
    for path in finished:  # every listed file is on disk, whole
        assert (tmp_path / "raw" / "cargo" / path).exists()

    resumed = FakeWiki()
    snapshot.run(tmp_path, False, client_for(resumed))
    fetched_tables = {r["table"] for r in resumed.exports()}
    assert not fetched_tables & {"Football_Games", "Achievements", "Games_Events"}
    assert "Basketball_Games" in fetched_tables
    full = {f["path"] for f in manifest_of(tmp_path)["files"]}
    assert len(full) == 3 * 15 + 2 + 2 + 1 + 5 + 1 + 1 + 1 + 1
    assert finished < full

    again = FakeWiki()  # a third run: no season file is fetched
    snapshot.run(tmp_path, False, client_for(again))
    assert not season_exports(again)


def test_a_listed_file_with_another_hash_is_fetched_again(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    damaged = tmp_path / "raw" / "cargo" / "achievements" / "f_achievements" / "1976-77.json"
    damaged.write_text("[]", encoding="utf-8")
    wiki = FakeWiki()
    snapshot.run(tmp_path, False, client_for(wiki))
    assert season_exports(wiki) == [("Achievements", "Season='1976/77'")]
    assert len(json.loads(damaged.read_text(encoding="utf-8"))) == 2


def test_requests_keep_the_page_size_the_pause_and_a_generic_agent(tmp_path: Path) -> None:
    assert config.PAGE_SIZE == 500
    wiki = FakeWiki()
    sleeps: list[float] = []
    snapshot.run(tmp_path, False, client_for(wiki, sleeps))
    assert set(sleeps) == {1.0}  # the pause between requests
    assert len(sleeps) == len(wiki.log) - 1
    assert wiki.agents == {config.USER_AGENT}
    assert re.fullmatch(r"maccabipedia-new-site-exporter/[\d.]+", config.USER_AGENT)


def test_client_count_and_season_counts() -> None:
    wiki = FakeWiki()
    client = client_for(wiki)
    assert client.count("Football_Games") == 6
    assert client.count("Football_Games", "Season='1976/77'") == 3
    assert client.season_counts("Football_Games") == {"1937": 2, "1966/68": 1, "1976/77": 3}


def test_a_count_that_is_not_a_number_is_an_error() -> None:
    def opener(url: str, headers: object, timeout: float) -> Response:
        return Response(200, "application/json", b'[{"n": "many"}]')

    with pytest.raises(CargoError, match="not a number"):
        CargoClient(opener, sleep=lambda _: None).count("Football_Games")


def player_where(wiki: FakeWiki) -> list[str]:
    return [r["where"] for r in wiki.exports("Games_Events")]


def test_a_file_the_wiki_has_changed_since_is_fetched_again_with_its_players(
    tmp_path: Path,
) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    changed = FakeWiki()  # the wiki gained a 1937 game (and its players) between the runs
    changed.tables["Football_Games"].insert(
        2, {"Season": 1937, "Opponent": "x", "_pageID": "9999", "_pageName": "new"}
    )
    changed.tables["Games_Events"].append({"_pageID": "9999", "PlayerName": "new"})
    snapshot.run(tmp_path, False, client_for(changed))
    assert [r["where"] for r in changed.exports("Football_Games")] == ["Season='1937'"]
    assert player_where(changed) == ["_pageID IN (101,102,9999)"]
    rows = {f["path"]: f["rows"] for f in manifest_of(tmp_path)["files"]}
    assert rows["games/f_games/1937.json"] == 3
    assert rows["players/f_players/1937.json"] == 5
    assert {table for table, _ in season_exports(changed)} == {"Football_Games", "Games_Events"}


def test_a_games_file_deleted_by_hand_takes_its_players_file_with_it(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    (tmp_path / "raw" / "cargo" / "games" / "f_games" / "1937.json").unlink()
    wiki = FakeWiki()
    snapshot.run(tmp_path, False, client_for(wiki))
    assert [r["where"] for r in wiki.exports("Football_Games")] == ["Season='1937'"]
    assert player_where(wiki) == ["_pageID IN (101,102)"]  # listed, hash fine, still refetched
    assert {table for table, _ in season_exports(wiki)} == {"Football_Games", "Games_Events"}


def test_a_run_killed_between_a_games_file_and_its_players_leaves_the_players_unlisted(
    tmp_path: Path,
) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    changed = FakeWiki()  # the wiki gained a 1937 game and its player row
    changed.tables["Football_Games"].insert(
        2, {"Season": 1937, "Opponent": "x", "_pageID": "9999", "_pageName": "new"}
    )
    changed.tables["Games_Events"].append({"_pageID": "9999", "PlayerName": "new"})
    changed.kill_on_table = "Games_Events"  # dies after the games file, before its players
    with pytest.raises(Killed):
        snapshot.run(tmp_path, False, client_for(changed))
    listed = {f["path"] for f in manifest_of(tmp_path)["files"]}
    assert "games/f_games/1937.json" in listed
    assert "players/f_players/1937.json" not in listed  # the stale file is no longer listed

    changed.kill_on_table = None
    third = FakeWiki()
    third.tables = changed.tables
    snapshot.run(tmp_path, False, client_for(third))
    assert season_exports(third) == [("Games_Events", "_pageID IN (101,102,9999)")]
    rows = {f["path"]: f["rows"] for f in manifest_of(tmp_path)["files"]}
    assert rows["players/f_players/1937.json"] == 5


def test_season_pages_are_fetched_for_basketball_and_volleyball_only(tmp_path: Path) -> None:
    wiki = FakeWiki()
    wiki.missing_pages = {"כדורסל:עונת 1966/68"}
    snapshot.run(tmp_path, False, client_for(wiki))
    asked = [r["where"] for r in wiki.log if r["kind"] == "pages" and r["table"] == "season_pages"]
    assert asked == [
        "כדורסל:עונת 1937|כדורסל:עונת 1966/68|כדורסל:עונת 1976/77",
        "כדורעף:עונת 1937|כדורעף:עונת 1966/68|כדורעף:עונת 1976/77",
    ]
    manifest = manifest_of(tmp_path)
    entry = next(f for f in manifest["files"] if f["path"] == "season_pages/b_season_pages.json")
    assert (entry["table"], entry["sport"], entry["season"]) == ("season_pages", "basketball", None)
    assert entry["fields"] == ["_pageID", "_pageName", "wikitext"]
    assert entry["rows"] == 2  # the missing page has no row
    rows = json.loads((tmp_path / "raw" / "cargo" / entry["path"]).read_text(encoding="utf-8"))
    assert [r["_pageID"] for r in rows] == sorted(r["_pageID"] for r in rows)  # by `_pageID`
    assert rows[0]["wikitext"] == f"text of {rows[0]['_pageName']}"
    assert not any("f_season_pages" in f["path"] for f in manifest["files"])  # football: none


def test_title_games_are_one_file_a_sport_asked_for_on_every_run(
    tmp_path: Path,
) -> None:
    wiki = FakeWiki()
    snapshot.run(tmp_path, False, client_for(wiki))
    files = {f["path"]: f for f in manifest_of(tmp_path)["files"]}
    entry = files["lookups/b_title_games.json"]
    assert (entry["table"], entry["sport"], entry["season"]) == ("title_games", "basketball", None)
    assert entry["fields"] == ["_pageID", "_pageName"] and entry["rows"] == 2
    rows = json.loads((tmp_path / "raw" / "cargo" / entry["path"]).read_text(encoding="utf-8"))
    assert [row["_pageID"] for row in rows] == [7001, 7002]
    assert [r["where"] for r in wiki.log if r["table"] == "title_games"] == [
        f"קטגוריה:משחקי זכייה בתואר ({name})" for name in ("כדורגל", "כדורסל", "כדורעף")
    ]
    path = tmp_path / "raw" / "cargo" / "lookups" / "v_title_games.json"
    before = path.stat().st_mtime_ns
    again = FakeWiki()
    snapshot.run(tmp_path, False, client_for(again))
    assert len([r for r in again.log if r["table"] == "title_games"]) == 3
    assert path.stat().st_mtime_ns == before  # not written: the same bytes


def test_season_pages_are_asked_for_on_every_run_with_the_seasons_of_the_day(
    tmp_path: Path,
) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    grown = FakeWiki()  # the wiki gained a season with games in basketball
    grown.tables["Basketball_Games"].append(
        {"Season": "2000/01", "Opponent": "x", "_pageID": "9999", "_pageName": "new"}
    )
    grown.tables["Basketball_Player_Game_Events_Summary"].append(
        {"_pageID": "9999", "PlayerName": "new"}
    )
    snapshot.run(tmp_path, False, client_for(grown))
    pages = [r["where"] for r in grown.log if r["kind"] == "pages" and r["table"] == "season_pages"]
    assert len(pages) == 2 and "כדורסל:עונת 2000/01" in pages[0]


def test_a_season_page_that_comes_back_under_another_title_stops_the_export(
    tmp_path: Path,
) -> None:
    wiki = FakeWiki()
    original = wiki.__call__

    def redirecting(url: str, headers: Mapping[str, str], timeout: float) -> Response:
        reply = original(url, headers, timeout)
        if "action=query" in url:
            return Response(200, reply.content_type, reply.body.replace(b"1937", b"1938"))
        return reply

    client = CargoClient(redirecting, sleep=lambda _: None)
    with pytest.raises(CargoError, match="not asked for"):
        snapshot.run(tmp_path, False, client)


def test_the_client_refuses_too_many_titles_and_a_strange_answer() -> None:
    client = client_for(FakeWiki())
    with pytest.raises(CargoError, match="at most 50 titles"):
        client.season_pages([f"t{n}" for n in range(51)])

    def odd(url: str, headers: object, timeout: float) -> Response:
        return Response(200, "application/json", b'{"error": "x"}')

    with pytest.raises(CargoError, match="unexpected answer"):
        CargoClient(odd, sleep=lambda _: None).season_pages(["a"])


def test_song_pages_are_listed_by_cargo_and_fetched_by_id(tmp_path: Path) -> None:
    wiki = FakeWiki()
    snapshot.run(tmp_path, False, client_for(wiki))
    root = tmp_path / "raw" / "cargo"
    rows = json.loads((root / "lookups" / "b_songs.json").read_text(encoding="utf-8"))
    # Cargo's `Songs` of branch 1002 lists 9020, 9021, 9022; the file is sorted by `_pageID`
    assert [r["_pageID"] for r in rows] == [9020, 9021, 9022]
    assert rows[0] == {"_pageID": 9020, "_pageName": "שיר:song 9020", "wikitext": "text of 9020"}
    entry = next(f for f in manifest_of(tmp_path)["files"] if f["path"] == "lookups/b_songs.json")
    assert (entry["table"], entry["sport"], entry["rows"]) == ("songs", "basketball", 3)
    asked = [r["where"] for r in wiki.log if r["kind"] == "pages" and r["table"] == "songs"]
    assert asked == ["9010|9011|9012", "9020|9021|9022", "9030|9031|9032"]
    assert {r["where"] for r in wiki.exports("Songs")} == {
        f"BranchId={b}" for b in (1001, 1002, 1003)
    }


def test_a_song_list_that_misses_a_row_stops_the_export(tmp_path: Path) -> None:
    wiki = FakeWiki()
    wiki.always_short = {"Songs"}
    with pytest.raises(CargoError, match=r"f_songs\.json.*2 rows fetched, the wiki counts 3"):
        snapshot.run(tmp_path, False, client_for(wiki))


def tables_entry(data_dir: Path) -> dict[str, Any]:
    files = manifest_of(data_dir)["files"]
    assert [f["path"] for f in files[-10:]] == [  # like a full run lists them: after every season
        "lookups/season_tables.json",
        *(item.file for item in config.ITEM_KINDS),
        "lookups/albums.json",
        "lookups/current_squads.json",
        "lookups/venue_pages.json",
        "lookups/library.json",
    ]
    return files[-10]  # type: ignore[no-any-return]


def test_season_tables_are_one_file_of_the_template_pages_for_the_three_sports(
    tmp_path: Path,
) -> None:
    wiki = FakeWiki()
    snapshot.run(tmp_path, False, client_for(wiki))
    entry = tables_entry(tmp_path)
    assert (entry["table"], entry["sport"], entry["season"]) == ("season_tables", None, None)
    assert entry["fields"] == ["_pageID", "_pageName", "wikitext"] and entry["rows"] == 3
    rows = json.loads((tmp_path / "raw/cargo/lookups/season_tables.json").read_text("utf-8"))
    assert [r["_pageID"] for r in rows] == [6001, 6002, 6003]  # `continue` followed, sorted
    assert rows[2]["wikitext"] == "v1 of 6003"
    assert [r["where"] for r in wiki.log if r["kind"] == "templates"] == ["טבלת "] * 2
    asked = [r["where"] for r in wiki.log if r["table"] == "season_tables" and r["kind"] == "pages"]
    assert asked == ["6001|6002|6003"]


def test_season_tables_are_asked_for_again_but_written_only_when_they_changed(
    tmp_path: Path,
) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    path = tmp_path / "raw/cargo/lookups/season_tables.json"
    before = path.stat().st_mtime_ns
    same = FakeWiki()
    snapshot.run(tmp_path, False, client_for(same))
    assert [r["kind"] for r in same.log if r["table"] == "season_tables"] == [
        "templates",
        "templates",
        "pages",
    ]  # asked again: no row count says that a table changed
    assert path.stat().st_mtime_ns == before  # but not written
    changed = FakeWiki()
    changed.table_text = "v2"
    snapshot.run(tmp_path, False, client_for(changed))
    assert "v2 of 6001" in path.read_text(encoding="utf-8")
    assert tables_entry(tmp_path)["sha256"] == hashlib.sha256(path.read_bytes()).hexdigest()


def test_only_season_tables_changes_nothing_else_in_the_manifest(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    manifest_path = tmp_path / "raw/cargo/manifest.json"
    full = manifest_path.read_bytes()
    root = tmp_path / "raw" / "cargo"
    others = {p: p.read_bytes() for p in root.rglob("*.json") if p.name != "manifest.json"}
    wiki = FakeWiki()
    wiki.table_text = "v2"
    snapshot.run_only(tmp_path, "season-tables", client_for(wiki))
    assert [r["kind"] for r in wiki.log] == ["templates", "templates", "pages"]  # no discovery
    for file, content in others.items():
        if file.name != "season_tables.json":
            assert file.read_bytes() == content
    after = json.loads(manifest_path.read_text(encoding="utf-8"))
    before = json.loads(full)
    assert after["exported_at"] == before["exported_at"]
    assert [e["path"] for e in after["files"]] == [e["path"] for e in before["files"]]
    changed = [a["path"] for a, b in zip(after["files"], before["files"], strict=True) if a != b]
    assert changed == ["lookups/season_tables.json"]  # the items' entries are as they were
    # a second run on the same wiki changes nothing
    unchanged = manifest_path.read_bytes()
    snapshot.run_only(tmp_path, "season-tables", client_for(wiki))
    assert manifest_path.read_bytes() == unchanged


def test_only_season_tables_adds_its_entry_last_to_an_older_manifest(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    manifest_path = tmp_path / "raw/cargo/manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest["files"] = [e for e in manifest["files"] if e["table"] != "season_tables"]
    manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
    (tmp_path / "raw/cargo/lookups/season_tables.json").unlink()
    snapshot.run_only(tmp_path, "season-tables", client_for(FakeWiki()))
    assert tables_entry(tmp_path)["rows"] == 3
    assert len(manifest_of(tmp_path)["files"]) == len(manifest["files"]) + 1


def test_only_season_tables_needs_a_manifest(tmp_path: Path) -> None:
    wiki = FakeWiki()
    with pytest.raises(CargoError, match="run a full export first"):
        snapshot.run_only(tmp_path, "season-tables", client_for(wiki))
    assert not wiki.log


def test_a_season_table_page_that_does_not_come_back_stops_the_export(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    wiki = FakeWiki()
    original = wiki.__call__

    def dropping(url: str, headers: Mapping[str, str], timeout: float) -> Response:
        reply = original(url, headers, timeout)
        if "pageids=6001" in url:
            body = json.loads(reply.body)
            body["query"]["pages"] = body["query"]["pages"][:-1]
            return Response(200, reply.content_type, json.dumps(body).encode())
        return reply

    with pytest.raises(CargoError, match=r"1 season table page.*did not come back"):
        snapshot.run_only(tmp_path, "season-tables", CargoClient(dropping, sleep=lambda _: None))


# --- the guards against a short answer (T72) ----------------------------------------------


def raw_tree(data_dir: Path) -> dict[str, bytes]:
    """Every file under raw/cargo, with its bytes: the proof that a stopped run changed nothing."""
    root = data_dir / "raw" / "cargo"
    return {p.relative_to(root).as_posix(): p.read_bytes() for p in root.rglob("*") if p.is_file()}


def drop_season(wiki: FakeWiki, table: str, label: str, keep: int = 0) -> None:
    kept: list[dict[str, Any]] = []
    for row in wiki.tables[table]:
        if str(row["Season"]) == label:
            if keep <= 0:
                continue
            keep -= 1
        kept.append(row)
    wiki.tables[table] = kept


def lose_a_row_during_the_run(wiki: FakeWiki, table: str) -> CargoClient:
    """A client whose wiki loses the last row of ``table`` after discovery, at the first row
    export of it: the second try of ``_verified`` then counts the short table and agrees."""
    original = wiki.__call__
    state = {"done": False}

    def call(url: str, headers: Mapping[str, str], timeout: float) -> Response:
        query = urllib.parse.parse_qs(urllib.parse.urlsplit(url).query)
        is_row_export = query.get("tables") == [table] and "COUNT(*)=n" not in query["fields"][0]
        if is_row_export and not state["done"]:
            state["done"] = True
            wiki.tables[table] = wiki.tables[table][:-1]
        return original(url, headers, timeout)

    return CargoClient(call, sleep=lambda _: None)


def test_a_first_export_says_there_is_nothing_to_compare(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    assert "no earlier manifest" in capsys.readouterr().out


def test_a_short_discovery_changes_nothing_and_names_every_sport(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    before = raw_tree(tmp_path)
    wiki = FakeWiki()
    drop_season(wiki, "Football_Games", "1976/77")  # gone
    drop_season(wiki, "Basketball_Achievements", "1976/77", keep=1)  # 2 titles, 1 left
    wiki.tables["Volleyball_Games"].append({"Season": "2000/01", "Opponent": "x"})  # a gain
    with pytest.raises(CargoError) as caught:
        snapshot.run(tmp_path, False, client_for(wiki))
    text = str(caught.value)
    assert "football 1976/77: gone (was 3 games)" in text
    assert "basketball 1976/77: 1 titles (was 2)" in text
    assert "--accept-fall" in text and "check the wiki" in text
    assert "2000/01" not in text  # a gain is no fall, and it does not hide the others
    assert not wiki.exports()
    assert raw_tree(tmp_path) == before


def test_a_renamed_season_label_is_a_fall(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    wiki = FakeWiki()
    for row in wiki.tables["Volleyball_Games"]:
        if row["Season"] == "1966/68":
            row["Season"] = "1966/67"
    with pytest.raises(CargoError, match=r"volleyball 1966/68: gone \(was 1 games\)"):
        snapshot.run(tmp_path, False, client_for(wiki))


def test_refresh_is_guarded_the_same(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    wiki = FakeWiki()
    drop_season(wiki, "Football_Games", "1937")
    with pytest.raises(CargoError, match=r"football 1937: gone \(was 2 games\)"):
        snapshot.run(tmp_path, True, client_for(wiki))
    assert not wiki.exports()


def test_accept_fall_lets_a_short_discovery_through_and_says_so(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    wiki = FakeWiki()
    drop_season(wiki, "Football_Games", "1976/77")
    snapshot.run(tmp_path, False, client_for(wiki), accept_fall=True)
    assert "football 1976/77: gone (was 3 games)" in capsys.readouterr().out
    paths = {f["path"] for f in manifest_of(tmp_path)["files"]}
    assert "games/f_games/1976-77.json" not in paths  # the manifest follows the wiki


def test_a_games_file_that_loses_a_row_mid_run_is_never_written(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    first = raw_tree(tmp_path)
    wiki = FakeWiki()
    # --refresh fetches every file again; football 1966/68 loses its game mid-run
    with pytest.raises(CargoError) as caught:
        snapshot.run(tmp_path, True, lose_a_row_during_the_run(wiki, "Football_Games"))
    assert "games/f_games/1966-68.json: 0 rows (was 1)" in str(caught.value)
    assert "the old file stays" in str(caught.value) and "--accept-fall" in str(caught.value)
    now = raw_tree(tmp_path)
    assert now["games/f_games/1966-68.json"] == first["games/f_games/1966-68.json"]
    assert now["games/f_games/1937.json"] == first["games/f_games/1937.json"]  # saved, as before
    assert not [name for name in now if name.endswith(".tmp")]


def test_accept_fall_writes_the_short_games_file(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    client = lose_a_row_during_the_run(FakeWiki(), "Football_Games")
    snapshot.run(tmp_path, True, client, accept_fall=True)
    assert "--accept-fall lets this through" in capsys.readouterr().out
    rows = {f["path"]: f["rows"] for f in manifest_of(tmp_path)["files"]}
    assert rows["games/f_games/1966-68.json"] == 0


def test_other_files_may_lose_a_tenth_and_say_so(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    sport = config.SPORTS[0]
    table, path = sport.lookup_tables[0], sport.lookup_files[0]
    wiki = FakeWiki()
    wiki.tables[table] = [{"Name": str(n), "_pageID": str(n)} for n in range(20)]
    snapshot.run(tmp_path, False, client_for(wiki))
    wiki.tables[table] = wiki.tables[table][:18]  # 90%: written, with a line
    snapshot.run(tmp_path, True, client_for(wiki))
    assert f"smaller than before, written: {path}: 18 rows (was 20)" in capsys.readouterr().out
    before = raw_tree(tmp_path)
    wiki.tables[table] = wiki.tables[table][:16]  # 16 of 18 is under 90%
    with pytest.raises(CargoError, match=rf"{path}: 16 rows \(was 18\): the old file stays"):
        snapshot.run(tmp_path, True, client_for(wiki))
    assert raw_tree(tmp_path)[path] == before[path]
    snapshot.run(tmp_path, True, client_for(wiki), accept_fall=True)
    assert {f["path"]: f["rows"] for f in manifest_of(tmp_path)["files"]}[path] == 16


def test_a_rerun_after_a_stop_is_guarded_by_the_players_file_on_disk(tmp_path: Path) -> None:
    """A new game with no players refetches the games file and unlists its players file; the
    short players file is then stopped by the rows of the file on disk, also on the rerun."""
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    wiki = FakeWiki()
    sport = config.SPORTS[0]
    last = next(r for r in wiki.tables[sport.games_table] if r["Season"] == "1976/77")  # no players
    wiki.tables[sport.players_table] = [
        r for r in wiki.tables[sport.players_table] if r["_pageID"] != last["_pageID"]
    ]
    wiki.tables[sport.games_table].append(
        {"Season": "1976/77", "Opponent": "x", "_pageID": "999", "_pageName": "new"}
    )  # one more game: 4 games, 4 players rows, was 6
    for _ in range(2):
        with pytest.raises(CargoError, match=r"players/f_players/1976-77\.json: 4 rows \(was 6\)"):
            snapshot.run(tmp_path, False, client_for(wiki))
    assert "players/f_players/1976-77.json" not in {
        f["path"] for f in manifest_of(tmp_path)["files"]
    }  # unlisted, so it is fetched (and checked) again
    snapshot.run(tmp_path, False, client_for(wiki), accept_fall=True)
    rows = {f["path"]: f["rows"] for f in manifest_of(tmp_path)["files"]}
    assert rows["players/f_players/1976-77.json"] == 4


def test_season_tables_that_lose_a_page_are_not_written(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    manifest_path = tmp_path / "raw/cargo/manifest.json"
    before = raw_tree(tmp_path)
    wiki = FakeWiki()
    wiki.table_ids = [6001, 6002]
    with pytest.raises(CargoError, match=r"lookups/season_tables\.json: 2 rows \(was 3\)"):
        snapshot.run_only(tmp_path, "season-tables", client_for(wiki))
    assert raw_tree(tmp_path) == before and manifest_path.exists()
    with pytest.raises(CargoError, match=r"lookups/season_tables\.json: 2 rows \(was 3\)"):
        snapshot.run(tmp_path, False, client_for(wiki))  # the full run stops at the same place
    assert raw_tree(tmp_path) == before
    snapshot.run_only(tmp_path, "season-tables", client_for(wiki), accept_fall=True)
    assert tables_entry(tmp_path)["rows"] == 2


@pytest.mark.parametrize("refresh", [False, True])
def test_a_killed_accept_fall_run_is_stopped_again_without_the_flag(
    tmp_path: Path, refresh: bool
) -> None:
    """The manifest keeps a lost season until a run completes, so the first guard still sees it."""
    snapshot.run(tmp_path, False, client_for(FakeWiki()))

    def short_wiki(kill: bool) -> FakeWiki:
        wiki = FakeWiki()
        drop_season(wiki, "Football_Games", "1976/77")
        wiki.tables["Football_Games"].append(  # one more game in 1937: that file is fetched
            {"Season": "1937", "Opponent": "x", "_pageID": "888", "_pageName": "new"}
        )
        if kill:
            wiki.kill_on_table = config.SPORTS[0].players_table  # after the games file is saved
        return wiki

    lost = "games/f_games/1976-77.json"
    with pytest.raises(Killed):
        snapshot.run(tmp_path, refresh, client_for(short_wiki(True)), accept_fall=True)
    assert lost in {f["path"] for f in manifest_of(tmp_path)["files"]}  # saved, still listed
    after_kill = raw_tree(tmp_path)
    with pytest.raises(CargoError, match=r"football 1976/77: gone \(was 3 games\)"):
        snapshot.run(tmp_path, refresh, client_for(short_wiki(False)))
    assert raw_tree(tmp_path) == after_kill
    snapshot.run(tmp_path, refresh, client_for(short_wiki(False)), accept_fall=True)
    assert lost not in {f["path"] for f in manifest_of(tmp_path)["files"]}  # completed: dropped


# --- the collectible items (T57) -------------------------------------------------------------


def item_entries(data_dir: Path) -> dict[str, dict[str, Any]]:
    return {
        e["path"]: e for e in manifest_of(data_dir)["files"] if e["table"] == config.ITEMS_TABLE
    }


def test_each_kind_of_item_is_one_file_of_the_file_pages_of_its_prefixes(tmp_path: Path) -> None:
    wiki = FakeWiki()
    snapshot.run(tmp_path, False, client_for(wiki))
    entries = item_entries(tmp_path)
    assert list(entries) == [
        "items/ticket.json",
        "items/poster.json",
        "items/program.json",
        "items/scarf.json",
        "items/season_card.json",
    ]
    ticket = entries["items/ticket.json"]
    assert (ticket["sport"], ticket["season"], ticket["rows"]) == (None, None, 3)
    assert ticket["fields"] == ["_pageID", "_pageName", "wikitext", "sha1"]
    rows = json.loads((tmp_path / "raw/cargo/items/ticket.json").read_text("utf-8"))
    assert [r["_pageID"] for r in rows] == [70000, 70001, 70002]  # `continue` followed, sorted
    assert rows[2] == {
        "_pageID": 70002,
        "_pageName": "קובץ:כרטיס משחק 2.jpg",
        "wikitext": "v1 of 70002",
        "sha1": "sha70002",
    }
    # the programmes are listed under both spellings, 3 pages each, one file
    program = json.loads((tmp_path / "raw/cargo/items/program.json").read_text("utf-8"))
    assert entries["items/program.json"]["rows"] == len(program) == 6
    prefixes = [r["where"] for r in wiki.log if r["kind"] == "files"]
    assert (
        prefixes
        == ["כרטיס משחק"] * 2
        + ["כרזת משחק"] * 2
        + ["תוכניית משחק"] * 2
        + ["תכניית משחק"] * 2
        + ["צעיף משחק"] * 2
        + ["מנוי"] * 2
    )


def test_items_are_asked_for_again_but_written_only_when_they_changed(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    path = tmp_path / "raw/cargo/items/poster.json"
    before = path.stat().st_mtime_ns
    same = FakeWiki()
    snapshot.run(tmp_path, False, client_for(same))
    assert len([r for r in same.log if r["kind"] == "files"]) == 12  # asked again: no count helps
    assert path.stat().st_mtime_ns == before
    changed = FakeWiki()
    changed.item_text = "v2"  # an edited tag
    snapshot.run(tmp_path, False, client_for(changed))
    assert "v2 of" in path.read_text(encoding="utf-8")
    entry = item_entries(tmp_path)["items/poster.json"]
    assert entry["sha256"] == hashlib.sha256(path.read_bytes()).hexdigest()


def test_only_items_fetches_just_the_item_files(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    manifest_path = tmp_path / "raw/cargo/manifest.json"
    full = manifest_path.read_bytes()
    root = tmp_path / "raw" / "cargo"
    others = {
        p: p.read_bytes()
        for p in root.rglob("*.json")
        if p.parent.name != "items" and p.name != "manifest.json"
    }
    wiki = FakeWiki()
    wiki.item_text = "v2"
    snapshot.run_only(tmp_path, "items", client_for(wiki))
    assert {r["kind"] for r in wiki.log} == {"files"}  # no discovery, no season tables
    assert all(p.read_bytes() == content for p, content in others.items())
    after, before = json.loads(manifest_path.read_text("utf-8")), json.loads(full)
    assert after["exported_at"] == before["exported_at"]
    assert [e["path"] for e in after["files"]] == [e["path"] for e in before["files"]]
    changed = [a["path"] for a, b in zip(after["files"], before["files"], strict=True) if a != b]
    assert changed == [item.file for item in config.ITEM_KINDS]
    unchanged = manifest_path.read_bytes()
    snapshot.run_only(tmp_path, "items", client_for(wiki))  # the same answer: nothing is written
    assert manifest_path.read_bytes() == unchanged


def test_only_items_puts_the_entries_after_the_season_tables_of_an_older_manifest(
    tmp_path: Path,
) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    manifest_path = tmp_path / "raw/cargo/manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest["files"] = [e for e in manifest["files"] if e["table"] != config.ITEMS_TABLE]
    manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
    for item in config.ITEM_KINDS:
        (tmp_path / "raw/cargo" / item.file).unlink()
    snapshot.run_only(tmp_path, "items", client_for(FakeWiki()))
    assert [e["path"] for e in manifest_of(tmp_path)["files"][-10:]] == [
        "lookups/season_tables.json",
        *(item.file for item in config.ITEM_KINDS),
        "lookups/albums.json",
        "lookups/current_squads.json",
        "lookups/venue_pages.json",
        "lookups/library.json",
    ]


def test_an_item_file_may_lose_a_tenth_but_not_more(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    big = FakeWiki()
    big.item_pages = 20
    snapshot.run(tmp_path, False, client_for(big))
    path = "items/ticket.json"
    small = FakeWiki()
    small.item_pages = 18  # 18 of 20: written, with a line
    snapshot.run_only(tmp_path, "items", client_for(small))
    assert f"smaller than before, written: {path}: 18 rows (was 20)" in capsys.readouterr().out
    before = raw_tree(tmp_path)
    smaller = FakeWiki()
    smaller.item_pages = 16  # 16 of 18 is under 90%
    with pytest.raises(CargoError, match=rf"{path}: 16 rows \(was 18\): the old file stays"):
        snapshot.run_only(tmp_path, "items", client_for(smaller))
    assert raw_tree(tmp_path) == before  # nothing changed, the manifest included
    snapshot.run_only(tmp_path, "items", client_for(smaller), accept_fall=True)
    assert item_entries(tmp_path)[path]["rows"] == 16


def test_a_prefix_that_lists_nothing_stops_the_export(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    before = raw_tree(tmp_path)
    wiki = FakeWiki()
    wiki.item_pages = 0
    with pytest.raises(CargoError, match="none listed"):
        snapshot.run_only(tmp_path, "items", client_for(wiki))
    assert raw_tree(tmp_path) == before


def test_two_prefixes_that_list_one_page_stop_the_export(tmp_path: Path) -> None:
    wiki = FakeWiki()
    wiki.item_base["תכניית משחק"] = wiki.item_base["תוכניית משחק"]  # the same page IDs
    with pytest.raises(CargoError, match=r"program\.json.*listed twice"):
        snapshot.run(tmp_path, False, client_for(wiki))


# --- the album categories (T51) --------------------------------------------------------------


def albums_entry(data_dir: Path) -> dict[str, Any]:
    (entry,) = [e for e in manifest_of(data_dir)["files"] if e["table"] == config.ALBUMS_TABLE]
    return dict(entry)


def test_the_albums_are_one_file_of_the_two_kinds_of_category_and_nothing_else(
    tmp_path: Path,
) -> None:
    wiki = FakeWiki()
    snapshot.run(tmp_path, False, client_for(wiki))
    entry = albums_entry(tmp_path)
    assert (entry["path"], entry["sport"], entry["season"]) == ("lookups/albums.json", None, None)
    assert entry["fields"] == ["_pageName", "files"] and entry["rows"] == 3
    rows = json.loads((tmp_path / "raw/cargo/lookups/albums.json").read_text("utf-8"))
    assert rows == [  # `continue` followed, sorted by name, the other categories dropped
        {"_pageName": "קטגוריה:א/תמונות", "files": 11},
        {"_pageName": "קטגוריה:ב (כדורסל)/תמונות", "files": 3},
        {"_pageName": "קטגוריה:מדבקות וקלפים של א (כדורגל)", "files": 7},
    ]
    assert [e["path"] for e in manifest_of(tmp_path)["files"]][-4] == "lookups/albums.json"
    assert len([r for r in wiki.log if r["kind"] == "categories"]) == 3  # 6 categories, 2 a request


def test_albums_are_asked_for_again_but_written_only_when_they_changed(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    path = tmp_path / "raw/cargo/lookups/albums.json"
    before = path.stat().st_mtime_ns
    same = FakeWiki()
    snapshot.run(tmp_path, False, client_for(same))
    assert len([r for r in same.log if r["kind"] == "categories"]) == 3  # asked again
    assert path.stat().st_mtime_ns == before
    changed = FakeWiki()
    changed.albums[3] = ("א/תמונות", 12)
    snapshot.run(tmp_path, False, client_for(changed))
    assert '"files": 12' in path.read_text(encoding="utf-8")
    assert albums_entry(tmp_path)["sha256"] == hashlib.sha256(path.read_bytes()).hexdigest()


def test_only_albums_fetches_just_that_file(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    manifest_path = tmp_path / "raw/cargo/manifest.json"
    full = manifest_path.read_bytes()
    root = tmp_path / "raw" / "cargo"
    others = {
        p: p.read_bytes()
        for p in root.rglob("*.json")
        if p.name not in ("manifest.json", "albums.json")
    }
    wiki = FakeWiki()
    wiki.albums[3] = ("א/תמונות", 12)
    snapshot.run_only(tmp_path, "albums", client_for(wiki))
    assert {r["kind"] for r in wiki.log} == {"categories"}  # no discovery, no other file
    assert all(p.read_bytes() == content for p, content in others.items())
    after, before = json.loads(manifest_path.read_text("utf-8")), json.loads(full)
    assert after["exported_at"] == before["exported_at"]
    assert [e["path"] for e in after["files"]] == [e["path"] for e in before["files"]]
    changed = [a["path"] for a, b in zip(after["files"], before["files"], strict=True) if a != b]
    assert changed == ["lookups/albums.json"]
    unchanged = manifest_path.read_bytes()
    snapshot.run_only(tmp_path, "albums", client_for(wiki))  # the same answer: nothing is written
    assert manifest_path.read_bytes() == unchanged


def test_only_items_keeps_the_albums_entry_last(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    wiki = FakeWiki()
    wiki.item_text = "v2"
    snapshot.run_only(tmp_path, "items", client_for(wiki))
    paths = [e["path"] for e in manifest_of(tmp_path)["files"]]
    assert paths[-10:] == [
        "lookups/season_tables.json",
        *(item.file for item in config.ITEM_KINDS),
        "lookups/albums.json",
        "lookups/current_squads.json",
        "lookups/venue_pages.json",
        "lookups/library.json",
    ]


def test_only_albums_adds_its_entry_last_to_an_older_manifest(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    manifest_path = tmp_path / "raw/cargo/manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest["files"] = [e for e in manifest["files"] if e["table"] != config.ALBUMS_TABLE]
    manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
    (tmp_path / "raw/cargo/lookups/albums.json").unlink()
    snapshot.run_only(tmp_path, "albums", client_for(FakeWiki()))
    assert albums_entry(tmp_path)["rows"] == 3
    assert len(manifest_of(tmp_path)["files"]) == len(manifest["files"]) + 1


def test_an_albums_file_may_lose_a_tenth_but_not_more(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    big = FakeWiki()
    big.albums = [(f"p{n}/תמונות", 1) for n in range(19)] + [("מדבקות וקלפים של א (כדורגל)", 1)]
    snapshot.run(tmp_path, False, client_for(big))
    path = "lookups/albums.json"
    small = FakeWiki()
    small.albums = big.albums[1:]  # 19 of 20: written, with a line
    snapshot.run_only(tmp_path, "albums", client_for(small))
    assert f"smaller than before, written: {path}: 19 rows (was 20)" in capsys.readouterr().out
    before = raw_tree(tmp_path)
    smaller = FakeWiki()
    smaller.albums = big.albums[3:]  # 17 of 19 is under 90%
    with pytest.raises(CargoError, match=rf"{path}: 17 rows \(was 19\): the old file stays"):
        snapshot.run_only(tmp_path, "albums", client_for(smaller))
    assert raw_tree(tmp_path) == before  # nothing changed, the manifest included
    snapshot.run_only(tmp_path, "albums", client_for(smaller), accept_fall=True)
    assert albums_entry(tmp_path)["rows"] == 17


@pytest.mark.parametrize("lost", ["stickers", "photos"])
def test_a_kind_that_lists_nothing_stops_the_export(tmp_path: Path, lost: str) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    before = raw_tree(tmp_path)
    wiki = FakeWiki()
    wiki.albums = [
        (name, files)
        for name, files in wiki.albums
        if name.endswith("/תמונות") != (lost == "photos")
        and name.startswith("מדבקות וקלפים") != (lost == "stickers")
    ]
    with pytest.raises(CargoError, match=f"no {lost} category listed"):
        snapshot.run_only(tmp_path, "albums", client_for(wiki), accept_fall=True)
    assert raw_tree(tmp_path) == before


# --- the list of sources (T91) ------------------------------------------------------------


def made_up_sources(rows: list[dict[str, Any]]) -> tuple[sources.Source, sources.Source]:
    """A source of each kind that asks the wiki nothing: its rows are the list given."""

    def per_sport(sport: config.SportConfig | None, seasons: Any) -> list[sources.FileSpec]:
        assert sport is not None
        return [sources.FileSpec(f"lookups/{sport.prefix}_made_up.json")]

    def shared(sport: config.SportConfig | None, seasons: Any) -> list[sources.FileSpec]:
        return [sources.FileSpec("lookups/made_up_shared.json")]

    def fetch(client: CargoClient, job: sources.Job) -> list[dict[str, Any]]:
        return list(rows)

    def query(job: sources.Job) -> str:
        return f"made up for {job.path}"

    fields = ("_pageName",)
    return (
        sources.Source("made_up", fields, per_sport, fetch, query),
        sources.Source(
            "made_up_shared",
            fields,
            shared,
            fetch,
            query,
            shared=True,
            only="made-up",
            only_help="the made-up file",
        ),
    )


def test_a_source_added_to_the_list_is_fetched_and_listed_in_its_place(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    rows = [{"_pageName": "one"}]
    per_sport, shared = made_up_sources(rows)
    monkeypatch.setattr(sources, "SOURCES", (*sources.SOURCES, per_sport, shared))
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    paths = [f["path"] for f in manifest_of(tmp_path)["files"]]
    for sport in config.SPORTS:  # after the sport's own title games, before the next sport
        here = paths.index(f"lookups/{sport.prefix}_made_up.json")
        assert paths[here - 1] == sport.title_games_file
    assert paths[-1] == "lookups/made_up_shared.json"  # after the library
    assert paths[-2] == config.LIBRARY_FILE
    entry = next(f for f in manifest_of(tmp_path)["files"] if f["path"] == paths[-1])
    assert (entry["query"], entry["fields"], entry["rows"]) == (
        "made up for lookups/made_up_shared.json",
        ["_pageName"],
        1,
    )
    assert "made-up" in sources.only_names()
    assert "the made-up file" in sources.only_help()

    rows.append({"_pageName": "two"})  # only it changes: --only fetches it, and nothing else
    wiki = FakeWiki()
    snapshot.run_only(tmp_path, "made-up", client_for(wiki))
    assert not wiki.log
    after = manifest_of(tmp_path)["files"]
    assert [f["path"] for f in after] == paths
    assert after[-1]["rows"] == 2


def test_only_that_fails_on_its_second_file_leaves_the_first_listed_with_its_hash(
    tmp_path: Path,
) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    before = [f["path"] for f in manifest_of(tmp_path)["files"]]
    wiki = FakeWiki()
    wiki.item_text = "v2"  # every item file changed

    def stops_at_posters(url: str, headers: Mapping[str, str], timeout: float) -> Response:
        if "gapprefix=%D7%9B%D7%A8%D7%96%D7%AA" in url:  # `כרזת משחק`, the second kind
            raise Killed("poster")
        return wiki(url, headers, timeout)

    with pytest.raises(Killed):
        snapshot.run_only(tmp_path, "items", CargoClient(stops_at_posters, sleep=lambda _: None))
    listed = {f["path"]: f for f in manifest_of(tmp_path)["files"]}
    assert list(listed) == before  # the same place
    ticket = listed["items/ticket.json"]
    assert (
        ticket["sha256"]
        == hashlib.sha256((tmp_path / "raw/cargo/items/ticket.json").read_bytes()).hexdigest()
    )
    assert "v2" in (tmp_path / "raw/cargo/items/ticket.json").read_text(encoding="utf-8")
    poster = listed["items/poster.json"]  # not reached: still the old file and its old hash
    assert (
        poster["sha256"]
        == hashlib.sha256((tmp_path / "raw/cargo/items/poster.json").read_bytes()).hexdigest()
    )


def test_only_squads_is_one_request_for_the_three_templates(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    wiki = FakeWiki()
    wiki.squad_text = "א, ב, ג"
    snapshot.run_only(tmp_path, "squads", client_for(wiki))
    assert [(r["kind"], r["where"]) for r in wiki.log] == [
        (
            "pages",
            "תבנית:שחקני סגל נוכחי בכדורגל|תבנית:שחקני סגל נוכחי בכדורסל|"
            "תבנית:שחקני סגל נוכחי בכדורעף",
        )
    ]
    rows = json.loads((tmp_path / "raw/cargo/lookups/current_squads.json").read_text("utf-8"))
    assert [row["wikitext"] for row in rows] == ["א, ב, ג"] * 3


@pytest.mark.parametrize(
    ("text", "missing", "message"),
    [
        ("א", "תבנית:שחקני סגל נוכחי בכדורסל", "did not come back"),
        ("<noinclude>א, ב</noinclude>", "", "lists nobody"),
        ("#הפניה [[תבנית:אחרת]]", "", "not a plain name"),
    ],
)
def test_a_squad_list_that_cannot_be_read_stops_the_export(
    tmp_path: Path, text: str, missing: str, message: str
) -> None:
    wiki = FakeWiki()
    wiki.squad_text = text
    wiki.missing_pages = {missing}
    with pytest.raises(CargoError, match=message):
        snapshot.run(tmp_path, False, client_for(wiki))
    assert not (tmp_path / "raw/cargo/lookups/current_squads.json").exists()


# --- venue pages (T146) ------------------------------------------------------------------------


def test_only_venues_fetches_the_pages_of_the_three_categories(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    wiki = FakeWiki()
    snapshot.run_only(tmp_path, "venues", client_for(wiki))
    assert [(r["kind"], r["where"]) for r in wiki.log] == [
        *(("category", sport.venues_category) for sport in config.SPORTS),
        ("pages", "5001|5002|5011|5012|5021|5022"),
    ]
    rows = json.loads((tmp_path / "raw/cargo/lookups/venue_pages.json").read_text("utf-8"))
    assert [row["_pageID"] for row in rows] == [5001, 5002, 5011, 5012, 5021, 5022]


# --- the pages changed since the last export (T132) ------------------------------------------


def rows_of(data_dir: Path, path: str) -> list[dict[str, Any]]:
    text = (data_dir / "raw" / "cargo" / path).read_text(encoding="utf-8")
    return json.loads(text)  # type: ignore[no-any-return]


def changes_from(data_dir: Path) -> str:
    path = data_dir / "raw" / "cargo" / "last_export.json"
    return str(json.loads(path.read_text(encoding="utf-8"))["changes_from"])


def test_a_quiet_export_leaves_the_manifest_byte_for_byte_and_moves_only_the_time(
    tmp_path: Path,
) -> None:
    first = FakeWiki()
    snapshot.run(tmp_path, False, client_for(first))
    before = raw_tree(tmp_path)
    quiet = FakeWiki()
    quiet.now = "2026-12-30T12:00:00Z"
    # an edit that shows in no row: the games file is fetched, the same bytes, and its players
    quiet.changes = [(101, "2026-12-30T08:00:00Z")]
    snapshot.run(tmp_path, False, client_for(quiet))
    assert season_exports(quiet)
    after = raw_tree(tmp_path)
    assert after["manifest.json"] == before["manifest.json"]
    assert [name for name in after if after[name] != before[name]] == ["last_export.json"]
    assert changes_from(tmp_path) == "2026-12-30T11:00:00Z"


def test_an_edited_game_player_line_and_title_are_found_by_a_plain_export(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    wiki = FakeWiki()
    wiki.now = "2026-12-30T12:00:00Z"
    football, basketball = config.SPORTS[0], config.SPORTS[1]
    game = next(r for r in wiki.tables[football.games_table] if r["Season"] == 1937)
    game["Opponent"] = "edited"
    other = next(r for r in wiki.tables[basketball.games_table] if r["Season"] == "1966/68")
    line = next(
        r for r in wiki.tables[basketball.players_table] if r["_pageID"] == other["_pageID"]
    )
    line["PlayerName"] = "edited"
    for row in wiki.tables["Volleyball_Achievements"]:
        if row["Season"] == 1937:
            row["Opponent"] = "edited"
    pages = (int(game["_pageID"]), int(other["_pageID"]), 4002, 31337)  # the last: in no file
    wiki.changes = [(page, "2026-12-30T08:00:00Z") for page in pages]  # three answers of two
    wiki.changes.append((101 + 1, "2026-12-29T10:59:59Z"))  # before `changes_from`: not listed
    capsys.readouterr()
    snapshot.run(tmp_path, False, client_for(wiki))

    assert [r["where"] for r in wiki.log if r["kind"] == "changes"] == ["2026-12-29T11:00:00Z"] * 2
    out = capsys.readouterr().out
    # 1 games + 1 players (football), 1 + 1 (basketball), the 3 titles files of the season page
    assert "4 pages changed since 2026-12-29T11:00:00Z: 7 season files hold them" in out
    assert {table for table, _ in season_exports(wiki)} == {
        "Football_Games",
        "Games_Events",
        "Basketball_Games",
        "Basketball_Player_Game_Events_Summary",
        "Volleyball_Achievements",
    }
    assert rows_of(tmp_path, "games/f_games/1937.json")[0]["Opponent"] == "edited"
    edited = rows_of(tmp_path, "players/b_players/1966-68.json")
    assert [r["PlayerName"] for r in edited] == ["edited", "p1"]
    assert rows_of(tmp_path, "achievements/v_achievements/1937.json")[0]["Opponent"] == "edited"
    assert "3 files rewritten" in out  # an edit that shows in no row rewrites nothing
    assert changes_from(tmp_path) == "2026-12-30T11:00:00Z"


def test_only_a_completed_run_moves_changes_from_and_a_quiet_one_does(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    assert changes_from(tmp_path) == "2026-12-29T11:00:00Z"  # an hour before

    killed = FakeWiki()
    killed.now = "2026-12-30T12:00:00Z"
    killed.changes = [(101, "2026-12-30T08:00:00Z")]
    killed.kill_on_table = "Games_Events"
    with pytest.raises(Killed):
        snapshot.run(tmp_path, False, client_for(killed))
    assert changes_from(tmp_path) == "2026-12-29T11:00:00Z"

    quiet = FakeWiki()
    quiet.now = "2026-12-31T12:00:00Z"
    snapshot.run(tmp_path, False, client_for(quiet))
    assert changes_from(tmp_path) == "2026-12-31T11:00:00Z"


def test_changes_from_is_an_hour_before_the_start_of_the_run_not_its_end(tmp_path: Path) -> None:
    wiki = FakeWiki()
    wiki.seconds_a_request = 60  # the clock is read by the first request: 12:01
    snapshot.run(tmp_path, False, client_for(wiki))
    assert wiki.now > "2026-12-29T13:00:00Z"
    assert changes_from(tmp_path) == "2026-12-29T11:01:00Z"


def test_a_refresh_writes_the_time_too(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    wiki = FakeWiki()
    wiki.now = "2026-12-30T12:00:00Z"
    snapshot.run(tmp_path, True, client_for(wiki))
    assert changes_from(tmp_path) == "2026-12-30T11:00:00Z"


def test_exported_at_moves_after_an_export_that_changed_a_file(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    path = tmp_path / "raw/cargo/manifest.json"
    manifest = json.loads(path.read_text(encoding="utf-8"))
    manifest["exported_at"] = "2026-12-20T10:00:00+00:00"
    path.write_text(json.dumps(manifest), encoding="utf-8")
    wiki = FakeWiki()
    wiki.tables["Opponents"][0]["Name"] = "edited"
    snapshot.run(tmp_path, False, client_for(wiki))
    assert manifest_of(tmp_path)["exported_at"] > "2026-12-20T10:00:00+00:00"


def test_without_the_time_file_the_export_asks_from_a_day_before_and_a_killed_run_keeps_it(
    tmp_path: Path,
) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    last = tmp_path / "raw/cargo/last_export.json"
    last.unlink()
    path = tmp_path / "raw/cargo/manifest.json"
    manifest = json.loads(path.read_text(encoding="utf-8"))
    manifest["exported_at"] = "2026-12-20T10:00:00+00:00"
    path.write_text(json.dumps(manifest), encoding="utf-8")
    killed = FakeWiki()
    killed.changes = [(101, "2026-12-19T10:00:01Z")]
    killed.tables["Football_Games"][0]["Opponent"] = "edited"  # saved before the kill
    killed.kill_on_table = "Games_Events"
    with pytest.raises(Killed):
        snapshot.run(tmp_path, False, client_for(killed))
    assert [r["where"] for r in killed.log if r["kind"] == "changes"] == ["2026-12-19T10:00:00Z"]
    assert not last.exists()
    assert manifest_of(tmp_path)["exported_at"] == "2026-12-20T10:00:00+00:00"


def test_a_time_the_wiki_no_longer_lists_stops_the_export_and_names_refresh(
    tmp_path: Path,
) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    before = raw_tree(tmp_path)
    wiki = FakeWiki()
    wiki.oldest = "2026-12-29T11:00:01Z"
    with pytest.raises(CargoError, match="--refresh"):
        snapshot.run(tmp_path, False, client_for(wiki))
    assert raw_tree(tmp_path) == before
    wiki.log.clear()
    snapshot.run(tmp_path, True, client_for(wiki))
    assert not [r for r in wiki.log if r["kind"] in ("changes", "oldest")]


def test_the_changed_pages_skip_log_entries_of_no_page() -> None:
    def opener(url: str, headers: object, timeout: float) -> Response:
        entries = [{"type": "log", "pageid": 0}, {"type": "log"}, {"type": "edit", "pageid": 5}]
        body = {"query": {"recentchanges": entries}}
        return Response(200, "application/json", json.dumps(body).encode())

    client = CargoClient(opener, sleep=lambda _: None)
    assert client.changed_pages(datetime(2026, 12, 29, tzinfo=UTC)) == {5}


# --- library (T194) ---------------------------------------------------------------------------


def test_only_library_asks_the_table_for_its_pages_and_fetches_them(tmp_path: Path) -> None:
    snapshot.run(tmp_path, False, client_for(FakeWiki()))
    wiki = FakeWiki()
    snapshot.run_only(tmp_path, "library", client_for(wiki))
    assert [(r["kind"], r["table"]) for r in wiki.log] == [
        ("rows", config.LIBRARY_CARGO_TABLE),
        ("count", config.LIBRARY_CARGO_TABLE),
        ("pages", "library"),
    ]
    rows = json.loads((tmp_path / "raw/cargo/lookups/library.json").read_text("utf-8"))
    assert [r["_pageID"] for r in rows] == [11001, 11002]
