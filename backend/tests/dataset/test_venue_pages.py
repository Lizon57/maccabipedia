"""The wiki's venue pages (T146): one case per rule, then the sample (`tests/sample_venues.py`)."""

from pathlib import Path
from typing import Any

import pytest

from maccabipedia.dataset import build, validate_groups
from maccabipedia.dataset.tables import groups, venue_pages
from maccabipedia.dataset.tables.venue_pages import Place
from maccabipedia.domain.models import Venue
from maccabipedia.text.names import match_key
from tests.dataset.helpers import read_static
from tests.sample import build_sample

FIRST_GAME = 1990  # the year of our first game at every place of these tests


def page(title: str, **fields: str) -> dict[str, Any]:
    lines = "".join(f"|{key.replace('_', ' ')}={value}\n" for key, value in fields.items())
    return {"_pageID": 1, "_pageName": title, "wikitext": f"{{{{אצטדיון כדורגל\n{lines}}}}}"}


def collect(*rows: dict[str, Any], ours: tuple[str, ...]) -> venue_pages.VenueDetails:
    problems: list[str] = []
    found = venue_pages.collect(rows, {match_key(name): FIRST_GAME for name in ours}, problems)
    assert problems == []
    return found


def place(name: str, *rows: dict[str, Any]) -> Place:
    return collect(*rows, ours=(name,)).of(match_key(name))


@pytest.mark.parametrize(
    ("title", "name"),
    [
        ("אצטדיון רמת גן", "אצטדיון רמת גן"),
        ("כדורעף:הדר יוסף (אולם)", "הדר יוסף"),
        ("כדורסל:אוסישקין (מגרש)", "אוסישקין"),
        ('מגרש ימק"א (יפו)', 'מגרש ימק"א (יפו)'),  # a bracket of another kind is the name's
    ],
)
def test_the_name_in_a_page_title(title: str, name: str) -> None:
    assert venue_pages.page_name(title) == name


@pytest.mark.parametrize(
    ("text", "city", "country"),
    [
        ("תל אביב-יפו, ישראל", "תל אביב-יפו", "ישראל"),
        ("[[חיפה]], ישראל", "חיפה", "ישראל"),
        ("ישראל", None, "ישראל"),  # another page has it as a country
        ("חולון", "חולון", None),
        ("שיקגו, אילינוי", "שיקגו", "ארצות הברית"),  # by hand (`corrections/venue_places.py`)
        ("", None, None),
    ],
)
def test_the_city_and_the_country(text: str, city: str | None, country: str | None) -> None:
    found = place("א", page("א", מיקום=text), page("ב", מיקום="יפו, ישראל"))
    assert (found.city, found.country) == (city, country)


@pytest.mark.parametrize(
    ("fields", "opened", "seats"),
    [
        ({"שנת_הקמה": "1962", "מספר_מקומות": "29,400"}, 1962, 29400),
        ({"הקמה": "01.07.1910", "מספר_מקומות": "1400"}, 1910, 1400),
        ({"תאריך_הקמה": "מאי [[1951]]", "מספר_מקומות": "כ-5,000 צופים"}, 1951, 5000),
        ({"שנת_הקמה": "לא ידוע", "מספר_מקומות": "0"}, None, None),
        ({}, None, None),
    ],
)
def test_the_year_and_the_seats(
    fields: dict[str, str], opened: int | None, seats: int | None
) -> None:
    found = place("א", page("א", **fields))
    assert (found.opened, found.seats) == (opened, seats)


def test_a_page_is_found_by_its_other_names_only_when_no_page_has_that_title() -> None:
    shown = page("כדורסל:אולם ישן (מגרש)", שם_להצגה="אולם חדש", מיקום="חולון, ישראל")
    assert place("אולם חדש", shown).city == "חולון"
    own = page("אולם חדש", מיקום="יפו, ישראל")
    assert place("אולם חדש", shown, own).city == "יפו"


def test_pages_that_disagree_leave_the_detail_out_with_a_warning() -> None:
    found = collect(
        page("יבנה", מיקום="יבנה, ישראל", שנת_הקמה="1950"),
        page("כדורעף:יבנה (אולם)", מיקום="יבנה, ישראל", שנת_הקמה="1980"),
        ours=("יבנה",),
    )
    assert found.of(match_key("יבנה")) == Place("יבנה", "ישראל", None, None)
    assert len(found.warnings) == 1 and "opening year" in found.warnings[0]


def test_every_name_of_a_place_has_its_details_and_one_shown_name() -> None:
    names = ("יד אליהו", "היכל נוקיה", "היכל מנורה מבטחים")
    found = collect(page("היכל נוקיה", מיקום="תל אביב, ישראל"), ours=names)
    assert {found.of(match_key(name)).city for name in names} == {"תל אביב"}
    assert {groups.venue_name(name) for name in names} == {"יד אליהו"}
    assert groups.venue_name("היכל פיוניר") == "היכל פיוניר"


def test_an_opening_year_after_our_first_game_is_left_out_with_a_warning() -> None:
    assert place("א", page("א", שנת_הקמה="1990")).opened == 1990
    found = collect(page("א", מיקום="יפו, ישראל", שנת_הקמה="1991"), ours=("א",))
    assert found.of(match_key("א")) == Place("יפו", "ישראל", None, None)
    assert len(found.warnings) == 1 and "1991" in found.warnings[0]
    # The first game of any of a place's names counts.
    problems: list[str] = []
    names: dict[str, int | None] = {match_key("היכל נוקיה"): 2010, match_key("יד אליהו"): 1963}
    hall = venue_pages.collect([page("היכל נוקיה", שנת_הקמה="2009")], names, problems)
    assert hall.of(match_key("היכל נוקיה")).opened is None
    # With no official game there is nothing to compare with.
    friendly = venue_pages.collect([page("א", שנת_הקמה="1991")], {match_key("א"): None}, problems)
    assert friendly.of(match_key("א")).opened == 1991


def test_a_page_named_as_the_shown_name_fits_when_no_game_uses_that_name() -> None:
    found = collect(page("יד אליהו", מיקום="תל אביב, ישראל"), ours=("היכל נוקיה",))
    assert found.of(match_key("היכל נוקיה")).city == "תל אביב"
    assert found.warnings == []


def test_a_page_with_no_template_is_a_problem() -> None:
    problems: list[str] = []
    row = {"_pageID": 7, "_pageName": "א", "wikitext": "רק טקסט"}
    venue_pages.collect([row], {match_key("א"): FIRST_GAME}, problems)
    assert len(problems) == 1 and problems[0].startswith("7: ")


def test_the_check_wants_one_name_and_one_place_a_group() -> None:
    def venue(row_id: int, **changes: Any) -> Venue:
        row = {"city": "תל אביב", "country": None, "opened": None, "seats": None, **changes}
        return Venue(id=row_id, name=f"n{row_id}", group_id=1, **{"group_name": "אחר", **row})

    problems: list[str] = []
    validate_groups.check("venues.json", [venue(1), venue(2)], problems)
    assert problems == []  # the shown name may be the name of no row
    validate_groups.check(
        "venues.json", [venue(1), venue(2, group_name="שני", city="יפו")], problems
    )
    assert [("group_names" in p, "disagree" in p) for p in problems] == [
        (True, False),
        (False, True),
    ]


def test_the_sample(tmp_path: Path) -> None:
    data = build_sample(tmp_path)
    rows = {v["name"]: v for v in read_static(data, "venues.json")}

    def details(name: str) -> tuple[Any, ...]:
        row = rows[name]
        return row["group_name"], row["city"], row["country"], row["opened"], row["seats"]

    bloomfield = ("אצטדיון בלומפילד", "תל אביב-יפו", "ישראל", 1932, 29400)
    assert details("אצטדיון בלומפילד") == details("בלומפילד") == bloomfield
    assert details("אסטנה ארנה") == ("אסטנה ארנה", "אסטנה", "קזחסטן", None, 30244)
    # The build hands over the year of the first official game (1976/77), before 2012.
    assert details("אצטדיון הקופסה") == ("אצטדיון הקופסה", None, None, None, 7500)
    assert details("היכל פיוניר") == ("היכל פיוניר", None, "ישראל", None, None)
    assert details("הדר יוסף") == ("הדר יוסף", "תל אביב", "ישראל", 1995, None)
    assert details("היכל נוקיה") == ("יד אליהו", None, None, None, None)  # no page
    assert rows["היכל נוקיה"]["group_id"] == rows["יד אליהו"]["group_id"]
    warned = [w for w in build.build(data).warnings if w.startswith("venue pages")]
    assert len(warned) == 2
    assert "opened in 2012" in warned[0] and warned[1].endswith(": אצטדיון שאין")
