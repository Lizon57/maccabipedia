"""Rules of the lookup tables: competitions, venues and teams (D100); one test per rule."""

import json
from pathlib import Path
from typing import Any

import pytest

from maccabipedia.dataset import build
from maccabipedia.dataset.report import BuildError
from maccabipedia.dataset.tables import competitions, teams, venues
from maccabipedia.dataset.tables.common import Lookup
from maccabipedia.domain.enums import Sport
from maccabipedia.text.names import match_key
from tests.dataset.helpers import (
    add_raw_file,
    competition_lookup,
    competition_row,
    entry_row,
    lookup_rows,
    read_static,
)

# --- Game competitions with no lookup row ----------------------------------------------------


@pytest.mark.parametrize(
    ("sport", "name", "flags", "second_tier"),
    [
        (Sport.FOOTBALL, "ידידות", (False, False, False, False), False),
        (Sport.FOOTBALL, "משחקי הבכורה", (False, False, False, False), False),
        (Sport.VOLLEYBALL, "ליגה א", (True, False, False, True), True),
        (Sport.VOLLEYBALL, "ליגה ב", (True, False, False, True), True),
        (Sport.VOLLEYBALL, "ליגה ארצית", (True, False, False, True), True),
        (Sport.VOLLEYBALL, "מגן ההתאחדות", (False, True, False, False), False),  # unofficial cup
    ],
)
def test_a_competition_with_an_own_row_and_no_wiki_row_is_read_from_the_own_row(
    sport: Sport, name: str, flags: tuple[bool, bool, bool, bool], second_tier: bool
) -> None:
    drafts: dict[str, competitions.CompetitionDraft] = {}
    problems: list[str] = []
    competitions.collect(sport, drafts, competition_lookup(), name, 8000, problems)
    assert problems == []
    draft = drafts[match_key(name)]
    assert draft.flags == flags
    assert draft.is_second_tier is second_tier
    assert draft.current_name is None


def test_a_unique_wiki_row_wins_over_the_own_row() -> None:
    drafts: dict[str, competitions.CompetitionDraft] = {}
    lookup = competition_lookup("ליגה ב", official=0)  # the wiki says: a league, not official
    competitions.collect(Sport.VOLLEYBALL, drafts, lookup, "ליגה ב", 8000, [])
    draft = drafts[match_key("ליגה ב")]
    assert draft.flags == (True, False, False, False)
    assert draft.is_second_tier is False  # a wiki row is never second tier


@pytest.mark.parametrize(
    ("sport", "name"),
    [
        (Sport.BASKETBALL, "ידידות"),  # the list is per sport
        (Sport.FOOTBALL, "ליגה ארצית"),
        (Sport.VOLLEYBALL, "הליגה הארצית"),  # another league: no own row, so no row is a refusal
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
    lookup = competition_lookup("ידידות", "ידידות")  # `ידידות` has an own row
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
    with pytest.raises(BuildError, match="has no row in the competitions lookup"):
        build.build(data_dir)
    with pytest.raises(BuildError):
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
    rows[0]["Competition"] = "הליגה הארצית"
    add_raw_file(
        data_dir,
        "games/v_games/1976-77.json",
        "Volleyball_Games",
        "volleyball",
        rows,
        season="1976/77",
    )
    with pytest.raises(BuildError, match="has no row in the competitions lookup"):
        build.build(data_dir)
    with pytest.raises(BuildError):
        build.run(data_dir, dry_run=True)
    lines = (data_dir / "refusals.txt").read_text(encoding="utf-8").splitlines()
    mine = [line.split("\t") for line in lines if f"\t{page_id}\t" in line]
    assert [row[:4] for row in mine] == [["refusal", "drafts", "Volleyball_Games", str(page_id)]]
    built = read_static(data_dir, "volleyball/games/1976-77.json")
    assert page_id not in [g["wiki_page_id"] for g in built]


# --- Volleyball venues: the name is in CurrentName ----------------------------------------------


def venue_rows() -> list[dict[str, Any]]:
    return [
        {"CurrentName": "מכבי הישן", "OriginalName": None, "_pageID": 1},
        {"CurrentName": None, "OriginalName": None, "_pageID": 2},
        {"CurrentName": "אולם כפול", "OriginalName": None, "_pageID": 3},
        {"CurrentName": "אולם כפול", "OriginalName": None, "_pageID": 4},
    ]


def test_volleyball_venues_are_found_by_current_name() -> None:
    lookup = venues.lookup(Sport.VOLLEYBALL, venue_rows())
    row = lookup.unique(match_key("מכבי הישן"))
    assert row is not None
    assert row["_pageID"] == 1
    assert lookup.unique(match_key("אולם כפול")) is None  # two rows: ambiguous, so not used
    assert Lookup(venue_rows()).unique(match_key("מכבי הישן")) is None  # today: no match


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
    with pytest.raises(BuildError, match="Official is not 0 or 1"):
        build.build(data_dir)
    with pytest.raises(BuildError):
        build.run(data_dir, dry_run=True)
    names = {c["name"] for c in read_static(data_dir, "football/competitions.json")}
    assert "גביע המלחמה" not in names
    lines = (data_dir / "refusals.txt").read_text(encoding="utf-8").splitlines()
    assert sum("Official is not 0 or 1" in line for line in lines) == 1  # the row, listed once
    ids = {s["id"] for s in read_static(data_dir, "football/competitions.json")}
    kept = {e["competition_id"] for e in read_static(data_dir, "football/achievements.json")}
    assert kept <= ids  # no title entry of the refused competition is left behind


# --- The tables return what they keep ------------------------------------------------------------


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
    drafts: dict[str, teams.TeamDraft] = {}
    problems: list[str] = []
    warnings: list[str] = []
    assert teams.collect(drafts, Lookup([]), "הפועל", 8000, problems, warnings) is True
    assert teams.collect(drafts, Lookup([]), "", 8001, problems, warnings) is False
    assert problems == ["8001: empty opponent name"]
    assert warnings == []
    assert list(drafts) == [match_key("הפועל")]
