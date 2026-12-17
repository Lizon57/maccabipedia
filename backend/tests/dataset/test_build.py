import hashlib
import json
import shutil
from pathlib import Path
from typing import Any

import pytest

from maccabipedia.dataset import build, validate
from maccabipedia.dataset.enums import Sport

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
        if entry["season"] is not None:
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
        if path.name != "manifest.json"
        for row in read(path)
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
