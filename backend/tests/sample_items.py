"""The sample's collectibles (T57): the file pages the export fetches, page IDs 92001-92099. Four
have the ID of a picture we hold (`pictures.json`), so the sample site draws it (T183): the ticket
of 9 October 1976 (59485, a tall one), that of 22 August 2021 (23948), the season card's second
file (64383) and the poster of game 8254 (20746). Every number the tests expect is worked out by
hand here, from the sample's games (`tests/sample.py`).

The games used (wiki page ID, club group ID in brackets):

- football 1976/77: 8254 (205) 18-09-1976, 8255 (201) 02-10-1976, 8256 (201) 09-10-1976,
  8261 (201) 13-11-1976; 8273 (201) and 9000002 (207) both on 01-02-1977; the last game is 9000003
  on 01-03-1977. 1993/94: 8935 and 8953 (201), 8958 (205); 11-09-1993 to 19-02-1994.
  2021/22: the friendlies 23837 (206) 10-07-2021 and 23838 (199), the official 23940 (202)
  22-08-2021; 19-08-2021 to 22-08-2021 is the season's end. Clubs 205, 201, 202 have a page
  (an official game); 206 and 199 only played friendlies, so they have none.
- basketball 2011/12: 53934 (193) 01-10-2011, 53932 (187) 01-01-2012, 53944 (194) 03-03-2012,
  53942 (190) 02-05-2012; 1976/77: 52229 (192); 2025/26: 55558 (188).
- volleyball 1997/98: 38287 (215); 2022/23: 36545 (215).

Football, by file (the same picture is one item):

- tickets, no tag, the game is the one of the date in the name: `9 באוקטובר 1976` is 8256;
  `18 בספטמבר 1976` and `2 באוקטובר 1976` are one picture, so one item, games 8254 and 8255;
  `1 בפברואר 1977` has two games that day, so no game, the season of the day (1976/77);
  `10 ביולי 2021` is the friendly 23837; `22 באוגוסט 2021` is 23940; `15 ביולי 1977` has no game
  and no season holds it, only 1976/77 has the year 1977 before it: 1976/77.
  1976/77: 4 tickets, 2021/22: 2. Clubs: 201: 2 (8256, 8255), 205: 1, 202: 1.
- posters: tagged 8254 with a file date of 1976 (205); untagged `01-08-2021` (inside 2021/22);
  untagged `05-03-1930` (no season: not counted, a warning); a tag that names no game, dated
  13-11-1976 (a warning, the season of the day, 1976/77); a tag of a basketball game, dated
  20-09-1993 (a warning, 1993/94); a handball poster (left out).
  1976/77: 2, 2021/22: 1, 1993/94: 1. Club 205: 1. Three of the five files name no game.
- programmes: 25-12-1993 two pages, both tagged 8953; 11-09-1993 two pages, one tagged 8935 and one
  8953 (one booklet with two games); `תכניית משחק` (the other spelling) 18-01-1994 tagged 8958.
  1993/94: 3. Clubs: 201: 2 (each booklet once, though the second has two games of the club),
  205: 1.
- scarf: tagged 8953: 1993/94 and club 201: 1 each.
- season cards (T180): `1976-77` and `1993-94` are one picture, so one item of two seasons;
  `1950-51` is a season with no games here (not counted, a warning).

Basketball: tickets `01-10-2011` (53934) and `03-03-2012` (tagged 53942, 02-05-2012 in the
tag), the one picture of 01-01-2012 and 04-03-2012 (53932 and 53944, one item), `03-01-2012`
(no tag: the season of the date), `16-12-2025` (55558). 2011/12: 4 tickets, 2025/26: 1.
Clubs 193, 190, 187, 194, 188: 1 each. Posters: a tag of 52229 on a file dated 1963 (1976/77,
club 192), and an untagged one of 1949 (no season: not counted). No programme, no scarf.
Two season cards of 2011/12, two pictures: 2011/12: 2.

Volleyball: tickets tagged 38287 (1997/98) and 36545 (2022/23); a programme of two pages dated 1998
and tagged 36545 (2022/23); an untagged poster dated 20-01-1977 (1976/77). Club 215: 2 tickets and
1 programme. 1997/98: 1 ticket; 2022/23: 1 ticket, 1 programme; 1976/77: 1 poster. One season card
of 2022/23.
"""

from pathlib import Path
from typing import Any

from tests.dataset import helpers

F_TICKET = "{{תיוג כרטיס משחק}}"
F_POSTER = "{{תיוג כרזת כדורגל}}"


def _game(sport: str, text: str) -> str:
    return f"{sport}:{text}"


def _row(page_id: int, name: str, text: str, sha1: str | None = None) -> dict[str, Any]:
    return {
        "_pageID": page_id,
        "_pageName": f"קובץ:{name}",
        "wikitext": text,
        "sha1": sha1 or f"sha{page_id}",
    }


def _tag(template: str, game: str) -> str:
    return "{{" + template + "|משחק=" + game + "}}"


G_8254 = _game("משחק", "18-09-1976 מכבי חיפה נגד מכבי תל אביב - ליגה לאומית")
G_8953 = _game("משחק", '25-12-1993 מכבי תל אביב נגד בית"ר ירושלים - ליגה לאומית')
G_8935 = _game("משחק", '11-09-1993 בית"ר ירושלים נגד מכבי תל אביב - ליגה לאומית')
G_8958 = _game("משחק", "18-01-1994 מכבי חיפה נגד מכבי תל אביב - גביע הטוטו")
G_52229 = _game("כדורסל", "01-11-1976 מכבי תל אביב נגד מכבי דרום תל אביב - הליגה הלאומית")


def tickets() -> list[dict[str, Any]]:
    bt = "תיוג כרטיס משחק כדורסל"
    vt = "תיוג כרטיס משחק כדורעף "
    return [
        _row(59485, "כרטיס משחק 9 באוקטובר 1976.jpg", F_TICKET),
        _row(92002, "כרטיס משחק 18 בספטמבר 1976.jpg", F_TICKET, "one-picture"),
        _row(92003, "כרטיס משחק 2 באוקטובר 1976.jpg", F_TICKET, "one-picture"),
        _row(92004, "כרטיס משחק 1 בפברואר 1977.jpg", F_TICKET),
        _row(92005, "כרטיס משחק 10 ביולי 2021.jpg", F_TICKET),
        _row(23948, "כרטיס משחק 22 באוגוסט 2021.jpg", F_TICKET),
        _row(92007, "כרטיס משחק 15 ביולי 1977.jpg", F_TICKET),
        _row(
            92011,
            "כרטיס משחק כדורסל 01-10-2011.jpg",
            _tag(bt, _game("כדורסל", "01-10-2011 נובו מסטו נגד מכבי תל אביב - הליגה האדריאטית")),
        ),
        _row(
            92012,
            "כרטיס משחק כדורסל 03-03-2012.jpg",
            _tag(bt, _game("כדורסל", "02-05-2012 מכבי תל אביב נגד מ.כ הבקעה - ליגת העל")),
        ),
        _row(
            92013,
            "כרטיס משחק כדורסל 01-01-2012.jpg",
            _tag(bt, _game("כדורסל", "01-01-2012 מכבי תל אביב נגד גלבוע גליל - ליגת העל")),
            "two-games",
        ),
        _row(
            92014,
            "כרטיס משחק כדורסל 04-03-2012.jpg",
            _tag(bt, _game("כדורסל", "03-03-2012 צדביטה נגד מכבי תל אביב - הליגה האדריאטית")),
            "two-games",
        ),
        _row(92015, "כרטיס משחק כדורסל 03-01-2012.jpg", "{{" + bt + "}}"),
        _row(
            92016,
            "כרטיס משחק כדורסל 16-12-2025.jpg",
            _tag(bt, _game("כדורסל", "16-12-2025 דובאי נגד מכבי תל אביב - יורוליג")),
        ),
        _row(
            92021,
            "כרטיס משחק כדורעף 25-03-1998.jpg",
            _tag(vt, _game("כדורעף", "25-03-1998 מכבי תל אביב נגד הפועל מטה אשר - גביע המדינה")),
        ),
        _row(
            92022,
            "כרטיס משחק כדורעף 19-04-2023.jpg",
            "== תקציר ==\n"
            + _tag(vt, _game("כדורעף", "19-04-2023 מכבי תל אביב נגד הפועל מטה אשר/עכו - ליגת העל")),
        ),
    ]


def posters() -> list[dict[str, Any]]:
    tag = "תיוג כרזת כדורגל"
    return [
        _row(20746, "כרזת משחק כדורגל 20-08-1976.jpg", _tag(tag, G_8254)),
        _row(92032, "כרזת משחק כדורגל 01-08-2021.jpg", F_POSTER),
        _row(92033, "כרזת משחק כדורגל 05-03-1930.jpg", F_POSTER),
        _row(
            92034,
            "כרזת משחק כדורגל 13-11-1976.jpg",
            _tag(tag, _game("משחק", "13-11-1976 מכבי תל אביב נגד קבוצה שאינה קיימת - ליגה לאומית")),
        ),
        _row(92035, "כרזת משחק כדורגל 20-09-1993.jpg", _tag(tag, G_52229)),
        _row(92036, "כרזת משחק כדוריד 01-01-2000.jpg", "{{תיוג כרזת כדוריד}}"),
        _row(92041, "כרזת משחק כדורסל 01-11-1963.jpg", _tag("תיוג כרזת כדורסל", G_52229)),
        _row(92042, "כרזת משחק כדורסל 03-05-1949.jpg", "{{תיוג כרזת כדורסל}}"),
        _row(92051, "כרזת משחק כדורעף 20-01-1977.jpg", "{{תיוג כרזת כדורעף}}"),
    ]


def programs() -> list[dict[str, Any]]:
    tag = "תיוג תוכניית משחק"
    return [
        _row(92061, "תוכניית משחק 11-09-1993 - חלק 1.jpg", _tag(tag, G_8935)),
        _row(92062, "תוכניית משחק 11-09-1993 - חלק 2.jpg", _tag(tag, G_8953)),
        _row(92063, "תוכניית משחק 25-12-1993 - יהוד החדשה בית - חלק-1.jpg", _tag(tag, G_8953)),
        _row(
            92064,
            "תוכניית משחק 25-12-1993 - יהוד החדשה בית - חלק-2.jpg",
            "== תקציר ==\n" + _tag(tag, G_8953),
        ),
        _row(92065, "תכניית משחק 18-01-1994 - מכבי חיפה - חלק-1.jpg", _tag(tag, G_8958)),
        *(
            _row(
                92070 + page,
                f"תוכניית משחק כדורעף הפועל מטה אשר 25.03.1998 (עמ' {page}).jpg",
                "{{תיוג מדיה ממשחק\n|ענף=כדורעף\n|משחק="
                + _game("כדורעף", "19-04-2023 מכבי תל אביב נגד הפועל מטה אשר/עכו - ליגת העל")
                + "|סוג=תוכנייה}}",
            )
            for page in (1, 2)
        ),
    ]


def scarves() -> list[dict[str, Any]]:
    return [
        _row(
            92081,
            "צעיף משחק 25-12-1993 יובנטוס.png",
            "{{צעיפים/תיוג\n|משחק=" + G_8953 + "|עונה=1993/94\n\n}}",
        )
    ]


def season_cards() -> list[dict[str, Any]]:
    return [
        _row(92091, "מנוי 1976-77.jpg", "== תקציר ==\n[[קטגוריה:מנויים]]", "one-card"),
        _row(64383, "מנוי 1993-94.jpg", "[[קטגוריה:מנויים]]", "one-card"),
        _row(92093, "מנוי 1950-51.jpg", "[[קטגוריה:מנויים]]"),
        _row(92094, "מנוי כדורסל עונת 2011-12 יציע מזרחי.jpg", ""),
        _row(92095, "מנוי כדורסל עונת 2011-12 יציע צפוני.jpg", ""),
        _row(92096, "מנוי כדורעף עונת 2022-23.jpg", "[[קטגוריה: מנויי כדורעף]]"),
    ]


def add_items(data: Path) -> None:
    for kind, rows in (
        ("ticket", tickets()),
        ("poster", posters()),
        ("program", programs()),
        ("scarf", scarves()),
        ("season_card", season_cards()),
    ):
        helpers.add_raw_file(data, f"items/{kind}.json", "items", None, rows)
