"""T12 rules for seasons, titles, competitions and venues (D100): one test per refusal rule."""

import hashlib
import json
import re
from datetime import date
from pathlib import Path
from typing import Any

import pytest

from maccabipedia.api.schemas.common import SEASON_SLUG_PATTERN
from maccabipedia.dataset import build, validate
from maccabipedia.dataset.ids import IdRegistry, competition_key, season_key
from maccabipedia.dataset.report import BuildError
from maccabipedia.dataset.tables import achievements, competitions, seasons
from maccabipedia.dataset.tables.achievements import AchievementDraft
from maccabipedia.dataset.tables.common import RawFile, page_id_of
from maccabipedia.domain import shelf
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Achievement, Competition, Game, Season
from maccabipedia.domain.season_slug import (
    date_allowed,
    date_in_label,
    is_multi_year,
    is_season_label,
    season_page_label,
    season_slug,
    season_years,
)
from maccabipedia.static_files import CheckError
from maccabipedia.text.names import match_key
from tests.dataset.helpers import (
    add_raw_file,
    competition_lookup,
    competition_row,
    entry_row,
    lookup_rows,
    read_static,
)

# --- Season labels -----------------------------------------------------------------------


@pytest.mark.parametrize(
    ("label", "years", "multi"),
    [
        ("1937", (1937, 1937), False),
        ("1976/77", (1976, 1977), False),
        ("1999/00", (1999, 2000), False),
        ("1966/68", (1966, 1968), True),
        ("1958/60", (1958, 1960), True),
    ],
)
def test_season_years_and_multi_year(label: str, years: tuple[int, int], multi: bool) -> None:
    assert season_years(label) == years
    assert is_multi_year(label) is multi


def test_a_season_label_and_a_season_page_title() -> None:
    assert [is_season_label(t) for t in ("1937", "1976/77", "1976-77", "1976/7", " 1937")] == [
        True,
        True,
        False,
        False,
        False,
    ]
    assert season_page_label("עונת 1976/77") == "1976/77"
    assert season_page_label("כדורסל:עונת 2011/12") == "2011/12"
    assert season_page_label("עונת 1937") == "1937"
    for other in ("עונת  1976/77", "עונת 76/77", "משחק 1976/77", "כדורסל:כדורסל:עונת 1976/77"):
        assert season_page_label(other) is None


@pytest.mark.parametrize("label", ["1976-77", "76/77", "1976/1977", "", "אחר"])
def test_a_label_of_another_shape_is_refused(label: str) -> None:
    with pytest.raises(ValueError, match="unknown season label shape"):
        season_years(label)


def test_seasons_sort_by_first_then_last_year_not_by_id() -> None:
    labels = ["1976/77", "1955/56", "1955", "1966/68", "1966/67", "1943"]
    registry = IdRegistry({season_key(label): n for n, label in enumerate(reversed(labels), 1)})
    built = seasons.rows(labels, registry)
    assert [s.label for s in built] == [
        "1943",
        "1955",
        "1955/56",
        "1966/67",
        "1966/68",
        "1976/77",
    ]
    assert [s.start_year for s in built] == [1943, 1955, 1955, 1966, 1966, 1976]


def test_a_season_of_an_unknown_shape_stops_the_build() -> None:
    registry = IdRegistry({season_key("1976-77"): 1})
    with pytest.raises(ValueError, match="unknown season label shape"):
        seasons.rows(["1976-77"], registry)


def test_check_wants_seasons_in_year_order_and_a_known_shape(built_copy: Path) -> None:
    path = built_copy / "static" / "seasons.json"
    rows = json.loads(path.read_text(encoding="utf-8"))
    rows.reverse()
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with pytest.raises(CheckError, match="not sorted by first, then last year"):
        validate.check(built_copy)


def test_check_refuses_a_season_label_of_an_unknown_shape(built_copy: Path) -> None:
    """The label's shape is a rule of the check (and so of the build's swap), not of the start."""
    path = built_copy / "static" / "seasons.json"
    rows = json.loads(path.read_text(encoding="utf-8"))
    rows.append({"id": 10_000_000, "label": "1976/1977", "start_year": 1976})
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with pytest.raises(CheckError, match=r"1976/1977.*has an unknown shape"):
        validate.check(built_copy)


@pytest.mark.parametrize(
    "label",
    [
        "1937",
        "1976/77",
        "1999/00",
        "1966/68",
        "1976/1977",
        "76/77",
        "1976/7",
        "1976/197",
        "",
        "אחר",
        "1976/77x",
    ],
)
def test_a_label_gives_a_url_slug_exactly_when_the_check_accepts_its_shape(label: str) -> None:
    """The check's label rule and the API's URL pattern stay in step (the store no longer
    repeats the rule at start). A label that already is a slug (`1976-77`) is left out."""
    try:
        season_years(label)
        accepted = True
    except ValueError:
        accepted = False
    assert accepted is (re.fullmatch(SEASON_SLUG_PATTERN, season_slug(label)) is not None)


# --- Game date against the season's years --------------------------------------------------

# label, date, inside the label itself, allowed (one year before its first or after its last)
DATE_EDGES = [
    ("1937", "1936-12-31", False, True),
    ("1937", "1937-01-01", True, True),
    ("1937", "1937-12-31", True, True),
    ("1937", "1938-06-01", False, True),
    ("1937", "1939-01-01", False, False),
    ("1937", "1935-12-31", False, False),
    ("1966/68", "1965-12-31", False, True),
    ("1966/68", "1964-12-31", False, False),
    ("1966/68", "1966-01-01", True, True),
    ("1966/68", "1968-12-31", True, True),
    ("1966/68", "1969-06-01", False, True),
    ("1966/68", "1970-01-01", False, False),
    ("1976/77", "1975-01-01", False, True),
    ("1976/77", "1978-12-31", False, True),
    ("1976/77", "1979-01-01", False, False),
    ("1999/00", "2001-05-05", False, True),
    ("1999/00", "2002-01-01", False, False),
]


@pytest.mark.parametrize(("label", "played_on", "inside", "allowed"), DATE_EDGES)
def test_the_date_helpers_know_both_edges(
    label: str, played_on: str, inside: bool, allowed: bool
) -> None:
    day = date.fromisoformat(played_on)
    assert date_in_label(label, day) is inside
    assert date_allowed(label, day) is allowed


@pytest.mark.parametrize(("label", "played_on", "inside", "allowed"), DATE_EDGES)
def test_check_backs_up_the_date_window_on_every_label_shape(
    label: str, played_on: str, inside: bool, allowed: bool
) -> None:
    first, _ = season_years(label)
    season = Season(id=1, label=label, start_year=first)
    game = Game(
        id=2,
        season_id=1,
        played_on=date.fromisoformat(played_on),
        kickoff=None,
        competition_id=3,
        fixture=None,
        opponent_id=4,
        home_away=None,
        venue_id=None,
        crowd=None,
        score_maccabi=None,
        score_opponent=None,
        penalties=None,
        awarded=None,
        awarded_maccabi=None,
        awarded_opponent=None,
        won_title=False,
        wiki_page_id=5,
        wiki_page_name="x",
    )
    problems: list[str] = []
    path = Path(f"{label.replace('/', '-')}.json")
    validate._check_game(game, path, Sport.FOOTBALL, {1: season}, {4}, {3}, set(), problems)
    assert (not any("is outside" in p for p in problems)) is allowed


@pytest.mark.parametrize(
    ("played_on", "fits"),
    [
        ("1975-05-01", True),  # one year before the label's first year
        ("1974-12-31", False),
        ("1978-01-01", True),  # one year after its last
        ("1979-01-01", False),
    ],
)
def test_check_allows_a_game_one_year_around_the_season(
    built_copy: Path, played_on: str, fits: bool
) -> None:
    path = next((built_copy / "static" / "football" / "games").glob("1976-77.json"))
    rows = json.loads(path.read_text(encoding="utf-8"))
    rows[0]["played_on"] = played_on
    rows.sort(key=lambda g: (g["played_on"], g["id"]))
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    manifest_path = built_copy / "static" / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest["file_sha256"]["football/games/1976-77.json"] = hashlib.sha256(
        path.read_bytes()
    ).hexdigest()
    manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
    if fits:
        validate.check(built_copy)
    else:
        with pytest.raises(CheckError, match="is outside 1976/77"):
            validate.check(built_copy)


# --- Titles: the season page, the edition, repeats ------------------------------------------


def draft(
    season: str = "1976/77", edition: str | None = None, name: str = "ליגה לאומית"
) -> AchievementDraft:
    return AchievementDraft(season, name, "זכיה", 14909, f"עונת {season}", edition)


def decode(row: dict[str, Any], file_season: str) -> tuple[AchievementDraft | None, list[str]]:
    problems: list[str] = []
    raw_file = RawFile("Achievements", Sport.FOOTBALL, file_season, [])
    return achievements.decode(row, raw_file, problems), problems


def test_an_entry_takes_the_season_of_its_page_and_keeps_its_own_year_as_the_edition() -> None:
    found, problems = decode(
        entry_row("1966/67", "גביע המדינה", page="עונת 1966/68", page_id=14909), "1966/67"
    )
    assert problems == []
    assert found is not None
    assert (found.season_label, found.edition) == ("1966/68", "1966/67")


def test_an_entry_of_its_own_page_has_no_edition_and_the_namespace_is_ignored() -> None:
    found, problems = decode(
        entry_row("2011/12", "ליגת העל", page="כדורסל:עונת 2011/12", page_id=14909), "2011/12"
    )
    assert problems == []
    assert found is not None
    assert (found.season_label, found.edition) == ("2011/12", None)


def test_a_single_year_season_given_as_a_number_is_read_as_text() -> None:
    row = entry_row("1937", "ליגה לאומית", page="עונת 1937", page_id=14909) | {"Season": 1937}
    found, problems = decode(row, "1937")
    assert problems == []
    assert found is not None
    assert (found.season_label, found.edition) == ("1937", None)


def test_a_page_that_is_not_a_season_page_is_refused_with_the_table_and_page_id() -> None:
    found, problems = decode(
        entry_row("1976/77", "ליגה לאומית", page="ליגה לאומית", page_id=14909), "1976/77"
    )
    assert found is None
    assert problems[0].startswith("Achievements 14909 ")
    assert "not a season page" in problems[0]


def test_an_edition_on_a_page_of_one_season_is_refused() -> None:
    problems: list[str] = []
    achievements.check(
        Sport.FOOTBALL,
        [draft("1976/77", "1975/76")],
        competition_lookup("ליגה לאומית"),
        {},
        problems,
    )
    assert len(problems) == 1
    assert problems[0].startswith("football 1976/77 (1975/76) 'ליגה לאומית': ")
    assert "spans one season" in problems[0]


def test_the_same_competition_twice_is_refused_in_a_one_season_page() -> None:
    problems: list[str] = []
    achievements.check(
        Sport.FOOTBALL,
        [draft(), draft()],
        competition_lookup("ליגה לאומית"),
        {},
        problems,
    )
    assert [p for p in problems if "listed twice" in p]


def test_the_same_competition_twice_without_an_edition_is_allowed_on_a_multi_year_page() -> None:
    problems: list[str] = []
    achievements.check(
        Sport.BASKETBALL,
        [draft("1958/60", None, "גביע המדינה"), draft("1958/60", None, "גביע המדינה")],
        competition_lookup("גביע המדינה"),
        {},
        problems,
    )
    assert problems == []


def test_two_editions_are_allowed_but_the_same_edition_twice_is_not() -> None:
    lookup = competition_lookup("גביע המדינה")
    problems: list[str] = []
    achievements.check(
        Sport.FOOTBALL,
        [draft("1966/68", "1966/67", "גביע המדינה"), draft("1966/68", "1967/68", "גביע המדינה")],
        lookup,
        {},
        problems,
    )
    assert problems == []
    achievements.check(
        Sport.FOOTBALL,
        [draft("1966/68", "1966/67", "גביע המדינה"), draft("1966/68", "1966/67", "גביע המדינה")],
        lookup,
        {},
        problems,
    )
    assert any("listed twice" in p for p in problems)


def test_achievement_rows_carry_the_edition_and_sort_by_it() -> None:
    names = ["גביע המדינה"]
    keys = [season_key("1966/68")] + [competition_key(Sport.FOOTBALL, match_key(n)) for n in names]
    registry = IdRegistry()
    registry.assign(keys)
    built = achievements.rows(
        Sport.FOOTBALL,
        [draft("1966/68", "1967/68", names[0]), draft("1966/68", "1966/67", names[0])],
        registry,
    )
    assert [row.edition for row in built] == ["1966/67", "1967/68"]


def test_the_shelf_keeps_two_editions_of_a_cup_together_in_edition_order() -> None:
    cup = Competition(
        id=2,
        name="גביע המדינה",
        current_name=None,
        is_league=False,
        is_cup=True,
        is_international=False,
        is_official=True,
        is_second_tier=False,
        shelf_rank=5,
        group_id=2,
    )
    league = cup.model_copy(update={"id": 1, "name": "ליגה", "shelf_rank": 1, "is_league": True})

    def row(competition_id: int, edition: str | None) -> Achievement:
        return Achievement(
            season_id=1,
            competition_id=competition_id,
            edition=edition,
            result="זכיה",
            wiki_page_id=1,
            wiki_page_name="עונת 1966/68",
        )

    rows = [row(2, "1967/68"), row(1, None), row(2, "1966/67")]
    ordered = shelf.season_shelf(rows, {1: league, 2: cup})
    assert [(r.competition_id, r.edition) for r in ordered] == [
        (1, None),
        (2, "1966/67"),
        (2, "1967/68"),
    ]


def test_check_allows_repeats_only_with_an_edition_or_on_a_multi_year_season(
    built_copy: Path,
) -> None:
    path = built_copy / "static" / "football" / "achievements.json"
    rows = json.loads(path.read_text(encoding="utf-8"))
    rows.append(dict(rows[-1], edition="1975/76"))
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with pytest.raises(CheckError, match=r"an edition, but season .* is one season"):
        validate.check(built_copy)


def test_a_season_with_titles_and_no_games_is_built_and_checked(data_dir: Path) -> None:
    add_raw_file(
        data_dir,
        "achievements/f_achievements/1937-38.json",
        "Achievements",
        "football",
        [entry_row("1937/38", "ליגה לאומית", page="עונת 1937/38", page_id=14909)],
        season="1937/38",
    )
    build.run(data_dir)
    labels = [s["label"] for s in read_static(data_dir, "seasons.json")]
    assert labels[0] == "1937/38"  # first in year order, though it got the last ID
    assert labels == sorted(labels, key=season_years)
    ids = {s["label"]: s["id"] for s in read_static(data_dir, "seasons.json")}
    assert ids["1937/38"] in {
        e["season_id"] for e in read_static(data_dir, "football/achievements.json")
    }


def test_a_dry_run_keeps_a_titles_only_season_and_lists_a_refused_entry_once(
    data_dir: Path,
) -> None:
    add_raw_file(
        data_dir,
        "achievements/f_achievements/1937-38.json",
        "Achievements",
        "football",
        [entry_row("1937/38", "ליגה לאומית", page="עונת 1937/38", page_id=14909)],
        season="1937/38",
    )
    # an entry whose competition has no lookup row at all
    add_raw_file(
        data_dir,
        "achievements/f_achievements/1943.json",
        "Achievements",
        "football",
        [entry_row("1943", "מפעל שלא קיים", page="עונת 1943", page_id=14909)],
        season="1943",
    )
    with pytest.raises(BuildError):
        build.run(data_dir, dry_run=True)
    refusals = [
        line.split("\t")
        for line in (data_dir / "refusals.txt").read_text(encoding="utf-8").splitlines()[1:]
        if line.startswith("refusal")
    ]
    assert len(refusals) == 1
    assert "no unique lookup row" in refusals[0][5]
    assert "1937/38" in [s["label"] for s in read_static(data_dir, "seasons.json")]
    assert "1943" not in [s["label"] for s in read_static(data_dir, "seasons.json")]


# --- Q1: volleyball titles with no lookup row are listed and left out ------------------------


def test_a_volleyball_title_with_no_lookup_row_stops_the_build_and_a_dry_run_leaves_it_out(
    data_dir: Path,
) -> None:
    rows = json.loads(
        (data_dir / "raw/cargo/achievements/v_achievements/1976-77.json").read_text(
            encoding="utf-8"
        )
    )
    before = len(rows)
    rows.append(
        entry_row("1976/77", "מפעל שלא קיים", "זכיה", page="כדורעף:עונת 1976/77", page_id=14909)
    )
    add_raw_file(
        data_dir,
        "achievements/v_achievements/1976-77.json",
        "Volleyball_Achievements",
        "volleyball",
        rows,
        season="1976/77",
    )
    with pytest.raises(BuildError, match="no unique lookup row"):
        build.build(data_dir)
    with pytest.raises(BuildError):
        build.run(data_dir, dry_run=True)
    listed = (data_dir / "refusals.txt").read_text(encoding="utf-8")
    assert "volleyball 1976/77 'מפעל שלא קיים'" in listed
    built = read_static(data_dir, "volleyball/achievements.json")
    names = {c["id"]: c["name"] for c in read_static(data_dir, "volleyball/competitions.json")}
    assert "מפעל שלא קיים" not in {names.get(e["competition_id"]) for e in built}
    assert sum(1 for e in built if e["wiki_page_id"] == 14909) == 0
    assert len(built) >= before - 1


def test_achievement_check_returns_the_entries_it_keeps_and_adds_no_draft_for_the_rest() -> None:
    lookup = lookup_rows(
        competition_row("ליגה לאומית", League=1),
        competition_row("גביע המדינה"),
        competition_row("גביע הטוטו", Official=None),
    )
    refused = competitions.check_flags(lookup, [])
    good = draft("1976/77", None, "ליגה לאומית")
    twice = draft("1976/77", None, "ליגה לאומית")
    bad_edition = draft("1976/77", "1975/76", "גביע המדינה")
    unknown = draft("1976/77", None, "מפעל שלא קיים")
    bad_flag = draft("1976/77", None, "גביע הטוטו")
    drafts: dict[str, competitions.CompetitionDraft] = {}
    problems: list[str] = []
    kept = achievements.check(
        Sport.FOOTBALL,
        [good, twice, bad_edition, unknown, bad_flag],
        lookup,
        drafts,
        problems,
        refused,
    )
    assert kept == [good]
    assert set(drafts) == {match_key("ליגה לאומית")}  # nothing of a refused entry's competition
    assert len(problems) == 3  # the bad flag's entry has no line of its own
    assert any("listed twice" in p for p in problems)
    assert any("spans one season" in p for p in problems)
    assert any("no unique lookup row" in p for p in problems)


@pytest.mark.parametrize(
    ("row", "expected"),
    [
        ({"_pageID": 7}, 7),
        ({"_pageID": "7"}, 7),
        ({"_pageID": " 12 "}, 12),
        ({"_pageID": True}, None),
        ({"_pageID": "x7"}, None),
        ({"_pageID": 7.5}, None),
        ({"_pageID": None}, None),
        ({}, None),
    ],
)
def test_one_reader_for_a_rows_page_id(row: dict[str, Any], expected: int | None) -> None:
    assert page_id_of(row) == expected
