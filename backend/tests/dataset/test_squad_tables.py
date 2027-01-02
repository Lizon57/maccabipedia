"""The squad tables of the build (T30): profiles, the season pages' captains and staff."""

import json
import shutil
from pathlib import Path
from typing import Any

import pytest
from pydantic import BaseModel

from maccabipedia.cargo.config import SEASON_PAGES_TABLE
from maccabipedia.dataset import build, validate, validate_squad
from maccabipedia.dataset.report import BuildError
from maccabipedia.dataset.tables import current_squads, profiles, season_pages
from maccabipedia.dataset.tables import profiles as profiles_table
from maccabipedia.dataset.tables.common import WIKI_TABLES, RawFile
from maccabipedia.dataset.tables.people import People, key_of
from maccabipedia.domain.enums import Foot, Position, Sport
from maccabipedia.domain.models import (
    Person,
    Profile,
    Season,
    SeasonArticle,
    SeasonCaptain,
    SeasonStaff,
)
from maccabipedia.static_files import CheckError
from maccabipedia.tables import Table
from maccabipedia.text.wikitext import name_list
from tests.dataset.fixtures import boxscores as fx
from tests.dataset.helpers import (
    add_players,
    add_raw_file,
    profile_row,
    read_static,
    season_page_row,
)

FOOTBALL_PAGE = 8254  # 1976/77
BASKETBALL_PAGE = 52229  # 1976/77
KEEPER, STRIKER, SUB = "דני כהן", "יוסי לוי", "אבי דהן"


def profile_file(sport: Sport, rows: list[dict[str, Any]]) -> RawFile:
    return RawFile(WIKI_TABLES[sport].profiles_table, sport, None, [*rows])


def known(*names: str, sport: Sport = Sport.FOOTBALL) -> dict[Sport, set[str]]:
    keys = {f"person:{sport.value}:{name}" for name in names}
    return {s: keys if s is sport else set() for s in Sport}


# --- the season page's text ----------------------------------------------------------------


def test_captains_are_read_from_one_or_two_parameters() -> None:
    assert season_pages.parse_captains("{{x\n|קפטן=גנדי סוקולוב\n|סגל=\n}}") == ["גנדי סוקולוב"]
    text = "{{x\n|קפטנים=ג'ים בוטרייט, טל ברודי\n}}"
    assert season_pages.parse_captains(text) == ["ג'ים בוטרייט", "טל ברודי"]
    assert season_pages.parse_captains("{{x\n|קפטנים=\n}}") == []
    assert season_pages.parse_captains("{{x\n|הישגים=א^ב\n}}") == []
    # a stand-in is no captain; stray spaces and a trailing comma do not matter
    assert season_pages.parse_captains("{{x|קפטן= אמיר גרינברג (המוסר) ,לא ידוע,}}") == [
        "אמיר גרינברג (המוסר)"
    ]


def test_an_article_is_one_titled_link_with_its_site() -> None:
    text = (
        "{{x\n"
        '|כתבה2=[https://a.com:80/n?ID=1&y=2 סיכום היורוליג של פיב"א 1996/97 באתר linguasport]\n'
        "|כתבה1=[http://b.com/1 בית הגמר: 1977 - באתר הלב הצהוב (ארכיון Wayback Machine)]\n"
        "|כתבה3=[https://c.com/ מכבי – חלק ראשון באתר מכבי]\n"
        "|כתבה4=\n"
        "|כתבה5=[https://d.com/ כתבה (1977)]\n"
        "|כתבה6=[https://e.com/]\n"
        "|כתבה7=לפי [https://f.com/ כתבה]\n"
        "|כתבה10=[https://g.com/ אחרונה]\n"
        "}}"
    )
    articles, unread = season_pages.parse_articles(text)
    assert [(a.title, a.source, a.url) for a in articles] == [
        ("בית הגמר: 1977", "הלב הצהוב", "http://b.com/1"),
        ('סיכום היורוליג של פיב"א 1996/97', "linguasport", "https://a.com:80/n?ID=1&y=2"),
        ("מכבי – חלק ראשון", "מכבי", "https://c.com/"),
        ("כתבה (1977)", None, "https://d.com/"),
        ("אחרונה", None, "https://g.com/"),
    ]
    assert unread == ["כתבה6", "כתבה7"]  # no title; words round the link


def test_a_value_on_several_lines_is_read_whole() -> None:
    text = "{{x\n|קפטנים=א א\nב ב,\nג ג\n\n|סגל=\n}}"
    assert season_pages.parse_captains(text) == ["א א", "ב ב", "ג ג"]
    staff = "{{x\n|צוות מקצועי=אסף^יושב ראש\nלואיס^עוזר מאמן,\n\nעומר\n|סגל=\n}}"
    assert season_pages.parse_staff(staff) == [
        ("אסף", "יושב ראש"),
        ("לואיס", "עוזר מאמן"),
        ("עומר", None),
    ]


def test_an_empty_parameter_does_not_reach_into_the_next_line() -> None:
    assert season_pages.parse_staff("{{x\n|צוות מקצועי=\n|סגל=א^ב\n}}") == []


def test_a_digit_that_is_not_a_decimal_is_a_named_problem_not_a_crash() -> None:
    problems: list[str] = []
    assert profiles._height({"Height": "\u00b2"}, "row 1", problems) is None
    assert len(problems) == 1 and "not a height" in problems[0]
    assert validate_squad._is_partial_date("\u00b2\u00b2\u00b2\u00b2") is False


def test_an_empty_parameter_does_not_hide_a_filled_one() -> None:
    # first empty, second filled
    assert season_pages.parse_captains("{{x|קפטן=\n|קפטנים=א א, ב ב}}") == ["א א", "ב ב"]
    assert season_pages.parse_captains("{{x|קפטנים=\n|קפטן=ג ג}}") == ["ג ג"]
    # both filled: the first name wins
    assert season_pages.parse_captains("{{x|קפטן=ג ג\n|קפטנים=א א}}") == ["ג ג"]
    # both empty, or none
    assert season_pages.parse_captains("{{x|קפטן=\n|קפטנים=  \n}}") == []
    assert season_pages.parse_captains("{{x|סגל=}}") == []


def test_staff_is_name_and_role_in_the_pages_order() -> None:
    text = (
        "{{x\n|הישגים=א^ב\n|צוות מקצועי=אסף ליבר^יושב ראש, לואיס גונזלס^עוזר מאמן,"
        "עומר יואל^מאמן כושר ,  דביר^ , יצחק (איז'ו) המאירי^יושב ראש, ,שם בלי תפקיד\n|סגל=\n}}"
    )
    assert season_pages.parse_staff(text) == [
        ("אסף ליבר", "יושב ראש"),
        ("לואיס גונזלס", "עוזר מאמן"),  # no space after the comma
        ("עומר יואל", "מאמן כושר"),
        ("דביר", None),  # an empty role
        ("יצחק (איז'ו) המאירי", "יושב ראש"),  # a bracket in the name
        ("שם בלי תפקיד", None),
    ]
    assert season_pages.parse_staff("{{x\n|צוות מקצועי=\n\n|סגל=\n}}") == []
    assert season_pages.parse_staff("{{x\n|סגל=\n}}") == []


def test_a_parameter_written_twice_takes_the_last_value() -> None:
    assert season_pages.parse_captains("{{x|קפטן=א א|קפטן=ב ב}}") == ["ב ב"]


def test_a_season_page_with_an_unclosed_template_is_a_warning() -> None:
    text = "{{x\n|הערה=[[א\n|קפטן=ב ב\n|צוות מקצועי=ג^מאמן\n}}"
    row = {"_pageID": 5, "_pageName": "כדורסל:עונת 1976/77", "wikitext": text}
    parts = season_pages.collect(
        [RawFile(SEASON_PAGES_TABLE, Sport.BASKETBALL, None, [row])],
        {sport: {"1976/77"} for sport in Sport},
        {},
        [],
    )
    assert parts.warnings == [
        "5: basketball season page כדורסל:עונת 1976/77: an unclosed template, nothing from it "
        "on is read"
    ]


def pages(sport: Sport, *rows: dict[str, Any]) -> list[RawFile]:
    return [RawFile(SEASON_PAGES_TABLE, sport, None, list(rows))]


def test_a_captain_outside_the_seasons_lineups_is_a_warning_and_left_out() -> None:
    text = "{{x\n|צוות מקצועי=א^ב\n|קפטנים=טל ברודי, שחקן זר\n}}"
    problems: list[str] = []
    found = season_pages.collect(
        pages(Sport.BASKETBALL, season_page_row("basketball", "1976/77", 5, text)),
        {s: {"1976/77"} for s in Sport},
        {(Sport.BASKETBALL, "1976/77"): {"person:basketball:טל ברודי"}},
        problems,
    )
    assert not problems
    assert found.captains[Sport.BASKETBALL] == [("1976/77", "person:basketball:טל ברודי")]
    assert found.warnings == [
        "basketball 1976/77: captain 'שחקן זר' is not in the season's lineups, left out"
    ]
    assert [(s.name, s.role) for s in found.texts[Sport.BASKETBALL][0].staff] == [("א", "ב")]


def test_a_season_page_for_a_season_without_games_is_ignored() -> None:
    found = season_pages.collect(
        pages(Sport.VOLLEYBALL, season_page_row("volleyball", "2026/27", 5, "|קפטן=ג ג")),
        {s: {"1976/77"} for s in Sport},
        {},
        [],
    )
    assert found.texts[Sport.VOLLEYBALL] == [] and not found.warnings


def test_a_page_that_is_no_season_page_or_a_season_twice_is_a_problem() -> None:
    odd = {"_pageID": 9, "_pageName": "כדורעף:דף אחר", "wikitext": "x"}
    twice = [season_page_row("volleyball", "1976/77", n, "x") for n in (5, 6)]
    problems: list[str] = []
    season_pages.collect(
        pages(Sport.VOLLEYBALL, odd, *twice), {s: {"1976/77"} for s in Sport}, {}, problems
    )
    assert len(problems) == 2
    assert any("not a season page" in p for p in problems)
    assert any("two season pages" in p for p in problems)


# --- profiles ------------------------------------------------------------------------------


def collect_profiles(
    rows: list[dict[str, Any]], sport: Sport = Sport.FOOTBALL, *names: str
) -> tuple[profiles.ProfileParts, list[str]]:
    problems: list[str] = []
    parts = profiles.collect(
        [profile_file(sport, rows)], known(*(names or (KEEPER, STRIKER)), sport=sport), problems
    )
    return parts, problems


def test_a_profile_gives_position_and_the_three_flags() -> None:
    rows = [
        profile_row(KEEPER, 1, MainPosition=1, HomePlayer=1),
        profile_row(STRIKER, 2, MainPosition="4", RootedPlayer=1, ForeignPlayer=0),
    ]
    parts, problems = collect_profiles(rows)
    assert not problems
    keeper, striker = parts.drafts[Sport.FOOTBALL]
    assert (keeper.position, keeper.home_player, keeper.naturalized, keeper.foreign) == (
        Position.GOALKEEPER,
        True,
        False,
        False,
    )
    assert (striker.position, striker.home_player, striker.naturalized, striker.foreign) == (
        Position.ATTACKER,
        False,
        True,
        False,
    )
    assert parts.warnings[0] == (
        "football: 2 of 2 Maccabi people have a profile; 0 profile pages match nobody"
    )


def test_a_profile_gives_the_player_page_facts() -> None:
    rows = [
        profile_row(
            KEEPER,
            1,
            FullForeignName="Danny &quot;D&quot; Cohen",
            DoB="1987-07-25",
            DoB__precision=1,
            DoD="2010-01-01",
            DoD__precision=3,
            BornPlaceCity=" ראשון  לציון",
            BornPlaceCountry="ארה&quot;ב",
            Height=180,
            PreferFoot=2,
        ),
        profile_row(STRIKER, 2),
    ]
    parts, problems = collect_profiles(rows)
    assert not problems
    keeper, striker = parts.drafts[Sport.FOOTBALL]
    assert keeper.foreign_name == 'Danny "D" Cohen'
    # a year-only date (precision 3) is only the year
    assert (keeper.birth_date, keeper.death_date) == ("1987-07-25", "2010")
    assert (keeper.birth_city, keeper.birth_country) == ("ראשון לציון", 'ארה"ב')
    assert (keeper.height_cm, keeper.foot) == (180, Foot.LEFT)
    assert (striker.foreign_name, striker.birth_date, striker.height_cm, striker.foot) == (
        None,
        None,
        None,
        None,
    )


def test_only_football_has_a_foot() -> None:
    parts, problems = collect_profiles(
        [profile_row("כדורסל:טל", 1, PreferFoot=1)], Sport.BASKETBALL, "טל"
    )
    assert not problems and parts.drafts[Sport.BASKETBALL][0].foot is None


@pytest.mark.parametrize(
    "columns",
    [
        {"DoB": "1987-07-25", "DoB__precision": 2},  # a precision we do not know
        {"DoB": "1987-07-25", "DoB__precision": None},  # a date with no precision
        {"DoB": None, "DoB__precision": 1},  # a precision with no date
        {"DoB": "1987-02-30", "DoB__precision": 1},  # not a day
        {"DoD": "25.07.1987", "DoD__precision": 1},  # another shape
        {"Height": "tall"},
        {"Height": 18},  # a typo, not centimetres
        {"PreferFoot": 4},
    ],
)
def test_a_detail_that_cannot_be_read_stops_the_build(columns: dict[str, Any]) -> None:
    _, problems = collect_profiles([profile_row(KEEPER, 1, **columns)])
    assert len(problems) == 1


def test_a_page_stored_twice_that_differs_in_a_detail_loses_only_that_detail() -> None:
    rows = [
        profile_row(KEEPER, 1, DoB="1950-01-01", DoB__precision=3, Height=180, MainPosition=1),
        profile_row(KEEPER, 1, DoB="1951-01-01", DoB__precision=3, Height=180, MainPosition=1),
    ]
    parts, problems = collect_profiles(rows)
    assert not problems
    (keeper,) = parts.drafts[Sport.FOOTBALL]
    assert (keeper.birth_date, keeper.height_cm) == (None, 180)
    assert any("differ in birth_date, taken as none" in w for w in parts.warnings)


def test_the_codes_of_each_sport_have_their_own_positions() -> None:
    cases = [
        (Sport.BASKETBALL, [1, 3, 5], ["GUARD", "FORWARD", "CENTER"]),
        (
            Sport.VOLLEYBALL,
            [1, 2, 3, 4, 5],
            ["LIBERO", "OUTSIDE_HITTER", "SETTER", "MIDDLE_BLOCKER", "OPPOSITE"],
        ),
    ]
    for sport, codes, names in cases:
        rows = [profile_row(f"p{code}", code, MainPosition=code) for code in codes]
        parts, problems = collect_profiles(rows, sport, *(f"p{code}" for code in codes))
        assert not problems
        assert [d.position.name for d in parts.drafts[sport] if d.position] == names


def test_an_unknown_position_code_is_none_with_a_warning() -> None:
    # 3 is a basketball forward but no volleyball code is 7; football has no code 5
    parts, problems = collect_profiles([profile_row(KEEPER, 1, MainPosition=5)])
    assert not problems
    assert parts.drafts[Sport.FOOTBALL][0].position is None
    assert any("unknown MainPosition '5'" in w for w in parts.warnings)
    parts, _ = collect_profiles([profile_row(KEEPER, 1, MainPosition="")])
    assert parts.drafts[Sport.FOOTBALL][0].position is None
    assert not any("unknown" in w for w in parts.warnings)


def test_a_flag_that_is_not_0_or_1_is_a_problem() -> None:
    _, problems = collect_profiles([profile_row(KEEPER, 1, HomePlayer=2)])
    assert len(problems) == 1 and "HomePlayer is not empty, 0 or 1" in problems[0]


def test_a_page_stored_twice_keeps_one_row_when_both_agree() -> None:
    rows = [
        profile_row(KEEPER, 1, MainPosition=1),
        profile_row(KEEPER, 1, MainPosition=1),
    ]
    parts, problems = collect_profiles(rows)
    assert not problems and len(parts.drafts[Sport.FOOTBALL]) == 1


def test_a_page_stored_twice_with_different_rows_is_a_problem() -> None:
    rows = [profile_row(KEEPER, 1, MainPosition=1), profile_row(KEEPER, 1, MainPosition=2)]
    parts, problems = collect_profiles(rows)
    assert len(problems) == 1 and "2 rows say different things" in problems[0]
    assert parts.drafts[Sport.FOOTBALL] == []


def test_two_pages_for_one_person_are_a_problem() -> None:
    rows = [profile_row(KEEPER, 1), profile_row('דני  "כהן"', 2), profile_row("דני כהן", 3)]
    parts, problems = collect_profiles(rows, Sport.FOOTBALL, KEEPER, "דני כהן")
    assert problems and all("are one person" in p for p in problems)
    assert len(parts.drafts[Sport.FOOTBALL]) == 1


def test_a_namespace_is_dropped_and_a_profile_of_nobody_is_only_counted() -> None:
    rows = [profile_row("כדורסל:טל ברודי", 1, MainPosition=1), profile_row("כדורסל:זר", 2)]
    parts, problems = collect_profiles(rows, Sport.BASKETBALL, "טל ברודי", "שחקן ללא פרופיל")
    assert not problems
    assert [d.page_name for d in parts.drafts[Sport.BASKETBALL]] == ["כדורסל:טל ברודי"]
    assert parts.warnings[1] == (  # football, basketball, volleyball: one warning each
        "basketball: 1 of 2 Maccabi people have a profile; 1 profile pages match nobody"
    )


def test_profiles_only_match_the_same_sport_and_maccabi_people() -> None:
    problems: list[str] = []
    parts = profiles.collect(
        [profile_file(Sport.FOOTBALL, [profile_row(KEEPER, 1)])],
        known(KEEPER, sport=Sport.BASKETBALL),  # a basketball person of the same name
        problems,
    )
    assert parts.drafts[Sport.FOOTBALL] == []


# --- the whole build -----------------------------------------------------------------------


def football_lineup() -> list[dict[str, Any]]:
    page = FOOTBALL_PAGE
    return [
        fx.football_row(page, KEEPER, 1, 1, 111, number=1),
        fx.football_row(page, STRIKER, 1, 1, number=9),
        fx.football_row(page, SUB, 1, 2, number=12),
    ]


def test_the_build_writes_profiles_captains_and_staff(data_dir: Path) -> None:
    add_players(data_dir, "football", "1976/77", football_lineup())
    add_raw_file(
        data_dir,
        "lookups/f_profiles.json",
        "Profiles",
        "football",
        [
            profile_row(KEEPER, 11, MainPosition=1, HomePlayer=1),
            profile_row(STRIKER, 12, MainPosition=4, ForeignPlayer=1),
            profile_row(SUB, 13, MainPosition=3),
            profile_row(SUB, 13, MainPosition=3),  # the wiki stores a few pages twice
            profile_row("לא שיחק בכלל", 14),
        ],
    )
    add_players(
        data_dir,
        "basketball",
        "1976/77",
        [
            fx.basketball_row(BASKETBALL_PAGE, "טל ברודי", 1),
            fx.basketball_row(BASKETBALL_PAGE, "ב ב", 1),
        ],
    )
    add_raw_file(
        data_dir,
        "season_pages/b_season_pages.json",
        "season_pages",
        "basketball",
        [
            season_page_row(
                "basketball",
                "1976/77",
                50,
                "{{x\n|צוות מקצועי=א א^מנהל\n|קפטנים=טל ברודי, מי שלא שיחק\n}}",
            ),
            season_page_row("basketball", "2030/31", 51, "{{x\n|קפטנים=טל ברודי\n}}"),
        ],
    )
    report = build.build(data_dir)
    validate.check(data_dir)

    people = {p["id"]: p["name"] for p in read_static(data_dir, "people.json")}
    found = read_static(data_dir, "football/profiles.json")
    assert [p["person_id"] for p in found] == sorted(p["person_id"] for p in found)
    assert {
        people[p["person_id"]]: (p["position"], p["home_player"], p["foreign"]) for p in found
    } == {KEEPER: (1, True, False), STRIKER: (4, False, True), SUB: (3, False, False)}
    assert {p["wiki_page_id"] for p in found} == {11, 12, 13}
    assert read_static(data_dir, "basketball/profiles.json") == []
    captains = read_static(data_dir, "basketball/season_captains.json")
    assert [people[c["person_id"]] for c in captains] == ["טל ברודי"]
    staff = read_static(data_dir, "basketball/season_staff.json")
    assert [(s["line"], s["name"], s["role"]) for s in staff] == [(1, "א א", "מנהל")]
    assert read_static(data_dir, "volleyball/season_staff.json") == []
    assert not (data_dir / "static" / "football" / "season_captains.json").exists()
    assert any("captain 'מי שלא שיחק' is not in the season's lineups" in w for w in report.warnings)
    assert any(w.startswith("football: 3 of ") for w in report.warnings)


def test_the_build_stops_on_two_pages_for_one_person(data_dir: Path) -> None:
    add_players(data_dir, "football", "1976/77", football_lineup())
    add_raw_file(
        data_dir,
        "lookups/f_profiles.json",
        "Profiles",
        "football",
        [profile_row(KEEPER, 11), profile_row(f"{KEEPER} ", 12)],
    )
    with pytest.raises(BuildError, match="are one person"):
        build.build(data_dir)


# --- the check -----------------------------------------------------------------------------


def person(person_id: int) -> Person:
    return Person(id=person_id, name=f"p{person_id}")


def run_check(
    sport: Sport,
    tables: dict[str, list[Any]],
    lineup_people: dict[str, set[int]],
) -> list[str]:
    problems: list[str] = []
    seasons = {1: Season(id=1, label="1976/77", start_year=1976)}
    people = [person(1), person(2), person(3)]

    def load[M: BaseModel](table: Table[M], sport: Sport) -> list[M]:
        return [row for row in tables.get(f"{table.name}.json", []) if isinstance(row, table.model)]

    validate_squad.check(sport, load, people, {3}, seasons, lineup_people, problems)  # 3: theirs
    return problems


def profile_model(person_id: int, position: Position | None, page: int) -> Profile:
    return Profile(
        person_id=person_id,
        position=position,
        home_player=False,
        naturalized=False,
        foreign=False,
        foreign_name=None,
        birth_date=None,
        death_date=None,
        birth_city=None,
        birth_country=None,
        height_cm=None,
        foot=None,
        main_number=None,
        wiki_page_id=page,
        wiki_page_name="x",
    )


def test_the_check_accepts_good_tables_and_finds_each_problem() -> None:
    good: dict[str, list[Any]] = {
        "profiles.json": [profile_model(1, Position.GUARD, 1), profile_model(2, None, 2)],
        "season_captains.json": [SeasonCaptain(season_id=1, person_id=1)],
        "season_staff.json": [
            SeasonStaff(season_id=1, line=1, name="א", role=None),
            SeasonStaff(season_id=1, line=2, name="ב", role="מנהל"),
        ],
        "season_articles.json": [
            SeasonArticle(season_id=1, line=1, title="א", source=None, url="https://a.com"),
            SeasonArticle(season_id=1, line=2, title="ב", source="ג", url="http://b.com"),
        ],
    }
    assert run_check(Sport.BASKETBALL, good, {"1976-77": {1, 2}}) == []

    bad: dict[str, list[Any]] = {
        "profiles.json": [
            profile_model(2, Position.GOALKEEPER, 1),  # a football position
            profile_model(1, None, 1),  # unsorted, the same wiki page
            profile_model(1, None, 3),  # the same person twice
            profile_model(3, None, 4),  # an opponent's
            profile_model(9, None, 5),  # nobody
        ],
        "season_captains.json": [
            SeasonCaptain(season_id=1, person_id=2),  # not in the lineups
            SeasonCaptain(season_id=7, person_id=1),  # no such season
        ],
        "season_staff.json": [
            SeasonStaff(season_id=1, line=2, name="א", role=None),
            SeasonStaff(season_id=1, line=1, name=" ב", role=""),
        ],
        "season_articles.json": [
            SeasonArticle(season_id=1, line=2, title="", source=None, url="ftp://a.com"),
        ],
    }
    problems = "\n".join(run_check(Sport.BASKETBALL, bad, {"1976-77": {1}}))
    for expected in (
        "position GOALKEEPER is not a basketball one",
        "wiki_page_id 1 appears twice",
        "person 1: appears twice",
        "person 3 is an opponent's",
        "person 9 does not exist",
        "profiles.json: rows are not sorted",
        "person 2 is not in the season's lineups",
        "season does not exist",
        "season_staff.json: rows are not sorted",
        "name is empty or has stray spaces",
        "role is empty or has stray spaces",
        "lines not 1..n",
        "title or source is empty",
        "not an http address",
        "rows are not sorted, or lines not 1..n",
    ):
        assert expected in problems, expected


def test_football_has_profiles_only() -> None:
    read: list[str] = []
    problems: list[str] = []

    def load[M: BaseModel](table: Table[M], sport: Sport) -> list[M]:
        read.append(table.name)
        return []

    validate_squad.check(Sport.FOOTBALL, load, [person(1)], set(), {}, {}, problems)
    assert read == ["profiles", "current_squad"]
    assert not problems


def test_the_check_finds_a_bad_player_page_fact() -> None:
    def with_facts(person_id: int, **facts: Any) -> Profile:
        return profile_model(person_id, None, person_id).model_copy(update=facts)

    good = [
        with_facts(1, birth_date="1987-07-25", death_date="2010", height_cm=180, foot=Foot.BOTH),
        with_facts(2, birth_city="חיפה", foreign_name="A B"),
    ]
    assert run_check(Sport.FOOTBALL, {"profiles.json": good}, {}) == []

    bad = [
        with_facts(1, birth_date="1987-02-30"),
        with_facts(2, death_date="87"),
        with_facts(1, height_cm=18),
        with_facts(2, birth_city=" חיפה"),
        with_facts(1, birth_date="1990", death_date="1980"),
    ]
    problems = "\n".join(run_check(Sport.FOOTBALL, {"profiles.json": bad}, {}))
    for expected in (
        "birth_date '1987-02-30' is not a date or a year",
        "death_date '87' is not a date or a year",
        "height 18 cm is out of range",
        "birth_city is empty or has stray spaces",
        "died before he was born",
    ):
        assert expected in problems
    basketball = [with_facts(1, foot=Foot.LEFT)]
    assert "a foot is football only" in "\n".join(
        run_check(Sport.BASKETBALL, {"profiles.json": basketball}, {})
    )


def test_a_current_squad_matches_people_adds_a_profile_and_keeps_an_unknown_name() -> None:
    people = People()
    player = people.note(Sport.FOOTBALL, "maccabi", "ראשון")
    rows = [
        {"_pageName": "תבנית:שחקני סגל נוכחי בכדורגל", "wikitext": "חדש, ראשון,<br /> זר"},
        {"_pageName": "תבנית:שחקני סגל נוכחי בכדורסל", "wikitext": "א, א"},
    ]
    newcomer = key_of(Sport.FOOTBALL, "maccabi", "חדש")
    known = {sport: {player} if sport is Sport.FOOTBALL else set() for sport in Sport}
    profiles = {sport: {newcomer} if sport is Sport.FOOTBALL else set() for sport in Sport}
    problems: list[str] = []
    found = current_squads.collect(rows, known, profiles, people, problems)
    assert found.lists[Sport.FOOTBALL] == [("חדש", newcomer), ("ראשון", player), ("זר", None)]
    noted = people.keys()
    assert newcomer in noted
    assert [w for w in found.warnings if "football" in w] == [
        "football current squad: 'חדש' has a profile and no game yet, added",
        "football current squad: 'זר' matches nobody, shown by name",
    ]
    # a name listed twice refuses nothing: the first is kept, with a warning
    assert [name for name, _ in found.lists[Sport.BASKETBALL]] == ["א"]
    assert "basketball current squad: 'א' is listed twice, the first is kept" in found.warnings
    assert not any("listed twice" in problem for problem in problems)
    assert any("בכדורעף: no list of names" in problem for problem in problems)


def test_the_main_number_is_footballs_and_0_is_unknown() -> None:
    problems: list[str] = []
    read = [
        profiles_table._main_number(Sport.FOOTBALL, {"MainNumber": value}, "x", problems)
        for value in (7, "7", 0, None, "")
    ]
    assert read == [7, 7, None, None, None] and not problems
    assert profiles_table._main_number(Sport.BASKETBALL, {"MainNumber": 4}, "x", problems) is None
    assert profiles_table._main_number(Sport.FOOTBALL, {"MainNumber": 100}, "x", problems) is None
    assert len(problems) == 1


@pytest.mark.parametrize(
    "text",
    [
        "א, ב<noinclude/>, ג",
        "א, ב<noinclude />, ג",
        "א, ב<br>ג",
        "א, ב<br/>, ג<BR />",
        "<noinclude>doc</noinclude>א, ב, ג<!-- ד -->",
    ],
)
def test_no_name_of_a_squad_list_vanishes_or_joins_another(text: str) -> None:
    assert name_list(text) == ["א", "ב", "ג"]


def test_a_staff_page_serves_only_a_person_with_no_profile() -> None:
    """T135: a coach with no player profile gets his birth details from the staff table."""
    player = profile_row(f"כדורסל:{KEEPER}", 11, DoB="1950-03-04", DoB__precision=1)
    staff = [
        profile_row(f"כדורסל:{KEEPER}", 21, DoB="1999-01-01", DoB__precision=1),
        profile_row(f"כדורסל:{STRIKER}", 22, DoB="1960-01-01", DoB__precision=3),
    ]
    files = [
        profile_file(Sport.BASKETBALL, [player]),
        RawFile(WIKI_TABLES[Sport.BASKETBALL].staff_table or "", Sport.BASKETBALL, None, [*staff]),
    ]
    problems: list[str] = []
    parts = profiles_table.collect(files, known(KEEPER, STRIKER, sport=Sport.BASKETBALL), problems)
    assert not problems
    found = {
        draft.person_key: (draft.page_id, draft.birth_date)
        for draft in parts.drafts[Sport.BASKETBALL]
    }
    assert found == {
        f"person:basketball:{KEEPER}": (11, "1950-03-04"),
        f"person:basketball:{STRIKER}": (22, "1960"),
    }


@pytest.mark.parametrize("file", ["current_squad", "albums"])
def test_an_opponent_of_a_sport_read_later_is_no_person_of_ours(
    sample: Path, tmp_path: Path, file: str
) -> None:
    static = tmp_path / "static"
    shutil.copytree(sample / "static", static)
    lineups = (static / "volleyball" / "lineups").glob("*.json")
    opponent = next(
        row["person_id"]
        for path in sorted(lineups)
        for row in json.loads(path.read_text(encoding="utf-8"))
        if row["side"] == "opponent"
    )
    path = static / "football" / f"{file}.json"
    rows = json.loads(path.read_text(encoding="utf-8"))
    rows[-1]["person_id"] = opponent
    path.write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")
    with pytest.raises(CheckError) as error:
        validate.check(tmp_path)
    found = [line for line in error.value.problems if f"person {opponent}" in line]
    assert any("an opponent's" in line or "not a Maccabi person" in line for line in found)
