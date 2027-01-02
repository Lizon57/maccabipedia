import hashlib
import json
import re
from pathlib import Path
from typing import Any

import pytest

from maccabipedia.cargo import config, sources
from maccabipedia.dataset import build, validate
from maccabipedia.dataset.report import BuildError
from maccabipedia.dataset.tables import achievements
from maccabipedia.dataset.tables.common import RawFile
from maccabipedia.domain import shelf
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Achievement, Competition
from maccabipedia.static_files import FORMAT_VERSION, CheckError
from tests.conftest import Built
from tests.dataset.helpers import (
    add_raw_file,
    edit_file,
    edit_raw,
    entry_row,
    games,
    read,
    replace_rows,
)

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


def test_builds_per_sport_folders_with_identical_fields(built: Built) -> None:
    static = built.path / "static"
    for sport in Sport:
        assert (static / sport.value / "teams.json").exists()
        assert (static / sport.value / "competitions.json").exists()
        for game in games(built.path, sport.value).values():
            assert list(game) == GAME_FIELDS
            assert "sport" not in game
        team = read(static / sport.value / "teams.json")[0]
        assert list(team) == ["id", "name", "country", "wiki_group", "group_id", "group_name"]
    assert (static / "seasons.json").exists()
    assert (static / "venues.json").exists()
    assert sum(1 for name in built.report.row_counts if "/games/" in name) == 9
    assert read(static / "manifest.json")["row_counts"] == built.report.row_counts


def test_check_passes_on_the_built_files(built: Built) -> None:
    counts = validate.check(built.path)
    assert sum(n for name, n in counts.items() if "/games/" in name) == 48


def test_raw_counts_are_kept(built: Built) -> None:
    raw = read(built.path / "raw" / "cargo" / "manifest.json")
    for entry in raw["files"]:
        if entry["season"] is not None and "games" in entry["path"]:
            built_rows = read(
                built.path
                / "static"
                / entry["sport"]
                / "games"
                / (entry["season"].replace("/", "-") + ".json")
            )
            assert len(built_rows) == entry["rows"]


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


def test_lookup_names_win_over_the_games_value(built: Built) -> None:
    # The football games say `ביתר ירושלים` (quotes stripped); the lookup row says `בית"ר ...`.
    football = team_names(built.path, "football")
    assert 'בית"ר ירושלים' in football
    assert "ביתר ירושלים" not in football
    assert football['בית"ר ירושלים']["country"] == "ישראל"
    assert football['בית"ר ירושלים']["wiki_group"] == 'בית"ר ירושלים'
    # Same for a looked-up football venue: `אצטדיון ימקא` in the games, quoted in the lookup.
    venues = {v["name"] for v in read(built.path / "static" / "venues.json")}
    assert 'אצטדיון ימק"א' in venues
    assert "אצטדיון ימקא" not in venues
    competitions = read(built.path / "static" / "football" / "competitions.json")
    assert all(isinstance(c["is_cup"], bool) for c in competitions)


def test_no_lookup_row_falls_back_to_the_games_value(built: Built) -> None:
    unknown = team_names(built.path, "football")["קבוצה לא ידועה"]
    assert (unknown["country"], unknown["wiki_group"]) == (None, None)
    # A basketball opponent and a basketball venue with no lookup row.
    basketball = team_names(built.path, "basketball")
    assert basketball["אליצור קרית אתא"]["country"] is None
    assert basketball["אליצור קרית אתא"]["wiki_group"] is None
    venues = {v["name"] for v in read(built.path / "static" / "venues.json")}
    assert "אולם רמז" in venues
    # A looked-up basketball opponent keeps its quoted name and country.
    assert 'צסק"א מוסקבה' in basketball
    assert basketball['צסק"א מוסקבה']["country"] is not None


def test_awarded_scores(built: Built) -> None:
    football = games(built.path, "football")
    basketball = games(built.path, "basketball")
    volleyball = games(built.path, "volleyball")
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


def test_other_facts(built: Built) -> None:
    football = games(built.path, "football")
    assert football[9000001]["kickoff"] is None
    assert football[9000001]["crowd"] is None
    assert football[9000001]["fixture"] is None
    assert football[9000001]["venue_id"] is None
    assert football[8958]["penalties"] == 2
    assert football[8958]["fixture"] == "חצי גמר"
    assert games(built.path, "basketball")[9000011]["score_maccabi"] is None


def test_null_result_opt_is_skipped_and_counted(built: Built) -> None:
    assert built.report.result_checks_skipped == 1  # the 0:0 basketball game


def test_result_opt_mismatch_fails(data_dir: Path) -> None:
    edit_raw(data_dir, "Football_Games", 8958, ResultOpt=1)
    with pytest.raises(BuildError, match=r"8958.*ResultOpt"):
        build.build(data_dir)


@pytest.mark.parametrize("path", [path for path, _ in sources.required_files()])
def test_a_file_of_a_source_missing_from_the_raw_manifest_stops_the_build(
    data_dir: Path, path: str
) -> None:
    manifest_path = data_dir / "raw" / "cargo" / "manifest.json"
    manifest = read(manifest_path)
    manifest["files"] = [f for f in manifest["files"] if f["path"] != path]
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False), encoding="utf-8")
    with pytest.raises(BuildError, match=re.escape(f"the raw manifest has no file {path}")):
        build.build(data_dir)


def test_a_table_no_source_describes_stops_the_build(data_dir: Path) -> None:
    add_raw_file(data_dir, "lookups/other.json", "other_table", None, [])
    assert "lookups/other.json: table 'other_table' is described by no source" in build_problems(
        data_dir
    )


def test_a_shared_source_file_listed_with_a_sport_stops_the_build(data_dir: Path) -> None:
    add_raw_file(data_dir, "lookups/albums.json", "albums", "football", [])
    assert "lookups/albums.json: a shared source's file has a sport" in build_problems(data_dir)


def made_up_source() -> sources.Source:
    """A shared source, as a new wiki source would be added to ``SOURCES``."""

    def files(sport: config.SportConfig | None, seasons: Any) -> list[sources.FileSpec]:
        return [sources.FileSpec("lookups/made_up.json")]

    def fetch(client: Any, job: sources.Job) -> list[dict[str, Any]]:
        return []

    return sources.Source("made_up", files, fetch, shared=True)


def test_a_source_the_manifest_lacks_stops_the_build(
    data_dir: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(sources, "SOURCES", (*sources.SOURCES, made_up_source()))
    with pytest.raises(BuildError, match=r"no file lookups/made_up\.json"):
        build.build(data_dir)


def test_a_source_with_no_block_in_build_stops_the_build(
    data_dir: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(sources, "SOURCES", (*sources.SOURCES, made_up_source()))
    add_raw_file(data_dir, "lookups/made_up.json", "made_up", None, [])  # listed, but not read
    with pytest.raises(BuildError, match="no block for the source of table 'made_up'"):
        build.build(data_dir)


def test_unknown_value_fails_with_the_page_id(data_dir: Path) -> None:
    edit_raw(data_dir, "Volleyball_Games", 9000021, HomeAway="מקום אחר")
    with pytest.raises(BuildError, match=r"9000021.*HomeAway"):
        build.build(data_dir)


def test_contradicting_awarded_score_fails(data_dir: Path) -> None:
    edit_raw(data_dir, "Basketball_Games", 9000012, TotalPointsMaccabi=0, TotalPointsOpponent=20)
    with pytest.raises(BuildError, match="contradicts"):
        build.build(data_dir)


def test_raw_file_changed_after_export_fails(data_dir: Path) -> None:
    path = data_dir / "raw" / "cargo" / "lookups" / "f_opponents.json"
    path.write_text(path.read_text(encoding="utf-8") + " ", encoding="utf-8")
    with pytest.raises(BuildError, match="sha256"):
        build.build(data_dir)


def test_season_in_the_wrong_file_fails(data_dir: Path) -> None:
    edit_raw(data_dir, "Football_Games", 8958, Season="2021/22")
    with pytest.raises(BuildError, match="8958"):
        build.build(data_dir)


def test_check_catches_a_football_game_pointing_to_a_basketball_team(built_copy: Path) -> None:
    basketball_team = read(built_copy / "static" / "basketball" / "teams.json")[0]["id"]
    path = next((built_copy / "static" / "football" / "games").glob("1976-77.json"))
    rows = read(path)
    rows[0]["opponent_id"] = basketball_team
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with pytest.raises(CheckError, match="not a football team"):
        validate.check(built_copy)


def test_check_catches_a_field_outside_the_model(built_copy: Path) -> None:
    path = built_copy / "static" / "volleyball" / "games" / "1976-77.json"
    rows = read(path)
    rows[0]["weekday"] = 1
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with pytest.raises(CheckError, match="invalid"):
        validate.check(built_copy)


def test_check_catches_a_changed_row_count(built_copy: Path) -> None:
    path = built_copy / "static" / "football" / "games" / "1976-77.json"
    path.write_text(json.dumps(read(path)[:-1], ensure_ascii=False, indent=2) + "\n", "utf-8")
    with pytest.raises(CheckError, match="row counts"):
        validate.check(built_copy)


def test_check_catches_a_bad_awarded_override(built_copy: Path) -> None:
    path = built_copy / "static" / "basketball" / "games" / "1976-77.json"
    rows = read(path)
    for row in rows:
        if row["wiki_page_id"] == 64608:
            row["awarded_maccabi"], row["awarded_opponent"] = 1, 2
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with pytest.raises(CheckError, match="contradicts"):
        validate.check(built_copy)


def test_check_catches_a_season_file_mismatch_and_bad_fixture(built_copy: Path) -> None:
    path = built_copy / "static" / "football" / "games" / "1976-77.json"
    rows = read(path)
    rows[0]["fixture"] = " מחזור  1"
    rows[1]["played_on"] = "1990-01-01"
    rows[2]["fixture"] = "גמר משחק 2"
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with pytest.raises(CheckError) as caught:
        validate.check(built_copy)
    text = str(caught.value)
    assert "fixture has stray spaces" in text
    assert "fixture has no ' - '" in text
    assert "outside" in text


def test_check_lists_a_field_missing_from_a_file(built_copy: Path) -> None:
    """A defaulted field used to parse without its column (T43): now it is a problem."""
    path = built_copy / "static" / "football" / "games" / "1976-77.json"
    rows = read(path)
    for row in rows:
        del row["won_title"]
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with pytest.raises(CheckError) as caught:
        validate.check(built_copy)
    assert any(
        p.startswith("football/games/1976-77.json: ") and "invalid value" in p and "won_title" in p
        for p in caught.value.problems
    )


def test_check_lists_a_cut_off_file_and_still_checks_the_others(built_copy: Path) -> None:
    static = built_copy / "static"
    cut = static / "football" / "games" / "1976-77.json"
    cut.write_bytes(cut.read_bytes()[:-20])
    football_team = read(static / "football" / "teams.json")[0]["id"]
    other = static / "basketball" / "games" / "1976-77.json"
    rows = read(other)
    rows[0]["opponent_id"] = football_team
    other.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with pytest.raises(CheckError) as caught:
        validate.check(built_copy)
    problems = caught.value.problems
    [cut_problem] = [
        p for p in problems if p.startswith("football/games/1976-77.json: ") and "invalid" in p
    ]
    assert len(cut_problem) < 400  # not the whole file (pydantic's `input`)
    assert any("not a basketball team" in p for p in problems)


def test_check_catches_rows_not_sorted_by_id(built_copy: Path) -> None:
    path = built_copy / "static" / "football" / "teams.json"
    rows = read(path)
    rows.reverse()
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with pytest.raises(CheckError, match=r"teams\.json: rows are not sorted by id"):
        validate.check(built_copy)


def test_check_catches_achievements_not_sorted_by_their_key(built_copy: Path) -> None:
    path = built_copy / "static" / "football" / "achievements.json"
    rows = read(path)
    rows.reverse()
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with pytest.raises(CheckError, match="not sorted by season, competition and edition"):
        validate.check(built_copy)


def test_manifest_lists_every_static_file_with_its_sha256(built: Built) -> None:
    static = built.path / "static"
    manifest = read(static / "manifest.json")
    assert manifest["format_version"] == FORMAT_VERSION
    listed = manifest["file_sha256"]
    on_disk = {
        p.relative_to(static).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
        for p in static.rglob("*.json")
        if p.name != "manifest.json"
    }
    assert listed == on_disk
    assert list(listed) == sorted(listed)


def test_check_catches_a_changed_byte_that_still_parses(built_copy: Path) -> None:
    path = built_copy / "static" / "venues.json"
    path.write_bytes(path.read_bytes() + b"\n")  # still valid JSON, one byte more
    with pytest.raises(CheckError, match=r"venues\.json: sha256 differs"):
        validate.check(built_copy)


def test_check_catches_a_missing_and_an_extra_file(built_copy: Path) -> None:
    static = built_copy / "static"
    (static / "football" / "games" / "1976-77.json").unlink()
    (static / "football" / "games" / "extra.json").write_text("[]\n", encoding="utf-8")
    with pytest.raises(CheckError) as caught:
        validate.check(built_copy)
    text = str(caught.value)
    assert "football/games/1976-77.json: file is missing" in text
    assert "football/games/extra.json: file is not in manifest.json" in text


def test_check_without_a_build_says_so(tmp_path: Path) -> None:
    with pytest.raises(CheckError, match="missing"):
        validate.check(tmp_path)


def test_an_undecodable_game_value_is_collected_with_the_page_id(data_dir: Path) -> None:
    edit_raw(data_dir, "Football_Games", 8958, Opponent="x&amp;amp;amp;amp;quot;y")
    edit_raw(data_dir, "Volleyball_Games", 9000021, Stadium="x&amp;amp;amp;amp;quot;y")
    with pytest.raises(BuildError) as caught:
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
    with pytest.raises(BuildError, match=rf"Opponents {page_id}"):
        build.build(data_dir)


def test_a_date_with_a_coarser_precision_fails(data_dir: Path) -> None:
    edit_raw(data_dir, "Football_Games", 8958, Date__precision=2)
    with pytest.raises(BuildError, match=r"8958.*precision"):
        build.build(data_dir)


# --- Season titles (D83) ---------------------------------------------------------------


FOOTBALL_1993 = "achievements/f_achievements/1993-94.json"


def competitions_by_name(data_dir: Path, sport: str) -> dict[str, dict[str, Any]]:
    return {c["name"]: c for c in read(data_dir / "static" / sport / "competitions.json")}


def built_entries(data_dir: Path, sport: str) -> list[dict[str, Any]]:
    result: list[dict[str, Any]] = read(data_dir / "static" / sport / "achievements.json")
    return result


def build_problems(data_dir: Path) -> str:
    with pytest.raises(BuildError) as caught:
        build.build(data_dir)
    return "\n".join(caught.value.problems)


def test_achievements_are_built_per_sport_without_an_id(built: Built) -> None:
    fields = [
        "season_id",
        "competition_id",
        "edition",
        "result",
        "wiki_page_id",
        "wiki_page_name",
    ]
    for sport in Sport:
        entries = built_entries(built.path, sport.value)
        assert entries
        assert all(list(entry) == fields for entry in entries)
        keys = [(e["season_id"], e["competition_id"], e["edition"] or "") for e in entries]
        assert keys == sorted(keys)
        assert all(e["edition"] is None for e in entries)
    assert len(built_entries(built.path, "football")) == 6  # 2 + 4 + 0
    assert not (built.path / "static" / "football" / "games" / "achievements.json").exists()


def test_an_achievements_file_is_never_decoded_as_games(built: Built) -> None:
    # 9 game files only; the 9 achievements files add no game and no "game" file.
    assert sum(1 for name in built.report.row_counts if "/games/" in name) == 9
    assert sum(len(games(built.path, sport.value)) for sport in Sport) == 48


def test_an_unofficial_won_entry_is_stored_with_no_rank(built: Built) -> None:
    leibovitz = competitions_by_name(built.path, "football")["גביע לייבו"]
    assert leibovitz["is_official"] is False
    assert leibovitz["shelf_rank"] is None
    stored = [
        e for e in built_entries(built.path, "football") if e["competition_id"] == leibovitz["id"]
    ]
    assert [e["result"] for e in stored] == ["זכיה"]


def test_an_official_competition_with_title_entries_and_no_games_is_built_from_the_lookup(
    built: Built,
) -> None:
    intertoto = competitions_by_name(built.path, "football")["גביע האינטרטוטו"]
    assert intertoto["is_official"] is True
    assert intertoto["shelf_rank"] == shelf.shelf_rank(Sport.FOOTBALL, "גביע האינטרטוטו")
    assert intertoto["shelf_rank"] is not None
    entry = next(
        e for e in built_entries(built.path, "football") if e["competition_id"] == intertoto["id"]
    )
    assert entry["result"] == "שלב הבתים - מקום 5"
    # no game uses it
    used = {g["competition_id"] for g in games(built.path, "football").values()}
    assert intertoto["id"] not in used


def test_shelf_rank_is_set_for_ranked_competitions_only(built: Built) -> None:
    football = competitions_by_name(built.path, "football")
    assert football["ליגה לאומית"]["shelf_rank"] == 2
    assert football["גביע המדינה"]["shelf_rank"] < football["גביע הטוטו"]["shelf_rank"]
    assert football["ידידות"]["shelf_rank"] is None  # no lookup row: not on any shelf


def test_the_shelf_of_a_season_follows_the_rank(built: Built) -> None:
    competitions = {
        c["id"]: Competition.model_validate(c)
        for c in read(built.path / "static" / "football" / "competitions.json")
    }
    names = {
        c["id"]: c["name"] for c in read(built.path / "static" / "football" / "competitions.json")
    }
    rows = [Achievement.model_validate(e) for e in built_entries(built.path, "football")]
    season_id = next(
        s["id"] for s in read(built.path / "static" / "seasons.json") if s["label"] == "1993/94"
    )
    on_shelf = shelf.season_shelf([r for r in rows if r.season_id == season_id], competitions)
    # the unofficial won entry is gone; the official one with no games stays, last
    assert [names[r.competition_id] for r in on_shelf] == [
        "ליגה לאומית",
        "גביע הטוטו",
        "גביע האינטרטוטו",
    ]


def test_empty_and_unknown_results_become_null(built: Built) -> None:
    basketball = built_entries(built.path, "basketball")
    assert [e["result"] for e in basketball].count(None) == 2  # `לא ידוע` and null


def test_a_season_with_no_entries_builds(built: Built) -> None:
    seasons = {s["id"]: s["label"] for s in read(built.path / "static" / "seasons.json")}
    labels = {seasons[e["season_id"]] for e in built_entries(built.path, "football")}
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
        data_dir,
        FOOTBALL_1993,
        lambda rows: rows.append(entry_row("1993/94", "מפעל שלא קיים", "זכיה")),
    )
    text = build_problems(data_dir)
    assert "מפעל שלא קיים" in text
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
    build.run(data_dir, accept_fall=True)  # no games: the season and its entry stay (T12 Q4)
    seasons = {s["id"]: s["label"] for s in read(data_dir / "static" / "seasons.json")}
    assert "2021/22" in seasons.values()
    assert [seasons[e["season_id"]] for e in built_entries(data_dir, "football")].count(
        "2021/22"
    ) == 1


def test_an_entry_whose_season_differs_from_its_file_stops_the_build(data_dir: Path) -> None:
    edit_file(data_dir, FOOTBALL_1993, lambda rows: rows[0].update(Season="1976/77"))
    assert "is in the '1993/94' file" in build_problems(data_dir)


def test_check_catches_an_unsorted_or_unranked_achievement(built_copy: Path) -> None:
    path = built_copy / "static" / "football" / "competitions.json"
    rows = read(path)
    for row in rows:
        if row["name"] == "גביע האינטרטוטו":
            row["shelf_rank"] = None
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with pytest.raises(CheckError, match="no shelf_rank"):
        validate.check(built_copy)


def test_check_catches_a_duplicate_and_a_dirty_result(built_copy: Path) -> None:
    path = built_copy / "static" / "football" / "achievements.json"
    rows = read(path)
    rows.append(dict(rows[-1]))
    rows[0]["result"] = "זכייה"
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with pytest.raises(CheckError) as caught:
        validate.check(built_copy)
    text = str(caught.value)
    assert "appears twice" in text
    assert "looks like a title" in text


def test_check_catches_an_achievement_of_another_sports_competition(built_copy: Path) -> None:
    path = built_copy / "static" / "football" / "achievements.json"
    rows = read(path)
    rows[0]["competition_id"] = read(built_copy / "static" / "basketball" / "competitions.json")[0][
        "id"
    ]
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with pytest.raises(CheckError, match="not a football competition"):
        validate.check(built_copy)


def test_a_sport_with_a_lookup_table_missing_from_the_manifest_stops_the_build(
    data_dir: Path,
) -> None:
    manifest_path = data_dir / "raw" / "cargo" / "manifest.json"
    manifest = read(manifest_path)
    manifest["files"] = [f for f in manifest["files"] if f["path"] != "lookups/b_competitions.json"]
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False), encoding="utf-8")
    text = build_problems(data_dir)
    assert (
        "basketball: lookup tables missing from the manifest: ['Basketball_Competitions']" in text
    )


def test_a_game_page_twice_in_the_raw_rows_stops_the_build(data_dir: Path) -> None:
    games_file = "games/f_games/1976-77.json"
    edit_file(data_dir, games_file, lambda rows: rows.append(dict(rows[0])))
    first = read(data_dir / "raw" / "cargo" / games_file)[0]["_pageID"]
    assert f"{first}: _pageID appears twice" in build_problems(data_dir)


def test_a_games_file_without_its_players_file_stops_the_build(data_dir: Path) -> None:
    manifest_path = data_dir / "raw" / "cargo" / "manifest.json"
    manifest = read(manifest_path)
    path = "players/f_players/1976-77.json"
    manifest["files"] = [f for f in manifest["files"] if f["path"] != path]
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False), encoding="utf-8")
    with pytest.raises(BuildError, match=re.escape(f"its players file {path} is not listed")):
        build.build(data_dir)


@pytest.mark.parametrize("where", ["top", "entry"])
def test_an_unknown_field_of_the_raw_manifest_stops_the_build(data_dir: Path, where: str) -> None:
    manifest_path = data_dir / "raw" / "cargo" / "manifest.json"
    manifest = read(manifest_path)
    (manifest if where == "top" else manifest["files"][0])["query"] = "x"
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False), encoding="utf-8")
    with pytest.raises(CheckError, match=r"unknown fields: \['query'\]"):
        build.build(data_dir)
