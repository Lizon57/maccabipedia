"""The collectibles of the build (T57): one case per rule, with invented games and files, and the
sample's items against the table worked out by hand in `tests/sample_items.py`."""

import json
from datetime import date
from pathlib import Path
from typing import Any

import pytest

from maccabipedia.dataset import validate_items
from maccabipedia.dataset.tables import items
from maccabipedia.dataset.tables.game_rows import DecodedGame
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Item, ItemFile
from tests import sample_items


def game(page_id: int, day: str, season: str, name: str = "") -> DecodedGame:
    return DecodedGame(
        page_id=page_id,
        page_name=name or f"משחק:{page_id}",
        season_label=season,
        played_on=date.fromisoformat(day),
        kickoff=None,
        competition_name="ליגה",
        fixture=None,
        opponent_name="x",
        home_away=None,
        venue_name=None,
        crowd=None,
        score_maccabi=None,
        score_opponent=None,
        penalties=None,
        awarded=None,
        awarded_maccabi=None,
        awarded_opponent=None,
        result_opt=None,
    )


def file_row(page_id: int, name: str, text: str = "", sha1: str | None = "") -> dict[str, Any]:
    return {
        "_pageID": page_id,
        "_pageName": f"קובץ:{name}",
        "wikitext": text,
        "sha1": f"sha{page_id}" if sha1 == "" else sha1,
    }


G1 = 'משחק:01-09-2001 בית"ר ירושלים נגד מכבי תל אביב'
GAMES = {
    Sport.FOOTBALL: [
        game(1, "2001-09-01", "2001/02", 'משחק:01-09-2001 בית"ר ירושלים נגד מכבי תל אביב'),
        game(2, "2002-05-01", "2001/02"),  # named `משחק:2`
        game(3, "2002-09-10", "2002/03"),
        game(4, "2002-09-10", "2002/03"),
    ],
    Sport.BASKETBALL: [game(5, "2002-01-05", "2001/02", "כדורסל:05-01-2002 ג נגד מכבי תל אביב")],
}


def collect(kind: str, rows: list[dict[str, Any]]) -> tuple[items.ItemParts, list[str]]:
    problems: list[str] = []
    return items.collect({kind: rows}, GAMES, problems), problems


def found(parts: items.ItemParts, sport: Sport = Sport.FOOTBALL) -> list[tuple[Any, ...]]:
    return [(i.kind, i.seasons, i.game_pages, [f[0] for f in i.files]) for i in parts.items[sport]]


# --- the date in a name ----------------------------------------------------------------------


@pytest.mark.parametrize(
    ("name", "expected"),
    [
        ("כרטיס משחק 17 באפריל 2005.jpg", date(2005, 4, 17)),
        ("כרזת משחק כדורגל 09-11-1936.jpg", date(1936, 11, 9)),
        ("תוכניית משחק כדורעף תומיס 01.03.2012 (עמ' 6).jpg", date(2012, 3, 1)),
        ("תוכניית משחק בואבישטה 03.10.02.png", date(1902, 10, 3)),  # two digits: the 1900s
        ("כרטיס משחק 31-02-2001.jpg", None),  # no such day
        ("כרטיס משחק 3 בשבט 2001.jpg", None),  # not a month
        ("כרטיס משחק.jpg", None),
    ],
)
def test_the_date_is_read_from_the_name(name: str, expected: date | None) -> None:
    assert items.item_date(name) == expected


# --- a tag, the date, and what beats what ----------------------------------------------------


def test_a_tag_finds_the_game_whatever_the_quotes_and_the_date_in_the_name_says() -> None:
    tag = "{{תיוג כרזת כדורגל|משחק=משחק:01-09-2001 בית״ר ירושלים נגד מכבי תל אביב}}"  # gershayim
    row = file_row(10, "כרזת משחק כדורגל 01-01-1990.jpg", tag)
    parts, problems = collect("poster", [row])
    assert found(parts) == [("poster", ("2001/02",), (1,), [10])]  # the tag beats 1990
    assert parts.warnings == [] and problems == []


def test_a_file_with_no_game_takes_the_season_of_its_date_and_is_counted_in_a_line() -> None:
    parts, _ = collect("poster", [file_row(10, "כרזת משחק כדורגל 05-12-2001.jpg", "{{תיוג}}")])
    assert found(parts) == [("poster", ("2001/02",), (), [10])]
    assert parts.warnings == [
        "items: football poster: 1 of 1 files name no game, counted for their season only"
    ]


def test_a_football_ticket_has_the_one_game_of_its_date_two_games_or_none_leave_it_without() -> (
    None
):
    rows = [
        file_row(10, "כרטיס משחק 1 בספטמבר 2001.jpg", "{{תיוג כרטיס משחק}}"),
        file_row(11, "כרטיס משחק 10 בספטמבר 2002.jpg", "{{תיוג כרטיס משחק}}"),  # games 3 and 4
        file_row(12, "כרטיס משחק 2 בספטמבר 2001.jpg", "{{תיוג כרטיס משחק}}"),  # no game that day
    ]
    parts, _ = collect("ticket", rows)
    assert found(parts) == [
        ("ticket", ("2001/02",), (1,), [10]),
        ("ticket", ("2002/03",), (), [11]),  # two games, both of one season
        ("ticket", ("2001/02",), (), [12]),
    ]


def test_a_poster_is_never_matched_to_a_game_by_its_date() -> None:
    parts, _ = collect("poster", [file_row(10, "כרזת משחק כדורגל 01-09-2001.jpg", "{{תיוג}}")])
    assert found(parts) == [("poster", ("2001/02",), (), [10])]  # a game that day, not asked


def test_an_untagged_basketball_ticket_is_not_matched_by_date_either() -> None:
    parts, _ = collect("ticket", [file_row(10, "כרטיס משחק כדורסל 05-01-2002.jpg", "{{תיוג}}")])
    assert found(parts, Sport.BASKETBALL) == [("ticket", ("2001/02",), (), [10])]


def test_a_tag_of_another_sport_or_of_no_game_is_a_warning_and_the_date_decides() -> None:
    rows = [
        file_row(
            10,
            "כרזת משחק כדורגל 05-12-2001.jpg",
            "{{תיוג|משחק=כדורסל:05-01-2002 ג נגד מכבי תל אביב}}",
        ),
        file_row(11, "כרזת משחק כדורגל 06-12-2001.jpg", "{{תיוג|משחק=משחק:אין כזה}}"),
    ]
    parts, _ = collect("poster", rows)
    assert found(parts) == [
        ("poster", ("2001/02",), (), [10]),
        ("poster", ("2001/02",), (), [11]),
    ]
    assert parts.warnings[:2] == [
        "10: קובץ:כרזת משחק כדורגל 05-12-2001.jpg: the tag names a basketball game",
        "11: קובץ:כרזת משחק כדורגל 06-12-2001.jpg: the tag names no game of ours",
    ]


def test_a_file_with_no_game_and_no_season_is_not_counted_and_named() -> None:
    rows = [
        file_row(10, "כרזת משחק כדורגל 05-03-1930.jpg"),  # before every season
        file_row(11, "כרזת משחק כדורגל ללא תאריך.jpg"),
    ]
    parts, _ = collect("poster", rows)
    assert found(parts) == []
    assert parts.warnings == [
        "10: קובץ:כרזת משחק כדורגל 05-03-1930.jpg: no game, and no season has the date 1930-03-05: "
        "not counted",
        "11: קובץ:כרזת משחק כדורגל ללא תאריך.jpg: no game, and no date in the name: not counted",
    ]


def test_the_tags_of_a_comment_are_not_read() -> None:
    row = file_row(10, "כרזת משחק כדורגל 05-12-2001.jpg", "<!-- {{תיוג|משחק=משחק:1}} -->")
    assert found(collect("poster", [row])[0]) == [("poster", ("2001/02",), (), [10])]


def test_a_file_page_with_an_unclosed_template_is_a_warning() -> None:
    row = file_row(10, "כרזת משחק כדורגל 05-12-2001.jpg", "{{תיוג|הערה=[[א|משחק=משחק:2}}")
    parts, problems = collect("poster", [row])
    assert not problems
    assert (
        "10: קובץ:כרזת משחק כדורגל 05-12-2001.jpg: an unclosed template, nothing from it on is read"
        in parts.warnings
    )


def test_the_kinds_own_tag_wins_over_the_media_tag_which_is_the_fallback() -> None:
    both = (
        "{{תיוג תוכניית משחק\n|משחק=משחק:A\n}}\n{{תיוג שחקנים\n|שחקן1=x\n}}\n"
        "{{תיוג מדיה ממשחק\n|משחק=משחק:B\n}}"
    )
    assert items.tag_games(both) == ["משחק:A"]
    assert items.tag_games("{{תיוג מדיה ממשחק\n|משחק=משחק:B\n}}") == ["משחק:B"]
    assert items.tag_games("{{תיוג מדיה ממשחק|משחק=משחק:B}}{{תיוג תוכניית משחק|משחק=משחק:A}}") == [
        "משחק:A"
    ]
    assert items.tag_games("{{תיוג שחקנים|שחקן1=x}}") == []


# --- booklets and pictures -------------------------------------------------------------------


def test_the_pages_of_a_programme_are_one_item_with_the_tags_joined() -> None:
    rows = [
        file_row(10, "תוכניית משחק 01-09-2001 - חלק 1.jpg", "{{תיוג|משחק=" + G1 + "}}"),
        file_row(11, "תוכניית משחק 01-09-2001 - חלק 2.jpg", "{{תיוג|משחק=משחק:2}}"),
        file_row(12, "תכניית משחק 01-09-2001 - חלק 3.jpg", ""),  # no tag: still a page of it
        file_row(13, "תוכניית משחק 10-09-2002 - חלק 1.jpg", "{{תיוג|משחק=משחק:3}}"),
        file_row(14, "תוכניית משחק ללא תאריך.jpg", "{{תיוג|משחק=משחק:3}}"),  # a page of its own
    ]
    parts, _ = collect("program", rows)
    assert found(parts) == [
        ("program", ("2001/02",), (1, 2), [10, 11, 12]),
        ("program", ("2002/03",), (3,), [13]),
        ("program", ("2002/03",), (3,), [14]),
    ]


def test_a_tag_repeated_on_every_page_of_a_booklet_is_one_warning() -> None:
    rows = [
        file_row(10, "תוכניית משחק 05-12-2001 - חלק 1.jpg", "{{תיוג|משחק=משחק:אין כזה}}"),
        file_row(11, "תוכניית משחק 05-12-2001 - חלק 2.jpg", "{{תיוג|משחק=משחק:אין כזה}}"),
    ]
    parts, _ = collect("program", rows)
    assert len([w for w in parts.warnings if "names no game" in w]) == 1


def test_the_same_picture_in_one_sport_and_kind_is_one_item_with_every_game() -> None:
    rows = [
        file_row(10, "כרטיס משחק 1 בספטמבר 2001.jpg", sha1="same"),
        file_row(11, "כרטיס משחק 1 במאי 2002.jpg", sha1="same"),
        file_row(12, "כרטיס משחק 1 בספטמבר 2001 ב.jpg", sha1=None),  # no sha: never merged
    ]
    parts, _ = collect("ticket", rows)
    # 1 September 2001 is game 1; 1 May 2002 is game 2, both of 2001/02
    assert found(parts) == [
        ("ticket", ("2001/02",), (1, 2), [10, 11]),
        ("ticket", ("2001/02",), (1,), [12]),
    ]


def test_a_picture_shared_by_two_seasons_is_one_item_of_both() -> None:
    rows = [
        file_row(10, "כרטיס משחק 1 בספטמבר 2001.jpg", sha1="same"),
        file_row(11, "כרטיס משחק 10 בספטמבר 2002.jpg", sha1="same"),  # two games: no game, 2002/03
    ]
    parts, _ = collect("ticket", rows)
    assert found(parts) == [("ticket", ("2001/02", "2002/03"), (1,), [10, 11])]


def test_handball_is_left_out_with_a_line_and_a_kind_with_no_file_gives_nothing() -> None:
    parts, _ = collect("poster", [file_row(10, "כרזת משחק כדוריד 05-12-2001.jpg")])
    assert all(not rows for rows in parts.items.values())
    assert parts.warnings == ["items: 1 handball poster file(s) left out"]
    assert items.collect({}, GAMES, []).items == {s: [] for s in Sport}


def test_a_row_that_is_no_file_page_is_a_problem_and_left_out() -> None:
    rows = [
        {"_pageID": 10, "_pageName": "כרזת משחק", "wikitext": "", "sha1": None},  # no `קובץ:`
        {"_pageID": 11, "_pageName": "קובץ:כרזת משחק", "wikitext": None, "sha1": None},
        file_row(12, "כרזת משחק כדורגל 05-12-2001.jpg"),
        file_row(12, "כרזת משחק כדורגל 06-12-2001.jpg"),  # the page ID twice
    ]
    parts, problems = collect("poster", rows)
    assert len(problems) == 3 and problems[2] == "12: poster: _pageID appears twice"
    assert found(parts) == [("poster", ("2001/02",), (), [12])]


# --- season cards (T180) ---------------------------------------------------------------------


@pytest.mark.parametrize(
    ("name", "expected"),
    [
        ("מנוי 1988-89.jpg", "1988/89"),
        ("מנוי כדורעף עונת 1999-00.jpg", "1999/00"),
        ("מנוי כדורסל עונת 2011-12 יציע מזרחי 2.jpg", "2011/12"),
        ("מנוי 2011-12-01.jpg", None),  # a date, not a season
        ("מנוי לכל החיים.jpg", None),
    ],
)
def test_the_season_of_a_card_is_read_from_its_name(name: str, expected: str | None) -> None:
    assert items.season_in_name(name) == expected


def test_a_season_has_all_its_cards_and_one_picture_of_two_seasons_is_one_card() -> None:
    rows = [
        file_row(10, "מנוי כדורסל עונת 2001-02 יציע א.jpg"),
        file_row(11, "מנוי כדורסל עונת 2001-02 יציע ב.jpg"),
        file_row(12, "מנוי 2001-02.jpg", sha1="same"),
        file_row(13, "מנוי 2002-03.jpg", sha1="same"),
    ]
    parts, problems = collect("season_card", rows)
    assert found(parts, Sport.BASKETBALL) == [
        ("season_card", ("2001/02",), (), [10]),
        ("season_card", ("2001/02",), (), [11]),
    ]
    assert found(parts) == [("season_card", ("2001/02", "2002/03"), (), [12, 13])]
    assert parts.warnings == [] and problems == []  # a card never has a game: no line about it


def test_a_card_with_no_season_of_ours_is_told_and_not_counted() -> None:
    rows = [file_row(10, "מנוי ישן.jpg"), file_row(11, "מנוי 1950-51.jpg")]
    parts, _ = collect("season_card", rows)
    assert found(parts) == []
    assert parts.warnings == [
        "10: קובץ:מנוי ישן.jpg: no season in the name: not counted",
        "11: קובץ:מנוי 1950-51.jpg: no games in 1950/51: not counted",
    ]


def test_an_item_keeps_the_date_of_its_first_file() -> None:
    rows = [
        file_row(11, "כרטיס משחק 10 בספטמבר 2002.jpg", sha1="same"),
        file_row(10, "כרטיס משחק 2 בספטמבר 2001.jpg", sha1="same"),
    ]
    parts, _ = collect("ticket", rows)
    assert [item.day for item in parts.items[Sport.FOOTBALL]] == [date(2001, 9, 2)]
    parts, _ = collect("season_card", [file_row(12, "מנוי 2001-02.jpg")])
    assert [item.day for item in parts.items[Sport.FOOTBALL]] == [None]


# --- the sample, by the table in `tests/sample_items.py` -------------------------------------


def static_items(sample: Path, sport: str) -> list[dict[str, Any]]:
    return json.loads((sample / "static" / sport / "items.json").read_text(encoding="utf-8"))  # type: ignore[no-any-return]


def tally(sample: Path, sport: str) -> dict[tuple[str, str], int]:
    """Items per (season label, kind)."""
    seasons = {
        s["id"]: s["label"]
        for s in json.loads((sample / "static" / "seasons.json").read_text(encoding="utf-8"))
    }
    result: dict[tuple[str, str], int] = {}
    for item in static_items(sample, sport):
        for season in item["season_ids"]:
            key = (seasons[season], item["kind"])
            result[key] = result.get(key, 0) + 1
    return result


EXPECTED = {
    "football": {
        ("1976/77", "ticket"): 4,
        ("2021/22", "ticket"): 2,
        ("1976/77", "poster"): 2,
        ("2021/22", "poster"): 1,
        ("1993/94", "poster"): 1,
        ("1993/94", "program"): 3,
        ("1993/94", "scarf"): 1,
        ("1976/77", "season_card"): 1,
        ("1993/94", "season_card"): 1,
    },
    "basketball": {
        ("2011/12", "ticket"): 4,
        ("2025/26", "ticket"): 1,
        ("1976/77", "poster"): 1,
        ("2011/12", "season_card"): 2,
    },
    "volleyball": {
        ("1997/98", "ticket"): 1,
        ("2022/23", "ticket"): 1,
        ("2022/23", "program"): 1,
        ("1976/77", "poster"): 1,
        ("2022/23", "season_card"): 1,
    },
}


@pytest.mark.parametrize("sport", ["football", "basketball", "volleyball"])
def test_the_sample_items_per_season_and_kind(sample: Path, sport: str) -> None:
    assert tally(sample, sport) == EXPECTED[sport]


def test_the_sample_items_hold_every_file_once_and_none_of_the_left_out(sample: Path) -> None:
    pages = [
        file["wiki_page_id"]
        for sport in EXPECTED
        for item in static_items(sample, sport)
        for file in item["files"]
    ]
    every = [
        *sample_items.tickets(),
        *sample_items.posters(),
        *sample_items.programs(),
        *sample_items.scarves(),
        *sample_items.season_cards(),
    ]
    # the 1930 and 1949 posters (no season), the handball one, the season card of 1950/51
    left_out = {92033, 92042, 92036, 92093}
    assert len(pages) == len(set(pages)) == len(every) - len(left_out)
    assert not left_out & set(pages)


def test_an_item_row_names_its_files_and_ids(sample: Path) -> None:
    first = static_items(sample, "volleyball")[0]
    assert first["file_date"] == "1998-03-25"
    assert first["kind"] == "ticket" and first["files"] == [
        {"wiki_page_id": 92021, "wiki_page_name": "קובץ:כרטיס משחק כדורעף 25-03-1998.jpg"}
    ]
    assert Item.model_validate_json(json.dumps(first)).files == [
        ItemFile(wiki_page_id=92021, wiki_page_name="קובץ:כרטיס משחק כדורעף 25-03-1998.jpg")
    ]


# --- the rules every items file obeys --------------------------------------------------------


def item(**changes: Any) -> Item:
    base: dict[str, Any] = {
        "kind": "ticket",
        "season_ids": [1],
        "game_ids": [10],
        "file_date": None,
        "files": [{"wiki_page_id": 5, "wiki_page_name": "קובץ:כרטיס משחק 1.jpg"}],
    }
    return Item.model_validate({**base, **changes})


def problems_of(*rows: Item) -> list[str]:
    problems: list[str] = []
    validate_items.check("football/items.json", rows, {1, 2}, {10: 1, 11: 2}, problems)
    return problems


def test_a_good_items_file_has_no_problem() -> None:
    assert (
        problems_of(
            item(),
            item(
                game_ids=[10, 11],
                season_ids=[1, 2],
                files=[{"wiki_page_id": 6, "wiki_page_name": "קובץ:כרטיס משחק 2.jpg"}],
            ),
        )
        == []
    )


def test_the_check_names_each_broken_rule() -> None:
    assert problems_of(item(), item()) == [
        "football/items.json: file page 5 is in 2 items",
    ]
    assert any("no season" in p for p in problems_of(item(season_ids=[], game_ids=[])))
    assert any(
        "season 9 does not exist" in p for p in problems_of(item(season_ids=[9], game_ids=[]))
    )
    assert any("game 99 does not exist" in p for p in problems_of(item(game_ids=[99])))
    assert any("season of game 11 is not among" in p for p in problems_of(item(game_ids=[10, 11])))
    assert any(
        "not sorted and distinct" in p for p in problems_of(item(season_ids=[2, 1], game_ids=[]))
    )
    assert any("no file" in p for p in problems_of(item(files=[])))
    wrong = item(kind="scarf", files=[{"wiki_page_id": 1, "wiki_page_name": "קובץ:צעיף"}])
    assert any("not sorted by kind" in p for p in problems_of(wrong, item()))
