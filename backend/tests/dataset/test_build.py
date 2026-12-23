import hashlib
import json
import shutil
from pathlib import Path
from typing import Any

import pytest

from maccabipedia.dataset import build, validate
from maccabipedia.dataset.tables import achievements
from maccabipedia.dataset.tables.common import RawFile
from maccabipedia.domain import shelf
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Achievement, Competition

FIXTURE_DATA = Path(__file__).parent / "fixtures" / "data"
GAME_FIELDS = [
    "id",
    "season_id",
    "played_on",
    "kickoff",
    "competition_id",
    "fixture",
    "opponent_id",
    "home_away",
    "venue_id",
    "crowd",
    "score_maccabi",
    "score_opponent",
    "penalties",
    "awarded",
    "awarded_maccabi",
    "awarded_opponent",
    "won_title",
    "wiki_page_id",
    "wiki_page_name",
]


@pytest.fixture
def data_dir(tmp_path: Path) -> Path:
    target = tmp_path / "data"
    shutil.copytree(FIXTURE_DATA, target)
    return target


def read(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def games(data_dir: Path, sport: str) -> dict[int, dict[str, Any]]:
    """Every built game of a sport by ``wiki_page_id``."""
    found: dict[int, dict[str, Any]] = {}
    for path in sorted((data_dir / "static" / sport / "games").glob("*.json")):
        for game in read(path):
            found[game["wiki_page_id"]] = game
    return found


def edit_raw(data_dir: Path, table: str, page_id: int, **changes: Any) -> None:
    """Change one raw row and keep the raw manifest's hash right."""
    cargo = data_dir / "raw" / "cargo"
    manifest = read(cargo / "manifest.json")
    for entry in manifest["files"]:
        if entry["table"] != table:
            continue
        path = cargo / entry["path"]
        rows = read(path)
        for row in rows:
            if row["_pageID"] == page_id:
                row.update(changes)
                text = json.dumps(rows, ensure_ascii=False, indent=1) + "\n"
                path.write_text(text, encoding="utf-8", newline="\n")
                entry["sha256"] = hashlib.sha256(text.encode("utf-8")).hexdigest()
                (cargo / "manifest.json").write_text(
                    json.dumps(manifest, ensure_ascii=False, indent=1) + "\n",
                    encoding="utf-8",
                    newline="\n",
                )
                return
    raise AssertionError(f"no row {page_id} in {table}")


def test_builds_per_sport_folders_with_identical_fields(data_dir: Path) -> None:
    report = build.build(data_dir)
    static = data_dir / "static"
    for sport in Sport:
        assert (static / sport.value / "teams.json").exists()
        assert (static / sport.value / "competitions.json").exists()
        for game in games(data_dir, sport.value).values():
            assert list(game) == GAME_FIELDS
            assert "sport" not in game
        team = read(static / sport.value / "teams.json")[0]
        assert list(team) == ["id", "name", "country", "wiki_group"]
    assert (static / "seasons.json").exists()
    assert (static / "venues.json").exists()
    assert sum(1 for name in report.row_counts if "/games/" in name) == 9
    assert read(static / "manifest.json")["row_counts"] == report.row_counts


def test_check_passes_on_the_built_files(data_dir: Path) -> None:
    build.run(data_dir)
    counts = validate.check(data_dir)
    assert sum(n for name, n in counts.items() if "/games/" in name) == 48


def test_raw_counts_are_kept(data_dir: Path) -> None:
    build.build(data_dir)
    raw = read(data_dir / "raw" / "cargo" / "manifest.json")
    for entry in raw["files"]:
        if entry["season"] is not None and "games" in entry["path"]:
            built = read(
                data_dir
                / "static"
                / entry["sport"]
                / "games"
                / (entry["season"].replace("/", "-") + ".json")
            )
            assert len(built) == entry["rows"]


def test_ids_are_one_space_and_rebuilds_are_byte_identical(data_dir: Path) -> None:
    build.build(data_dir)
    first = {p: p.read_bytes() for p in sorted(data_dir.rglob("*.json")) if "static" in p.parts}
    ids = (data_dir / "ids.json").read_bytes()
    build.build(data_dir)
    assert (data_dir / "ids.json").read_bytes() == ids
    for path, content in first.items():
        assert path.read_bytes() == content
    everything = [
        row["id"]
        for path in (data_dir / "static").rglob("*.json")
        if path.name not in ("manifest.json", "achievements.json")
        for row in read(path)
        if "id" in row  # the boxscore tables point at ids, they have none
    ]
    assert len(everything) == len(set(everything))
    assert b"\r" not in ids


def team_names(data_dir: Path, sport: str) -> dict[str, dict[str, Any]]:
    return {t["name"]: t for t in read(data_dir / "static" / sport / "teams.json")}


def test_lookup_names_win_over_the_games_value(data_dir: Path) -> None:
    build.build(data_dir)
    # The football games say `ביתר ירושלים` (quotes stripped); the lookup row says `בית"ר ...`.
    football = team_names(data_dir, "football")
    assert 'בית"ר ירושלים' in football
    assert "ביתר ירושלים" not in football
    assert football['בית"ר ירושלים']["country"] == "ישראל"
    assert football['בית"ר ירושלים']["wiki_group"] == 'בית"ר ירושלים'
    # Same for a looked-up football venue: `אצטדיון ימקא` in the games, quoted in the lookup.
    venues = {v["name"] for v in read(data_dir / "static" / "venues.json")}
    assert 'אצטדיון ימק"א' in venues
    assert "אצטדיון ימקא" not in venues
    competitions = read(data_dir / "static" / "football" / "competitions.json")
    assert all(isinstance(c["is_cup"], bool) for c in competitions)


def test_no_lookup_row_falls_back_to_the_games_value(data_dir: Path) -> None:
    build.build(data_dir)
    unknown = team_names(data_dir, "football")["קבוצה לא ידועה"]
    assert (unknown["country"], unknown["wiki_group"]) == (None, None)
    # A basketball opponent and a basketball venue with no lookup row.
    basketball = team_names(data_dir, "basketball")
    assert basketball["אליצור קרית אתא"]["country"] is None
    assert basketball["אליצור קרית אתא"]["wiki_group"] is None
    venues = {v["name"] for v in read(data_dir / "static" / "venues.json")}
    assert "אולם רמז" in venues
    # A looked-up basketball opponent keeps its quoted name and country.
    assert 'צסק"א מוסקבה' in basketball
    assert basketball['צסק"א מוסקבה']["country"] is not None


def test_awarded_scores(data_dir: Path) -> None:
    build.build(data_dir)
    football = games(data_dir, "football")
    basketball = games(data_dir, "basketball")
    volleyball = games(data_dir, "volleyball")
    # The default score (3:0, 20:0, 3:0) is not stored.
    for game in (football[9000001], basketball[9000012], volleyball[9000021]):
        assert game["awarded"] == 1
        assert (game["score_maccabi"], game["awarded_maccabi"], game["awarded_opponent"]) == (
            None,
            None,
            None,
        )
    assert football[9000003]["awarded"] == 2
    # 1976 basketball: 2:1 differs from the default, so it is an override.
    assert (basketball[64608]["awarded_maccabi"], basketball[64608]["awarded_opponent"]) == (2, 1)
    assert basketball[64608]["score_maccabi"] is None


def test_other_facts(data_dir: Path) -> None:
    build.build(data_dir)
    football = games(data_dir, "football")
    assert football[9000001]["kickoff"] is None
    assert football[9000001]["crowd"] is None
    assert football[9000001]["fixture"] is None
    assert football[9000001]["venue_id"] is None
    assert football[8958]["penalties"] == 2
    assert football[8958]["fixture"] == "חצי גמר"
    assert games(data_dir, "basketball")[9000011]["score_maccabi"] is None


def test_null_result_opt_is_skipped_and_counted(data_dir: Path) -> None:
    report = build.build(data_dir)
    assert report.result_checks_skipped == 1  # the 0:0 basketball game


def test_result_opt_mismatch_fails(data_dir: Path) -> None:
    edit_raw(data_dir, "Football_Games", 8958, ResultOpt=1)
    with pytest.raises(build.BuildError, match=r"8958.*ResultOpt"):
        build.build(data_dir)


def test_unknown_value_fails_with_the_page_id(data_dir: Path) -> None:
    edit_raw(data_dir, "Volleyball_Games", 9000021, HomeAway="מקום אחר")
    with pytest.raises(build.BuildError, match=r"9000021.*HomeAway"):
        build.build(data_dir)


def test_contradicting_awarded_score_fails(data_dir: Path) -> None:
    edit_raw(data_dir, "Basketball_Games", 9000012, TotalPointsMaccabi=0, TotalPointsOpponent=20)
    with pytest.raises(build.BuildError, match="contradicts"):
        build.build(data_dir)


def test_raw_file_changed_after_export_fails(data_dir: Path) -> None:
    path = data_dir / "raw" / "cargo" / "lookups" / "f_opponents.json"
    path.write_text(path.read_text(encoding="utf-8") + " ", encoding="utf-8")
    with pytest.raises(build.BuildError, match="sha256"):
        build.build(data_dir)


def test_season_in_the_wrong_file_fails(data_dir: Path) -> None:
    edit_raw(data_dir, "Football_Games", 8958, Season="2021/22")
    with pytest.raises(build.BuildError, match="8958"):
        build.build(data_dir)


def test_check_catches_a_football_game_pointing_to_a_basketball_team(data_dir: Path) -> None:
    build.build(data_dir)
    basketball_team = read(data_dir / "static" / "basketball" / "teams.json")[0]["id"]
    path = next((data_dir / "static" / "football" / "games").glob("1976-77.json"))
    rows = read(path)
    rows[0]["opponent_id"] = basketball_team
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with pytest.raises(validate.CheckError, match="not a football team"):
        validate.check(data_dir)


def test_check_catches_a_field_outside_the_model(data_dir: Path) -> None:
    build.build(data_dir)
    path = data_dir / "static" / "volleyball" / "games" / "1976-77.json"
    rows = read(path)
    rows[0]["weekday"] = 1
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with pytest.raises(validate.CheckError, match="invalid"):
        validate.check(data_dir)


def test_check_catches_a_changed_row_count(data_dir: Path) -> None:
    build.build(data_dir)
    path = data_dir / "static" / "football" / "games" / "1976-77.json"
    path.write_text(json.dumps(read(path)[:-1], ensure_ascii=False, indent=2) + "\n", "utf-8")
    with pytest.raises(validate.CheckError, match="row counts"):
        validate.check(data_dir)


def test_check_catches_a_bad_awarded_override(data_dir: Path) -> None:
    build.build(data_dir)
    path = data_dir / "static" / "basketball" / "games" / "1976-77.json"
    rows = read(path)
    for row in rows:
        if row["wiki_page_id"] == 64608:
            row["awarded_maccabi"], row["awarded_opponent"] = 1, 2
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with pytest.raises(validate.CheckError, match="contradicts"):
        validate.check(data_dir)


def test_check_catches_a_season_file_mismatch_and_bad_fixture(data_dir: Path) -> None:
    build.build(data_dir)
    path = data_dir / "static" / "football" / "games" / "1976-77.json"
    rows = read(path)
    rows[0]["fixture"] = " מחזור  1"
    rows[1]["played_on"] = "1990-01-01"
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with pytest.raises(validate.CheckError) as caught:
        validate.check(data_dir)
    text = str(caught.value)
    assert "fixture" in text
    assert "outside" in text


def test_manifest_lists_every_static_file_with_its_sha256(data_dir: Path) -> None:
    build.build(data_dir)
    static = data_dir / "static"
    manifest = read(static / "manifest.json")
    assert manifest["format_version"] == 2
    listed = manifest["file_sha256"]
    on_disk = {
        p.relative_to(static).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
        for p in static.rglob("*.json")
        if p.name != "manifest.json"
    }
    assert listed == on_disk
    assert list(listed) == sorted(listed)


def test_check_catches_a_changed_byte_that_still_parses(data_dir: Path) -> None:
    build.build(data_dir)
    path = data_dir / "static" / "venues.json"
    path.write_bytes(path.read_bytes() + b"\n")  # still valid JSON, one byte more
    with pytest.raises(validate.CheckError, match=r"venues\.json: sha256 differs"):
        validate.check(data_dir)


def test_check_catches_a_missing_and_an_extra_file(data_dir: Path) -> None:
    build.build(data_dir)
    static = data_dir / "static"
    (static / "football" / "games" / "1976-77.json").unlink()
    (static / "football" / "games" / "extra.json").write_text("[]\n", encoding="utf-8")
    with pytest.raises(validate.CheckError) as caught:
        validate.check(data_dir)
    text = str(caught.value)
    assert "football/games/1976-77.json: file is missing" in text
    assert "football/games/extra.json: file is not in manifest.json" in text


def test_check_without_a_build_says_so(tmp_path: Path) -> None:
    with pytest.raises(validate.CheckError, match="missing"):
        validate.check(tmp_path)


def test_an_undecodable_game_value_is_collected_with_the_page_id(data_dir: Path) -> None:
    edit_raw(data_dir, "Football_Games", 8958, Opponent="x&amp;amp;amp;amp;quot;y")
    edit_raw(data_dir, "Volleyball_Games", 9000021, Stadium="x&amp;amp;amp;amp;quot;y")
    with pytest.raises(build.BuildError) as caught:
        build.build(data_dir)
    text = "\n".join(caught.value.problems)
    assert "Football_Games 8958" in text
    assert "Volleyball_Games 9000021" in text


def test_an_undecodable_lookup_value_is_collected_with_table_and_page_id(
    data_dir: Path,
) -> None:
    path = data_dir / "raw" / "cargo" / "lookups" / "f_opponents.json"
    rows = read(path)
    page_id = rows[0]["_pageID"]
    edit_raw(data_dir, "Opponents", page_id, OriginalName="x&amp;amp;amp;amp;quot;y")
    with pytest.raises(build.BuildError, match=rf"Opponents {page_id}"):
        build.build(data_dir)


def test_a_date_with_a_coarser_precision_fails(data_dir: Path) -> None:
    edit_raw(data_dir, "Football_Games", 8958, Date__precision=2)
    with pytest.raises(build.BuildError, match=r"8958.*precision"):
        build.build(data_dir)


# --- Season titles (D83) ---------------------------------------------------------------


def replace_rows(data_dir: Path, relative: str, rows: list[dict[str, Any]]) -> None:
    """Replace the rows of one raw file and keep the raw manifest's hash and row count right."""
    cargo = data_dir / "raw" / "cargo"
    manifest = read(cargo / "manifest.json")
    text = json.dumps(rows, ensure_ascii=False, indent=1) + "\n"
    (cargo / relative).write_text(text, encoding="utf-8", newline="\n")
    for entry in manifest["files"]:
        if entry["path"] == relative:
            entry["sha256"] = hashlib.sha256(text.encode("utf-8")).hexdigest()
            entry["rows"] = len(rows)
    (cargo / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n"
    )


def edit_file(data_dir: Path, relative: str, change: Any) -> None:
    """Load a raw file, let ``change(rows)`` edit it in place, and write it back."""
    rows = read(data_dir / "raw" / "cargo" / relative)
    change(rows)
    replace_rows(data_dir, relative, rows)


FOOTBALL_1993 = "achievements/f_achievements/1993-94.json"


def entry_row(season: str, competition: str, result: str | None) -> dict[str, Any]:
    return {
        "Season": season,
        "Competition": competition,
        "Achievement": result,
        "_pageName": f"עונת {season}",
        "_pageID": 1487,
    }


def competitions_by_name(data_dir: Path, sport: str) -> dict[str, dict[str, Any]]:
    return {c["name"]: c for c in read(data_dir / "static" / sport / "competitions.json")}


def built_entries(data_dir: Path, sport: str) -> list[dict[str, Any]]:
    result: list[dict[str, Any]] = read(data_dir / "static" / sport / "achievements.json")
    return result


def build_problems(data_dir: Path) -> str:
    with pytest.raises(build.BuildError) as caught:
        build.build(data_dir)
    return "\n".join(caught.value.problems)


def test_achievements_are_built_per_sport_without_an_id(data_dir: Path) -> None:
    build.run(data_dir)
    fields = [
        "season_id",
        "competition_id",
        "edition",
        "result",
        "wiki_page_id",
        "wiki_page_name",
    ]
    for sport in Sport:
        entries = built_entries(data_dir, sport.value)
        assert entries
        assert all(list(entry) == fields for entry in entries)
        keys = [(e["season_id"], e["competition_id"], e["edition"] or "") for e in entries]
        assert keys == sorted(keys)
        assert all(e["edition"] is None for e in entries)
    assert len(built_entries(data_dir, "football")) == 6  # 2 + 4 + 0
    assert not (data_dir / "static" / "football" / "games" / "achievements.json").exists()


def test_an_achievements_file_is_never_decoded_as_games(data_dir: Path) -> None:
    report = build.build(data_dir)
    # 9 game files only; the 9 achievements files add no game and no "game" file.
    assert sum(1 for name in report.row_counts if "/games/" in name) == 9
    assert sum(len(games(data_dir, sport.value)) for sport in Sport) == 48


def test_an_unofficial_won_entry_is_stored_with_no_rank(data_dir: Path) -> None:
    build.build(data_dir)
    leibovitz = competitions_by_name(data_dir, "football")["גביע לייבו"]
    assert leibovitz["is_official"] is False
    assert leibovitz["shelf_rank"] is None
    stored = [
        e for e in built_entries(data_dir, "football") if e["competition_id"] == leibovitz["id"]
    ]
    assert [e["result"] for e in stored] == ["זכיה"]


def test_an_official_competition_with_title_entries_and_no_games_is_built_from_the_lookup(
    data_dir: Path,
) -> None:
    build.build(data_dir)
    intertoto = competitions_by_name(data_dir, "football")["גביע האינטרטוטו"]
    assert intertoto["is_official"] is True
    assert intertoto["shelf_rank"] == shelf.shelf_rank(Sport.FOOTBALL, "גביע האינטרטוטו")
    assert intertoto["shelf_rank"] is not None
    entry = next(
        e for e in built_entries(data_dir, "football") if e["competition_id"] == intertoto["id"]
    )
    assert entry["result"] == "שלב הבתים - מקום 5"
    # no game uses it
    used = {g["competition_id"] for g in games(data_dir, "football").values()}
    assert intertoto["id"] not in used


def test_shelf_rank_is_set_for_ranked_competitions_only(data_dir: Path) -> None:
    build.build(data_dir)
    football = competitions_by_name(data_dir, "football")
    assert football["ליגה לאומית"]["shelf_rank"] == 2
    assert football["גביע המדינה"]["shelf_rank"] < football["גביע הטוטו"]["shelf_rank"]
    assert football["ידידות"]["shelf_rank"] is None  # no lookup row: not on any shelf


def test_the_shelf_of_a_season_follows_the_rank(data_dir: Path) -> None:
    build.build(data_dir)
    competitions = {
        c["id"]: Competition.model_validate(c)
        for c in read(data_dir / "static" / "football" / "competitions.json")
    }
    names = {
        c["id"]: c["name"] for c in read(data_dir / "static" / "football" / "competitions.json")
    }
    rows = [Achievement.model_validate(e) for e in built_entries(data_dir, "football")]
    season_id = next(
        s["id"] for s in read(data_dir / "static" / "seasons.json") if s["label"] == "1993/94"
    )
    on_shelf = shelf.season_shelf([r for r in rows if r.season_id == season_id], competitions)
    # the unofficial won entry is gone; the official one with no games stays, last
    assert [names[r.competition_id] for r in on_shelf] == [
        "ליגה לאומית",
        "גביע הטוטו",
        "גביע האינטרטוטו",
    ]


def test_empty_and_unknown_results_become_null(data_dir: Path) -> None:
    build.build(data_dir)
    basketball = built_entries(data_dir, "basketball")
    assert [e["result"] for e in basketball].count(None) == 2  # `לא ידוע` and null


def test_a_season_with_no_entries_builds(data_dir: Path) -> None:
    build.build(data_dir)
    seasons = {s["id"]: s["label"] for s in read(data_dir / "static" / "seasons.json")}
    labels = {seasons[e["season_id"]] for e in built_entries(data_dir, "football")}
    assert labels == {"1976/77", "1993/94"}  # 2021/22 has an empty file


def test_an_integer_season_is_compared_as_text() -> None:
    raw_file = RawFile("Achievements", Sport.FOOTBALL, "1957", [])
    row = entry_row("1957", "ליגה לאומית", "מקום 2") | {"Season": 1957}
    problems: list[str] = []
    draft = achievements.decode(row, raw_file, problems)
    assert problems == []
    assert draft is not None
    assert draft.season_label == "1957"


def test_a_quote_stripped_football_name_resolves_to_the_quoted_one(data_dir: Path) -> None:
    def add_quoted_lookup(rows: list[dict[str, Any]]) -> None:
        rows.append(
            {
                "OriginalName": 'גביע הכה "מיוחד"',
                "CurrentName": None,
                "League": 0,
                "International": 0,
                "Trophy": 1,
                "Official": 0,
                "_pageName": "הזנת מפעלי כדורגל",
                "_pageID": 46642,
            }
        )

    edit_file(data_dir, "lookups/f_competitions.json", add_quoted_lookup)
    edit_file(
        data_dir,
        FOOTBALL_1993,
        lambda rows: rows.append(entry_row("1993/94", "גביע הכה מיוחד", "זכיה")),
    )
    build.build(data_dir)
    assert 'גביע הכה "מיוחד"' in competitions_by_name(data_dir, "football")
    assert "גביע הכה מיוחד" not in competitions_by_name(data_dir, "football")


def test_a_title_entry_with_no_lookup_row_stops_the_build(data_dir: Path) -> None:
    edit_file(
        data_dir, FOOTBALL_1993, lambda rows: rows.append(entry_row("1993/94", "ידידות", "זכיה"))
    )
    text = build_problems(data_dir)
    assert "ידידות" in text
    assert "no unique lookup row" in text


def test_a_title_entry_matching_two_lookup_rows_stops_the_build(data_dir: Path) -> None:
    def duplicate_cup(rows: list[dict[str, Any]]) -> None:
        rows.append(next(r for r in rows if r["OriginalName"] == "גביע האינטרטוטו"))

    edit_file(data_dir, "lookups/f_competitions.json", duplicate_cup)
    assert "no unique lookup row" in build_problems(data_dir)


def test_an_official_competition_that_is_not_ranked_stops_the_build(data_dir: Path) -> None:
    def add_unranked(rows: list[dict[str, Any]]) -> None:
        rows.append(
            {
                "OriginalName": "גביע חדש",
                "CurrentName": None,
                "League": 0,
                "International": 0,
                "Trophy": 1,
                "Official": 1,
                "_pageName": "הזנת מפעלי כדורגל",
                "_pageID": 46642,
            }
        )

    edit_file(data_dir, "lookups/f_competitions.json", add_unranked)
    edit_file(
        data_dir, FOOTBALL_1993, lambda rows: rows.append(entry_row("1993/94", "גביע חדש", "גמר"))
    )
    assert "not in SHELF_ORDER" in build_problems(data_dir)


def test_a_ranked_competition_that_is_not_official_stops_the_build(data_dir: Path) -> None:
    def make_unofficial(rows: list[dict[str, Any]]) -> None:
        for row in rows:
            if row["OriginalName"] == "גביע האינטרטוטו":
                row["Official"] = 0

    edit_file(data_dir, "lookups/f_competitions.json", make_unofficial)
    assert "in SHELF_ORDER, but not official" in build_problems(data_dir)


def test_a_title_like_result_stops_the_build_even_on_an_unofficial_entry(data_dir: Path) -> None:
    def make_variant(rows: list[dict[str, Any]]) -> None:
        for row in rows:
            if row["Competition"] == "גביע לייבו":
                row["Achievement"] = "זכייה"

    edit_file(data_dir, FOOTBALL_1993, make_variant)
    text = build_problems(data_dir)
    assert "זכייה" in text
    assert "looks like a title" in text


def test_the_same_competition_twice_in_a_season_stops_the_build(data_dir: Path) -> None:
    edit_file(
        data_dir,
        FOOTBALL_1993,
        lambda rows: rows.append(entry_row("1993/94", "ליגה לאומית", "מקום 3")),
    )
    assert "listed twice" in build_problems(data_dir)


def test_an_entry_for_a_season_with_no_games_is_kept_with_its_season(data_dir: Path) -> None:
    replace_rows(
        data_dir,
        "achievements/f_achievements/2021-22.json",
        [entry_row("2021/22", "גביע הטוטו", "גמר")],
    )
    build.build(data_dir)  # 2021/22 has games
    replace_rows(data_dir, "games/f_games/2021-22.json", [])
    build.run(data_dir)  # no games: the season and its entry stay (T12 Q4)
    seasons = {s["id"]: s["label"] for s in read(data_dir / "static" / "seasons.json")}
    assert "2021/22" in seasons.values()
    assert [seasons[e["season_id"]] for e in built_entries(data_dir, "football")].count(
        "2021/22"
    ) == 1


def test_an_entry_whose_season_differs_from_its_file_stops_the_build(data_dir: Path) -> None:
    edit_file(data_dir, FOOTBALL_1993, lambda rows: rows[0].update(Season="1976/77"))
    assert "is in the '1993/94' file" in build_problems(data_dir)


def test_check_catches_an_unsorted_or_unranked_achievement(data_dir: Path) -> None:
    build.build(data_dir)
    path = data_dir / "static" / "football" / "competitions.json"
    rows = read(path)
    for row in rows:
        if row["name"] == "גביע האינטרטוטו":
            row["shelf_rank"] = None
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with pytest.raises(validate.CheckError, match="no shelf_rank"):
        validate.check(data_dir)


def test_check_catches_a_duplicate_and_a_dirty_result(data_dir: Path) -> None:
    build.build(data_dir)
    path = data_dir / "static" / "football" / "achievements.json"
    rows = read(path)
    rows.append(dict(rows[-1]))
    rows[0]["result"] = "זכייה"
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with pytest.raises(validate.CheckError) as caught:
        validate.check(data_dir)
    text = str(caught.value)
    assert "appears twice" in text
    assert "looks like a title" in text


def test_check_catches_an_achievement_of_another_sports_competition(data_dir: Path) -> None:
    build.build(data_dir)
    path = data_dir / "static" / "football" / "achievements.json"
    rows = read(path)
    rows[0]["competition_id"] = read(data_dir / "static" / "basketball" / "competitions.json")[0][
        "id"
    ]
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with pytest.raises(validate.CheckError, match="not a football competition"):
        validate.check(data_dir)
