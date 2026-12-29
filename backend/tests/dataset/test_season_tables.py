"""The season tables of the build (T78): one case per trap of the wiki's template pages.

Every table here is invented; the real ones are only read by `tests/test_real_data.py`.
"""

from collections.abc import Mapping

import pytest

from maccabipedia.corrections.same_club import SAME_CLUB
from maccabipedia.dataset.tables import season_table_page as page_text
from maccabipedia.dataset.tables import season_tables as st
from maccabipedia.dataset.tables.common import Lookup
from maccabipedia.dataset.tables.competitions import CompetitionDraft
from maccabipedia.dataset.tables.teams import TeamDraft
from maccabipedia.domain.enums import Sport
from maccabipedia.text.names import match_key

FOOTBALL = "טבלת ליגת כדורגל"
BASKETBALL = "טבלת כדורסל"
VOLLEYBALL = "טבלת ליגת כדורעף"
MACCABI = "מכבי תל אביב"


def call(renderer: str, table: str, **named: str) -> str:
    parameters = "".join(f"\n|{key}={value}" for key, value in named.items())
    return "{{" + renderer + parameters + "\n|טבלה=" + table + "\n}}"


def parse(text: str) -> tuple[page_text.ParsedPage | None, list[str]]:
    warnings: list[str] = []
    return page_text.parse_page(7, "תבנית:טבלה", text, warnings.append), warnings


def rows_of(renderer: str, table: str, **named: str) -> list[page_text.RowDraft]:
    page, _ = parse(call(renderer, table, עונה="2000/01", מפעל="x", **named))
    assert page is not None
    return list(page.rows)


# --- the rows ---------------------------------------------------------------------------------


def test_a_football_row_is_the_name_and_seven_numbers() -> None:
    (row,) = rows_of(FOOTBALL, "מכבי תל אביב^10^6^2^2^20^9^20")
    assert row.name == MACCABI
    assert dict(row.values) == {
        "played": 10,
        "won": 6,
        "drawn": 2,
        "lost": 2,
        "scored": 20,
        "conceded": 9,
        "points": 20,
    }


def test_rows_are_split_by_commas_with_blank_pieces_and_a_leading_comma_dropped() -> None:
    rows = rows_of(FOOTBALL, ",\nא^1^1^0^0^2^0^3,\nב^1^0^0^1^0^2^0,\n")
    assert [row.name for row in rows] == ["א", "ב"]


def test_a_team_that_withdrew_has_its_name_only_or_a_dash_or_a_blank_in_every_cell() -> None:
    rows = rows_of(FOOTBALL, "א,\nב^-^-^-^-^-^-^-,\nג^^^^^^^")
    assert all(value is None for row in rows for value in row.values.values())
    assert [row.name for row in rows] == ["א", "ב", "ג"]


def test_one_more_field_than_the_sport_has_is_dropped() -> None:
    (row,) = rows_of(FOOTBALL, "הפועל פתח תקווה^26^13^4^9^55^30^30^30")
    assert row.values["points"] == 30 and row.values["played"] == 26


def test_a_row_with_another_number_of_fields_is_refused() -> None:
    page, warnings = parse(call(FOOTBALL, "א^1^1^0^0^2^0,\nב^1^0^0^1^0^2^0", עונה="2000/01"))
    assert page is None
    assert any("'א'" in message for message in warnings)


def test_the_typo_zero_backslash_reads_as_zero_with_a_warning() -> None:
    page, warnings = parse(call(VOLLEYBALL, "א^10^5^5^^^20^20^0\\", עונה="2000/01"))
    assert page is not None and page.rows[0].values["points"] == 0
    assert warnings == ["a cell is `0\\`, read as 0"]


def test_a_cell_that_is_no_number_is_unknown_with_a_warning() -> None:
    page, warnings = parse(call(FOOTBALL, "א^1^x^0^0^2^0^3", עונה="2000/01"))
    assert page is not None and page.rows[0].values["won"] is None
    assert warnings == ["a cell is not a number: 'x', left unknown"]


def test_volleyball_blank_small_points_are_unknown_and_the_rest_is_kept() -> None:
    (row,) = rows_of(VOLLEYBALL, "מכבי תל אביב^22^18^4^^^60^22^40")
    assert row.values["scored"] is None and row.values["conceded"] is None
    assert (row.values["sets_won"], row.values["sets_lost"], row.values["points"]) == (60, 22, 40)


def test_a_signed_last_basketball_field_is_the_difference_so_the_points_are_unknown() -> None:
    rows = rows_of(
        BASKETBALL, "א^14^10^4^1059^982^+77,\nב^14^9^5^1052^989^21-,\nג^14^8^6^1000^990^10"
    )
    # one signed field decides for the whole table, also for the row that is not signed
    assert [row.values["points"] for row in rows] == [None, None, None]
    assert rows[2].values["scored"] == 1000


def test_a_basketball_table_with_a_plain_last_field_keeps_its_points() -> None:
    rows = rows_of(BASKETBALL, "א^14^10^4^1059^982^24,\nב^14^9^5^1052^989^23")
    assert [row.values["points"] for row in rows] == [24, 23]


def test_basketball_with_one_field_less_has_no_points() -> None:
    (row,) = rows_of(BASKETBALL, "ברצלונה^14^10^4^1145^1077")
    assert (row.values["played"], row.values["scored"], row.values["points"]) == (14, 1145, None)


def test_basketball_with_one_field_less_and_a_signed_last_one_is_the_1993_layout() -> None:
    rows = rows_of(BASKETBALL, "מכבי תל אביב^5^1^475^422^+53,\nב^3^3^487^469^+18")
    first = rows[0].values
    assert first["played"] is None and first["points"] is None
    assert (first["won"], first["lost"], first["scored"], first["conceded"]) == (5, 1, 475, 422)


def test_a_basketball_extra_field_is_dropped_and_the_points_stay() -> None:
    (row,) = rows_of(BASKETBALL, "קנור בולוניה^14^10^4^1229^1148^24^81")
    assert row.values["points"] == 24


# --- the rest of the page ---------------------------------------------------------------------


def test_the_european_football_pages_wrap_the_call_in_a_switch() -> None:
    inner = call(FOOTBALL, "מכבי תל אביב^6^2^1^3^7^9^7", עונה="2016/17", מפעל="הליגה האירופית")
    page, _ = parse(
        "{{#switch: {{{1|}}}\n|כותרת=הליגה האירופית - בית ד'\n|#default=" + inner + "\n}}"
    )
    assert page is not None and page.season == "2016/17" and page.sport is Sport.FOOTBALL


@pytest.mark.parametrize(
    "text",
    [
        "<!-- בשנה זו לא התקיימה ליגה -->",
        "<includeonly>{{#תנאי: {{{טבלה|}}} |x}}</includeonly>",
        "{{" + FOOTBALL + "\n|עונה=2000/01\n|טבלה=\n}}",
    ],
)
def test_a_page_with_no_table_is_no_table_and_says_nothing(text: str) -> None:
    page, warnings = parse(text)
    assert page is None and not warnings


@pytest.mark.parametrize(
    ("renderer", "sport", "row"),
    [
        (FOOTBALL, Sport.FOOTBALL, "א^1^1^0^0^1^0^3"),
        (BASKETBALL, Sport.BASKETBALL, "א^1^1^0^1^0^2"),
        (VOLLEYBALL, Sport.VOLLEYBALL, "א^1^1^0^1^0^1^0^3"),
    ],
)
def test_the_renderer_names_the_sport(renderer: str, sport: Sport, row: str) -> None:
    page, _ = parse(call(renderer, row, עונה="2000/01"))
    assert page is not None and page.sport is sport


@pytest.mark.parametrize(
    ("title", "competition", "stage"),
    [
        ("טבלת הליגה", "ליגת העל", None),
        ("טבלת ליגה", "ליגת העל", None),
        ("טבלת יורוליג", "יורוליג", None),
        ("טבלת יורוליג (טופ 16)", "יורוליג", "טופ 16"),
        ("טבלת יורוליג (בתים)", "יורוליג", "שלב הבתים"),
        ("גביע אירופה לאלופות (בית הגמר)", "גביע אירופה לאלופות", "בית הגמר"),
        ("הליגה האירופית - בית ד'", "הליגה האירופית", "בית ד'"),
        ("הליגה האירופית - שלב הליגה", "הליגה האירופית", "שלב הליגה"),
        (
            "פיבא יורוליג (שלב מוקדמות שני - בית ה')",
            "פיבא יורוליג",
            "שלב מוקדמות שני, בית ה'",
        ),
        ("טבלת ליגת החירום", "ליגת החירום", None),
        (None, "ליגת העל", None),
    ],
)
def test_the_stage_is_the_title_without_the_competition_brackets_and_table_word(
    title: str | None, competition: str, stage: str | None
) -> None:
    assert page_text.stage_of(title, competition) == stage


def test_the_notes_are_split_by_line_star_and_caret_and_links_become_text() -> None:
    notes = page_text.parse_notes(
        "<nowiki> </nowiki>\n* [[כדורעף: הפועל ירושלים|הפועל ירושלים]] נשרה."
        "\n*שורה שנייה^שלישית\n\n"
    )
    assert notes == ("הפועל ירושלים נשרה.", "שורה שנייה", "שלישית")
    assert page_text.parse_notes(None) == ()


def test_playoffs_have_their_name_and_start_and_a_blank_name_is_the_plain_playoff() -> None:
    page, warnings = parse(
        call(
            FOOTBALL,
            ",".join(f"{c}^1^1^0^0^1^0^3" for c in "אבגדהוזחט"),
            עונה="2000/01",
            פלייאופים="^0, פליי-אין^6,עליון^x",
        )
    )
    assert page is not None
    assert st._group_names(page, warnings.append) == (
        (0, "playoff", "פלייאוף"),
        (6, "play_in", "פליי-אין"),
    )
    assert any("no starting row" in message for message in warnings)


def test_a_playoff_that_starts_below_the_table_is_left_out_with_a_warning() -> None:
    page, _ = parse(call(FOOTBALL, "א^1^1^0^0^1^0^3", עונה="2000/01", פלייאופים="עליון^5"))
    assert page is not None
    warnings: list[str] = []
    assert st._group_names(page, warnings.append) == ()
    assert warnings


def test_the_volleyball_page_names_its_parameters_differently() -> None:
    page, _ = parse(
        call(
            VOLLEYBALL,
            "א^1^1^0^1^0^1^0^3,\nב^1^1^0^1^0^1^0^3,\nג^1^1^0^1^0^1^0^3",
            עונה="2000/01",
            **{"קבוצות שיורדות": "2", "קבוצות למבחנים": "1"},
        )
    )
    assert page is not None and (page.relegated, page.test_teams) == (2, 1)


# --- from pages to tables ---------------------------------------------------------------------


def draft(league: bool = True, international: bool = False) -> CompetitionDraft:
    return CompetitionDraft("x", None, (league, False, international, True))


def team(name: str, label: str | None = None) -> tuple[str, TeamDraft]:
    return match_key(name), TeamDraft(name, None, None, match_key(label or name))


def collect(
    pages: Mapping[int, tuple[str, str]],
    *,
    seasons: set[str] | None = None,
    competitions: Mapping[str, CompetitionDraft] | None = None,
    played: Mapping[str, set[str]] | None = None,
    teams: Mapping[str, TeamDraft] | None = None,
    lookup: list[dict[str, object]] | None = None,
    met: Mapping[str, set[str]] | None = None,
) -> tuple[st.TableParts, list[str]]:
    """The tables of pages `{id: (name, text)}`, Maccabi's football season `2000/01` by default."""
    rows = [
        {"_pageID": i, "_pageName": name, "wikitext": text} for i, (name, text) in pages.items()
    ]
    problems: list[str] = []
    lookups = st.TableLookups(
        seasons={sport: (seasons if seasons is not None else {"2000/01"}) for sport in Sport},
        competitions={sport: competitions or {match_key("ליגת העל"): draft()} for sport in Sport},
        competition_seasons={
            sport: played or {match_key("ליגת העל"): {"2000/01"}} for sport in Sport
        },
        teams={sport: teams or dict([team("א"), team("ב")]) for sport in Sport},
        opponents={sport: Lookup(lookup or []) for sport in Sport},
        met={sport: met or {} for sport in Sport},
    )
    parts = st.collect(rows, lookups, problems)
    return parts, problems


GOOD = call(
    FOOTBALL,
    f"{MACCABI}^2^1^0^1^2^2^3,\nא^2^1^0^1^2^2^3",
    עונה="2000/01",
    מפעל="ליגת העל",
    כותרת="טבלת הליגה",
)


def test_a_good_table_becomes_a_draft_with_its_clubs() -> None:
    parts, problems = collect({1: ("תבנית:א", GOOD)})
    assert problems == [] and parts.warnings == []
    (table,) = parts.tables[Sport.FOOTBALL]
    assert (table.season_label, table.stage, table.page_id) == ("2000/01", None, 1)
    assert table.team_keys == (None, match_key("א"))  # Maccabi is no club of ours


def test_maccabi_must_be_in_the_table_exactly_once() -> None:
    twice = GOOD.replace("א^2", f"{MACCABI}^2")
    none = GOOD.replace(MACCABI, "ג")
    for text in (twice, none):
        parts, problems = collect({1: ("תבנית:א", text)})
        assert not parts.tables[Sport.FOOTBALL]
        assert len(problems) == 1 and "Maccabi" in problems[0]


def test_a_competition_the_season_does_not_have_is_refused() -> None:
    other = GOOD.replace("ליגת העל", "ליגה אחרת")
    parts, problems = collect({1: ("תבנית:א", other)})
    assert not parts.tables[Sport.FOOTBALL] and "ליגה אחרת" in problems[0]
    parts, problems = collect({1: ("תבנית:א", GOOD)}, played={match_key("ליגת העל"): {"1999/00"}})
    assert not parts.tables[Sport.FOOTBALL] and len(problems) == 1


def test_a_season_with_no_page_is_skipped_and_named() -> None:
    parts, problems = collect({1: ("תבנית:א", GOOD)}, seasons={"1999/00"})
    assert problems == [] and not parts.tables[Sport.FOOTBALL]
    assert len(parts.warnings) == 1 and "2000/01" in parts.warnings[0]


def test_the_old_copies_are_skipped_and_named_and_a_new_page_with_no_season_warns() -> None:
    nameless = call(FOOTBALL, f"{MACCABI}^1^1^0^0^1^0^3")
    parts, problems = collect({2677: ("תבנית:ישן", nameless), 9999: ("תבנית:חדש", nameless)})
    assert problems == [] and not parts.tables[Sport.FOOTBALL]
    assert "an old copy of 1931/32" in parts.warnings[0]
    assert "names no season" in parts.warnings[1]


def test_the_1935_page_is_the_one_league_of_1934_35() -> None:
    nameless = call(FOOTBALL, f"{MACCABI}^1^1^0^0^1^0^3,\nא^1^0^0^1^0^1^0")
    parts, problems = collect(
        {2683: ("תבנית:1935", nameless)},
        seasons={"1934/35"},
        played={match_key("ליגת העל"): {"1934/35"}},
    )
    assert problems == []
    (table,) = parts.tables[Sport.FOOTBALL]
    assert (table.season_label, table.competition_key) == ("1934/35", match_key("ליגת העל"))


def test_a_season_with_two_leagues_cannot_say_which_one_a_nameless_page_means() -> None:
    nameless = call(FOOTBALL, f"{MACCABI}^1^1^0^0^1^0^3")
    parts, problems = collect(
        {2683: ("תבנית:1935", nameless)},
        seasons={"1934/35"},
        competitions={match_key("א"): draft(), match_key("ב"): draft()},
        played={match_key("א"): {"1934/35"}, match_key("ב"): {"1934/35"}},
    )
    assert not parts.tables[Sport.FOOTBALL] and "no one league" in problems[0]


def test_the_tables_of_a_season_are_ordered_league_first_then_shelf_rank_then_stage() -> None:
    def euroleague(title: str, **named: str) -> str:
        return call(
            BASKETBALL,
            f"{MACCABI}^2^1^1^100^99^3,\nא^2^1^1^99^100^3",
            עונה="2000/01",
            מפעל="יורוליג",
            כותרת=title,
            **named,
        )

    league = call(
        BASKETBALL,
        f"{MACCABI}^2^1^1^100^99^3,\nא^2^1^1^99^100^3",
        עונה="2000/01",
        מפעל="ליגת העל",
        כותרת="טבלת הליגה",
    )
    competitions = {
        match_key("ליגת העל"): draft(),
        match_key("יורוליג"): draft(league=False, international=True),
    }
    parts, problems = collect(
        {
            1: ("תבנית:א", euroleague("טבלת יורוליג (טופ 16)")),
            2: ("תבנית:ב", euroleague("טבלת יורוליג (בתים)")),
            3: ("תבנית:ג", league),
        },
        competitions=competitions,
        played={match_key("ליגת העל"): {"2000/01"}, match_key("יורוליג"): {"2000/01"}},
    )
    assert problems == []
    ordered = sorted(parts.tables[Sport.BASKETBALL], key=lambda table: table.sort_key)
    assert [table.stage for table in ordered] == [None, "שלב הבתים", "טופ 16"]


def test_two_tables_of_one_season_competition_and_stage_warn() -> None:
    parts, problems = collect({1: ("תבנית:א", GOOD), 2: ("תבנית:ב", GOOD)})
    assert problems == [] and len(parts.tables[Sport.FOOTBALL]) == 2
    assert any("2 tables" in warning for warning in parts.warnings)


def test_a_table_that_does_not_add_up_warns_once_and_keeps_the_wikis_numbers() -> None:
    off = call(
        FOOTBALL,
        f"{MACCABI}^9^1^0^1^2^2^3,\nא^9^1^0^1^2^2^3,\nב^2^1^0^1^2^2^3",
        עונה="2000/01",
        מפעל="ליגת העל",
    )
    parts, problems = collect({1: ("תבנית:א", off)})
    assert problems == []
    assert len(parts.warnings) == 1 and "2 team(s) do not add up" in parts.warnings[0]
    assert parts.tables[Sport.FOOTBALL][0].rows[0].values["played"] == 9


def test_a_name_we_never_met_is_matched_through_the_lookup_to_a_club_we_did() -> None:
    teams = dict([team("הפועל יהוד", "הפועל יהוד"), team("ב")])
    lookup: list[dict[str, object]] = [
        {"OriginalName": "יהוד החדשה", "CanonicalName": "הפועל יהוד"},
        {"OriginalName": "אחרת", "CanonicalName": "קבוצה שלא פגשנו"},
    ]
    text = call(
        FOOTBALL,
        ",\n".join(f"{name}^2^1^0^1^2^2^3" for name in (MACCABI, "יהוד החדשה", "אחרת", "ב")),
        עונה="2000/01",
        מפעל="ליגת העל",
    )
    parts, _ = collect({1: ("תבנית:א", text)}, teams=teams, lookup=lookup)
    (table,) = parts.tables[Sport.FOOTBALL]
    assert table.team_keys == (None, match_key("הפועל יהוד"), None, match_key("ב"))
    assert st.unmatched_names(parts) == (1, 1)


# --- the hand-kept spellings (T82) ------------------------------------------------------------


@pytest.mark.parametrize(
    ("ours", "teams", "met", "expected"),
    [
        (("ג", "ד"), ("ג", "ד"), {"ד"}, "ד"),  # of several names, the one met this season
        (("ג",), ("ג",), set(), "ג"),  # a single name needs no game
        (("ג", "ד"), ("ג", "ד"), set(), None),  # several, none met
        (("ג", "ד"), ("ג", "ד"), {"ג", "ד"}, None),  # several met: the list cannot say
        (("ג",), ("ד",), set(), None),  # no opponent has the listed name
        (("ג",), ("ג", "שם"), {"ג"}, "שם"),  # the table's own name wins
    ],
)
def test_a_listed_spelling_links_to_the_club_met_that_season(
    monkeypatch: pytest.MonkeyPatch,
    ours: tuple[str, ...],
    teams: tuple[str, ...],
    met: set[str],
    expected: str | None,
) -> None:
    monkeypatch.setitem(SAME_CLUB, Sport.FOOTBALL, {"שם": ours})
    text = GOOD.replace("א^2", "שם^2")
    parts, problems = collect(
        {1: ("תבנית:א", text)},
        teams=dict([team(name) for name in teams]),
        met={"2000/01": {match_key(name) for name in met}},
    )
    assert problems == []
    (table,) = parts.tables[Sport.FOOTBALL]
    assert table.team_keys[1] == (None if expected is None else match_key(expected))


def test_a_listed_spelling_never_takes_a_club_another_row_has(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setitem(SAME_CLUB, Sport.FOOTBALL, {"שם": ("א",)})
    text = GOOD.replace("^3,", "^3,\nשם^2^1^0^1^2^2^3,")
    parts, _ = collect({1: ("תבנית:א", text)})
    (table,) = parts.tables[Sport.FOOTBALL]
    assert table.team_keys == (None, None, match_key("א"))
