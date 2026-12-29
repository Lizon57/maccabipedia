"""T11: groups of clubs, competitions and venues under several names (D52).

Rows keep one per name; `group_id` is the lowest ID of the group's rows. The sample's additions
(`tests/sample.py`, `add_renames`) are worked out by hand in their comment.
"""

import json
from pathlib import Path
from typing import Any

import pytest

from maccabipedia.dataset import build, validate, validate_groups
from maccabipedia.dataset.tables import groups, teams
from maccabipedia.dataset.tables.common import Lookup
from maccabipedia.domain.models import Competition, Team
from maccabipedia.static_files import CheckError
from maccabipedia.text.names import match_key
from tests.api.facts import venue_of
from tests.dataset.helpers import read_static
from tests.sample import DISAGREED, NEW_NAME, add_renames


def team(row_id: int, group_id: int, group_name: str | None = None) -> Team:
    return Team(
        id=row_id,
        name=f"n{row_id}",
        country=None,
        wiki_group=None,
        group_id=group_id,
        group_name=group_name or f"n{group_id}",  # the name of the group's first row
    )


# --- The pure part --------------------------------------------------------------------------


def test_the_group_id_is_the_lowest_id_of_the_label() -> None:
    labels = {5: "a", 3: "b", 9: "a", 4: "b", 7: "c"}
    assert groups.group_ids(labels) == {5: 5, 3: 3, 9: 5, 4: 3, 7: 7}


def test_a_club_takes_its_canonical_name_from_all_its_lookup_rows() -> None:
    row = {"CanonicalName": "הפועל יהוד (משוכלל)"}
    key = match_key("הפועל יהוד (משוכלל)")
    assert groups.club_label([row], "יהוד") == (key, False)
    assert groups.club_label([row, dict(row)], "יהוד") == (key, False)  # two rows, one answer
    assert groups.club_label([], "יהוד") == (match_key("יהוד"), False)
    assert groups.club_label([{"CanonicalName": None}], "יהוד") == (match_key("יהוד"), False)


def test_lookup_rows_that_disagree_give_no_group() -> None:
    rows = [{"CanonicalName": "א"}, {"CanonicalName": "ב"}]
    label, disagree = groups.club_label(rows, "מועדון")
    assert disagree is True
    assert label not in (match_key("מועדון"), match_key("א"), match_key("ב"))


def test_a_disagreeing_name_is_not_joined_by_a_name_with_one_of_its_canonicals() -> None:
    # A has the canonicals `א` and `ב`; C has `א`. C must not take A into its group.
    a_label, _ = groups.club_label([{"CanonicalName": "א"}, {"CanonicalName": "ב"}], "A")
    c_label, _ = groups.club_label([{"CanonicalName": "א"}], "C")
    lone_label, _ = groups.club_label([], "A")  # a name `A` with no row elsewhere
    assert len({a_label, c_label, lone_label}) == 3
    assert groups.group_ids({1: a_label, 2: c_label}) == {1: 1, 2: 2}


def test_a_competition_group_is_its_current_name_and_a_venue_pair_is_listed() -> None:
    assert groups.competition_label("ליגת העל", "ליגה לאומית") == match_key("ליגת העל")
    assert groups.competition_label(None, "ידידות") == match_key("ידידות")
    assert groups.venue_label(match_key("בלומפילד")) == match_key("אצטדיון בלומפילד")
    assert groups.venue_label(match_key("אצטדיון בלומפילד")) == match_key("אצטדיון בלומפילד")
    # a bare town is not a ground: only the listed pairs join
    assert groups.venue_label(match_key("יבנה")) == match_key("יבנה")
    assert groups.venue_label(match_key("אצטדיון יבנה")) == match_key("אצטדיון יבנה")


def test_collect_warns_about_disagreeing_rows_and_gives_the_name_its_own_group() -> None:
    lookup = Lookup(
        [
            {"OriginalName": "מועדון", "CanonicalName": "א"},
            {"OriginalName": "מועדון", "CanonicalName": "ב"},
        ]
    )
    drafts: dict[str, teams.TeamDraft] = {}
    problems: list[str] = []
    warnings: list[str] = []
    assert teams.collect(drafts, lookup, "מועדון", 8000, problems, warnings) is True
    assert problems == []
    assert len(warnings) == 1 and warnings[0].startswith("8000: ")
    assert drafts[match_key("מועדון")].group_label not in (match_key("א"), match_key("ב"))


# --- The sample ------------------------------------------------------------------------------


def test_a_renamed_club_has_a_row_per_name_in_one_group(sample: Path) -> None:
    rows = {t["name"]: t for t in read_static(sample, "football/teams.json")}
    old, new = rows["הפועל יהוד"], rows[NEW_NAME]
    # Both rows stay (the games point at the name of their time); the group is the lowest ID.
    assert new["id"] != old["id"]
    assert new["group_id"] == old["group_id"] == min(new["id"], old["id"])
    # Maccabi's latest game against the club is 8953 (1993-12-25), under `יהוד החדשה`.
    assert new["group_name"] == old["group_name"] == NEW_NAME


def test_a_name_whose_lookup_rows_disagree_is_alone(sample: Path) -> None:
    row = next(t for t in read_static(sample, "football/teams.json") if t["name"] == DISAGREED)
    assert row["group_id"] == row["id"] and row["group_name"] == DISAGREED


def test_the_disagreement_is_a_build_warning(data_dir: Path) -> None:
    add_renames(data_dir)
    report = build.build(data_dir)
    assert [w for w in report.warnings if "CanonicalName" in w] == [
        next(w for w in report.warnings if DISAGREED in w)
    ]


def test_the_two_spellings_of_a_ground_are_one_venue_group(sample: Path) -> None:
    venues = {v["name"]: v for v in read_static(sample, "venues.json")}
    full, bare = venues["אצטדיון בלומפילד"], venues["בלומפילד"]
    assert full["id"] != bare["id"]
    assert full["group_id"] == bare["group_id"] == min(full["id"], bare["id"])
    # a ground with one spelling is its own group
    assert venues["אצטדיון טדי"]["group_id"] == venues["אצטדיון טדי"]["id"]


def test_competitions_with_the_same_current_name_are_one_group(sample: Path) -> None:
    # Basketball's lookup: `הליגה הלאומית` and `ליגת העל` both have the current name `ליגת העל`;
    # `גביע אירופה לאלופות` and `יורוליג` have `יורוליג`; the games use all four.
    rows = {c["name"]: c for c in read_static(sample, "basketball/competitions.json")}
    for names in (("הליגה הלאומית", "ליגת העל"), ("גביע אירופה לאלופות", "יורוליג")):
        pair = [rows[name] for name in names]
        assert pair[0]["id"] != pair[1]["id"]
        assert pair[0]["group_id"] == pair[1]["group_id"] == min(c["id"] for c in pair)
    assert rows["גביע המדינה"]["group_id"] == rows["גביע המדינה"]["id"]  # a lone name


# --- The check -------------------------------------------------------------------------------


def run(rows: list[Team]) -> list[str]:
    problems: list[str] = []
    validate_groups.check("teams.json", rows, problems)
    return problems


def test_the_check_accepts_a_good_table() -> None:
    assert run([team(1, 1), team(2, 1), team(3, 3), team(4, 3)]) == []


def test_the_check_refuses_a_group_id_that_is_no_row() -> None:
    assert any("is no row" in p for p in run([team(2, 1), team(3, 3)]))


def test_the_check_refuses_a_group_id_that_is_not_the_lowest() -> None:
    problems = run([team(1, 2), team(2, 2), team(3, 2)])
    assert any("not its lowest ID" in p for p in problems)  # 1 is in group 2


def test_the_check_refuses_a_group_id_that_points_at_another_group() -> None:
    problems = run([team(1, 1), team(2, 1), team(3, 2)])  # 3 -> 2, but 2 is in group 1
    assert any("another group" in p for p in problems)


def test_the_check_refuses_a_group_name_that_is_no_name_in_the_group() -> None:
    problems = run([team(1, 1), team(2, 1, "n7")])  # the others say `n1`, so two names, and...
    assert any("2 group_names" in p for p in problems)
    problems = run([team(1, 1, "n7"), team(2, 1, "n7")])  # one name, but no row of the group has it
    assert any("is no name in it" in p for p in problems)


def test_the_check_refuses_two_group_names_in_one_group() -> None:
    problems = run([team(1, 1, "א"), team(2, 1, "ב")])
    assert any("2 group_names" in p for p in problems)


def test_the_check_runs_on_competitions_and_venues_too() -> None:
    problems: list[str] = []
    venue = venue_of(5, "x").model_copy(update={"group_id": 9})
    validate_groups.check("venues.json", [venue], problems)
    competition = Competition(
        id=1,
        name="x",
        current_name=None,
        is_league=False,
        is_cup=False,
        is_international=False,
        is_official=True,
        is_second_tier=False,
        shelf_rank=None,
        group_id=7,
    )
    validate_groups.check("competitions.json", [competition], problems)
    assert len(problems) == 2 and all("is no row" in p for p in problems)


def test_the_full_check_reads_the_groups_of_every_table(built_copy: Path) -> None:
    path = built_copy / "static" / "football" / "teams.json"
    rows: list[dict[str, Any]] = json.loads(path.read_text(encoding="utf-8"))
    rows[0]["group_id"] = 999_999
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    with pytest.raises(CheckError) as raised:
        validate.check(built_copy)
    assert any("football/teams.json" in p and "is no row" in p for p in raised.value.problems)
