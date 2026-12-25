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
from maccabipedia.dataset.tables import achievements, competitions, seasons, venues
from maccabipedia.dataset.tables.achievements import AchievementDraft
from maccabipedia.dataset.tables.common import Lookup, RawFile, page_id_of
from maccabipedia.domain import shelf
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Achievement, Competition, Game, Season
from maccabipedia.domain.season_slug import (
    date_allowed,
    date_in_label,
    is_multi_year,
    season_slug,
    season_years,
)
from maccabipedia.text.names import match_key
from tests.dataset.helpers import add_raw_file, entry_row, read_static


def competition_lookup(*names: str, official: int = 1) -> Lookup:
    return Lookup(
        [
            {
                "OriginalName": name,
                "CurrentName": None,
                "League": 1,
                "International": 0,
                "Trophy": 0,
                "Official": official,
                "_pageID": 1,
            }
            for name in names
        ]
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
    with pytest.raises(validate.CheckError, match="not sorted by first, then last year"):
        validate.check(built_copy)


def test_check_refuses_a_season_label_of_an_unknown_shape(built_copy: Path) -> None:
    """The label's shape is a rule of the check (and so of the build's swap), not of the start."""
    path = built_copy / "static" / "seasons.json"
    rows = json.loads(path.read_text(encoding="utf-8"))
    rows.append({"id": 10_000_000, "label": "1976/1977", "start_year": 1976})
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with pytest.raises(validate.CheckError, match=r"1976/1977.*has an unknown shape"):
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
        with pytest.raises(validate.CheckError, match="is outside 1976/77"):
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
        shelf_rank=5,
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
    with pytest.raises(validate.CheckError, match=r"an edition, but season .* is one season"):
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
    with pytest.raises(build.BuildError):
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
    rows.append(entry_row("1976/77", "ליגה ב", "זכיה", page="כדורעף:עונת 1976/77", page_id=14909))
    add_raw_file(
        data_dir,
        "achievements/v_achievements/1976-77.json",
        "Volleyball_Achievements",
        "volleyball",
        rows,
        season="1976/77",
    )
    with pytest.raises(build.BuildError, match="no unique lookup row"):
        build.build(data_dir)
    with pytest.raises(build.BuildError):
        build.run(data_dir, dry_run=True)
    listed = (data_dir / "refusals.txt").read_text(encoding="utf-8")
    assert "volleyball 1976/77 'ליגה ב'" in listed
    built = read_static(data_dir, "volleyball/achievements.json")
    names = {c["id"]: c["name"] for c in read_static(data_dir, "volleyball/competitions.json")}
    assert "ליגה ב" not in {names.get(e["competition_id"]) for e in built}
    assert sum(1 for e in built if e["wiki_page_id"] == 14909) == 0
    assert len(built) >= before - 1


# --- Game competitions with no lookup row ----------------------------------------------------


@pytest.mark.parametrize(
    ("sport", "name"),
    [
        (Sport.FOOTBALL, "ידידות"),
        (Sport.FOOTBALL, "משחקי הבכורה"),
    ],
)
def test_a_listed_competition_with_no_lookup_row_is_unofficial(sport: Sport, name: str) -> None:
    drafts: dict[str, competitions.CompetitionDraft] = {}
    problems: list[str] = []
    competitions.collect(sport, drafts, competition_lookup(), name, 8000, problems)
    assert problems == []
    draft = drafts[match_key(name)]
    assert draft.flags == (False, False, False, False)
    assert draft.looked_up is False


@pytest.mark.parametrize(
    ("sport", "name"),
    [
        (Sport.BASKETBALL, "ידידות"),  # the list is per sport
        (Sport.FOOTBALL, "ליגה ארצית"),
        (Sport.VOLLEYBALL, "ליגה ארצית"),  # the owner's Q1: official, so no row is a refusal
        (Sport.FOOTBALL, "מפעל שלא קיים"),
    ],
)
def test_any_other_competition_with_no_lookup_row_refuses_the_game(sport: Sport, name: str) -> None:
    drafts: dict[str, competitions.CompetitionDraft] = {}
    problems: list[str] = []
    competitions.collect(sport, drafts, competition_lookup(), name, 8000, problems)
    assert drafts == {}
    assert len(problems) == 1
    assert problems[0].startswith("8000: ")  # the game's page ID leads, as the dry run reads it
    assert "no row" in problems[0]


def test_an_ambiguous_competition_row_refuses_the_game_even_when_listed() -> None:
    drafts: dict[str, competitions.CompetitionDraft] = {}
    problems: list[str] = []
    lookup = competition_lookup("ידידות", "ידידות")  # `ידידות` is in NO_LOOKUP_UNOFFICIAL
    competitions.collect(Sport.FOOTBALL, drafts, lookup, "ידידות", 8001, problems)
    assert drafts == {}
    assert problems[0].startswith("8001: ")
    assert "2 rows" in problems[0]


def test_a_game_with_an_unknown_competition_is_left_out_by_a_dry_run(data_dir: Path) -> None:
    path = data_dir / "raw/cargo/games/f_games/1976-77.json"
    rows = json.loads(path.read_text(encoding="utf-8"))
    page_id = rows[0]["_pageID"]
    rows[0]["Competition"] = "מפעל שלא קיים"
    add_raw_file(
        data_dir, "games/f_games/1976-77.json", "Football_Games", "football", rows, season="1976/77"
    )
    with pytest.raises(build.BuildError, match="has no row in the competitions lookup"):
        build.build(data_dir)
    with pytest.raises(build.BuildError):
        build.run(data_dir, dry_run=True)
    lines = (data_dir / "refusals.txt").read_text(encoding="utf-8").splitlines()
    mine = [line.split("\t") for line in lines if f"\t{page_id}\t" in line]
    assert len(mine) == 1
    assert mine[0][:4] == ["refusal", "drafts", "Football_Games", str(page_id)]
    games = [g["wiki_page_id"] for g in read_static(data_dir, "football/games/1976-77.json")]
    assert page_id not in games


def test_a_volleyball_national_league_game_with_no_row_is_refused_and_listed(
    data_dir: Path,
) -> None:
    path = data_dir / "raw/cargo/games/v_games/1976-77.json"
    rows = json.loads(path.read_text(encoding="utf-8"))
    page_id = rows[0]["_pageID"]
    rows[0]["Competition"] = "ליגה ארצית"
    add_raw_file(
        data_dir,
        "games/v_games/1976-77.json",
        "Volleyball_Games",
        "volleyball",
        rows,
        season="1976/77",
    )
    with pytest.raises(build.BuildError, match="has no row in the competitions lookup"):
        build.build(data_dir)
    with pytest.raises(build.BuildError):
        build.run(data_dir, dry_run=True)
    lines = (data_dir / "refusals.txt").read_text(encoding="utf-8").splitlines()
    mine = [line.split("\t") for line in lines if f"\t{page_id}\t" in line]
    assert [row[:4] for row in mine] == [["refusal", "drafts", "Volleyball_Games", str(page_id)]]
    built = read_static(data_dir, "volleyball/games/1976-77.json")
    assert page_id not in [g["wiki_page_id"] for g in built]


# --- Volleyball venues: the name is in CurrentName ----------------------------------------------


def stadium_rows() -> list[dict[str, Any]]:
    return [
        {"CurrentName": "מכבי הישן", "OriginalName": None, "_pageID": 1},
        {"CurrentName": None, "OriginalName": None, "_pageID": 2},
        {"CurrentName": "אולם כפול", "OriginalName": None, "_pageID": 3},
        {"CurrentName": "אולם כפול", "OriginalName": None, "_pageID": 4},
    ]


def test_volleyball_venues_are_found_by_current_name() -> None:
    lookup = venues.lookup(Sport.VOLLEYBALL, stadium_rows())
    row = lookup.unique(match_key("מכבי הישן"))
    assert row is not None
    assert row["_pageID"] == 1
    assert lookup.unique(match_key("אולם כפול")) is None  # two rows: ambiguous, so not used
    assert Lookup(stadium_rows()).unique(match_key("מכבי הישן")) is None  # today: no match


def test_volleyball_lookup_name_beats_the_games_value() -> None:
    names: venues.VenueNames = {}
    lookup = venues.lookup(Sport.VOLLEYBALL, [{"CurrentName": 'אולם "הפועל"', "_pageID": 1}])
    venues.collect(names, lookup, "אולם הפועל", 2)
    assert [name for _, name in names.values()] == ['אולם "הפועל"']


def test_other_sports_keep_original_name() -> None:
    rows = [{"OriginalName": "אצטדיון בלומפילד", "CurrentName": "אחר", "_pageID": 1}]
    lookup = venues.lookup(Sport.FOOTBALL, rows)
    assert lookup.unique(match_key("אצטדיון בלומפילד")) is not None
    assert lookup.unique(match_key("אחר")) is None


# --- A competition whose lookup row has a bad flag ------------------------------------------------


def test_a_title_entry_with_a_bad_flag_lookup_row_is_refused_and_keeps_no_competition(
    data_dir: Path,
) -> None:
    path = data_dir / "raw/cargo/lookups/f_competitions.json"
    rows = json.loads(path.read_text(encoding="utf-8"))
    rows.append(
        {
            "OriginalName": "גביע המלחמה",
            "CurrentName": None,
            "League": 0,
            "International": 0,
            "Trophy": 1,
            "Official": 7,
            "_pageName": "הזנת מפעלי כדורגל",
            "_pageID": 46642,
        }
    )
    add_raw_file(data_dir, "lookups/f_competitions.json", "Competitions", "football", rows)
    entries = json.loads(
        (data_dir / "raw/cargo/achievements/f_achievements/1993-94.json").read_text(
            encoding="utf-8"
        )
    )
    entries.append(entry_row("1993/94", "גביע המלחמה", page="עונת 1993/94", page_id=14909))
    add_raw_file(
        data_dir,
        "achievements/f_achievements/1993-94.json",
        "Achievements",
        "football",
        entries,
        season="1993/94",
    )
    with pytest.raises(build.BuildError, match="Official is not 0 or 1"):
        build.build(data_dir)
    with pytest.raises(build.BuildError):
        build.run(data_dir, dry_run=True)
    names = {c["name"] for c in read_static(data_dir, "football/competitions.json")}
    assert "גביע המלחמה" not in names
    lines = (data_dir / "refusals.txt").read_text(encoding="utf-8").splitlines()
    assert sum("Official is not 0 or 1" in line for line in lines) == 1  # the row, listed once
    ids = {s["id"] for s in read_static(data_dir, "football/competitions.json")}
    kept = {e["competition_id"] for e in read_static(data_dir, "football/achievements.json")}
    assert kept <= ids  # no title entry of the refused competition is left behind


# --- The tables return what they keep ------------------------------------------------------------


def lookup_rows(*rows: dict[str, Any]) -> Lookup:
    return Lookup(list(rows))


def competition_row(name: str, **flags: Any) -> dict[str, Any]:
    base = {"League": 0, "Trophy": 1, "International": 0, "Official": 1}
    return {"OriginalName": name, "CurrentName": None, "_pageID": 77} | base | flags


def test_flags_are_checked_once_up_front_and_the_bad_competition_is_named() -> None:
    lookup = lookup_rows(
        competition_row("גביע המדינה"),
        competition_row("גביע הטוטו", Official=None, Trophy="x"),
    )
    problems: list[str] = []
    refused = competitions.check_flags(lookup, problems)
    assert refused == {match_key("גביע הטוטו")}
    assert problems == [
        "lookup 77: Trophy is not 0 or 1: 'x'",
        "lookup 77: Official is not 0 or 1: None",
    ]
    assert competitions.check_flags(competition_lookup("ליגה לאומית"), []) == frozenset()


def test_competition_collect_says_whether_the_game_is_accepted() -> None:
    lookup = lookup_rows(competition_row("גביע המדינה"), competition_row("גביע הטוטו"))
    refused = frozenset({match_key("גביע הטוטו")})
    drafts: dict[str, competitions.CompetitionDraft] = {}
    problems: list[str] = []

    def collect(name: str) -> bool:
        return competitions.collect(Sport.FOOTBALL, drafts, lookup, name, 8000, problems, refused)

    assert collect("גביע המדינה") is True
    assert collect("גביע המדינה") is True  # already drafted
    assert problems == []
    assert collect("גביע הטוטו") is False  # a refused row: no line here, no draft
    assert problems == []
    assert set(drafts) == {match_key("גביע המדינה")}
    assert collect("   ") is False
    assert problems == ["8000: empty competition name"]
    assert collect("מפעל שלא קיים") is False
    assert "has no row" in problems[1]
    assert collect("ידידות") is True  # listed, no row
    assert len(problems) == 2


def test_team_collect_says_whether_the_game_is_accepted() -> None:
    from maccabipedia.dataset.tables import teams

    drafts: dict[str, teams.TeamDraft] = {}
    problems: list[str] = []
    assert teams.collect(drafts, Lookup([]), "הפועל", 8000, problems) is True
    assert teams.collect(drafts, Lookup([]), "", 8001, problems) is False
    assert problems == ["8001: empty opponent name"]
    assert list(drafts) == [match_key("הפועל")]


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
