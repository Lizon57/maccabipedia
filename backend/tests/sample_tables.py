"""The sample's season tables (T78): the template pages `תבנית:טבלת ...` the export fetches, six of
them, page IDs 91001-91006. Every number the tests expect is worked out by hand here.

Each table belongs to a competition the sample's season already has (no new entity), so no ID moves.

- 91001  football 1976/77 `ליגה לאומית`, 14 teams, Maccabi 7th (index 6): the window is rows 3-9
  (`הכח תל אביב` at index 13 withdrew: its name only). Playoffs `עליון` at 0 and `תחתון` at 8, one
  test team (index 11), two going down (12-13). In the window the `עליון` heading is moved to row 0
  and `תחתון` stands at row 5. 1976/77 has the league's title (`זכיה`), so the table is finished.
- 91002  football 2021/22 `הליגה האזורית`, `מיקום ראשון=26`, 7 teams, Maccabi fourth (index 3):
  place 29 and no total. 2021/22 is the newest season and holds no result of it, so it is still
  running: three teams are "below the line" (index 4-6), nothing says "went on".
- 91003  basketball 1976/77 `הליגה הלאומית`, 10 teams, Maccabi last: the window is rows 3-9; no
  headings but the two going down (8-9), at rows 5 and 6 of the window.
- 91004  basketball 1976/77 `גביע אירופה לאלופות` stage 1 (group A), 4 teams, Maccabi second, three
  that did not go on.
- 91005  basketball 1976/77 `גביע אירופה לאלופות` stage 2 (the final group), 6 teams, Maccabi first
  (the whole table: six rows).
- 91006  basketball 2025/26 `יורוליג`, 18 teams, Maccabi 12th (index 11): window rows 8-14, with the
  playoffs `^0, פליי-אין^6` (a nameless one: `פלייאוף`) and eight not going on (index 10-17). The
  `פליי-אין` heading is moved to row 0, `לא העפילו` stands at row 2. 2025/26 holds the Euroleague's
  result (`מקום 12`): finished.
- 91007  volleyball 1976/77 `הליגה הלאומית`, 6 teams, Maccabi 4th, the small points blank;
  the last team has its name only (withdrew: a dash in every cell, a row, place 6); one team
  goes down (index 5).
"""

from pathlib import Path
from typing import Any

from tests.dataset import helpers

FOOTBALL_LEAGUE = (
    ("הפועל תל אביב", 26, 20, 3, 3, 60, 20, 43),
    ('בית"ר ירושלים', 26, 18, 4, 4, 55, 25, 40),
    ("מכבי נתניה", 26, 16, 5, 5, 50, 28, 37),
    ("הפועל חיפה", 26, 14, 6, 6, 45, 30, 34),
    ("מכבי חיפה", 26, 12, 8, 6, 44, 31, 32),
    ("הפועל יהוד", 26, 11, 8, 7, 40, 33, 30),
    ("מכבי תל אביב", 26, 10, 8, 8, 38, 34, 28),
    ("הפועל כפר סבא", 26, 9, 8, 9, 35, 36, 26),
    ("מכבי פתח תקווה", 26, 8, 9, 9, 33, 36, 25),
    ("הפועל רמת גן", 26, 7, 9, 10, 30, 40, 23),
    ("שמשון תל אביב", 26, 6, 8, 12, 28, 45, 20),
    ("מכבי יפו", 26, 4, 7, 15, 22, 50, 15),
    ("הפועל באר שבע", 26, 3, 6, 17, 20, 60, 12),
)
FOOTBALL_EUROPE = (
    ("שחטאר קראגאנדי", 8, 5, 1, 2, 12, 7, 16),
    ("הירנביין", 8, 4, 2, 2, 11, 8, 14),
    ("נאק ברדה", 8, 3, 2, 3, 9, 9, 11),
    ("מכבי תל אביב", 8, 3, 2, 3, 10, 11, 11),
    ("ליאון", 8, 2, 2, 4, 7, 10, 8),
    ("אלפא", 8, 1, 3, 4, 6, 11, 6),
    ("בטא", 8, 1, 1, 6, 4, 13, 4),
)
BASKETBALL_LEAGUE = (
    ("הפועל תל אביב", 18, 16, 2, 1500, 1200, 34),
    ("אליצור תל אביב", 18, 14, 4, 1450, 1250, 32),
    ("ביתר ירושלים", 18, 12, 6, 1400, 1300, 30),
    ("הפועל חולון", 18, 11, 7, 1380, 1310, 29),
    ("הפועל גלבוע", 18, 9, 9, 1300, 1290, 27),
    ("מכבי רמת גן", 18, 7, 11, 1250, 1320, 25),
    ("הפועל חיפה", 18, 6, 12, 1200, 1350, 24),
    ("מכבי דרום תל אביב", 18, 4, 14, 1150, 1400, 22),
    ("הפועל ירושלים", 18, 3, 15, 1100, 1450, 21),
    ("מכבי תל אביב", 18, 2, 16, 1050, 1500, 20),
)
BASKETBALL_GROUP = (
    ('צסק"א מוסקבה', 6, 5, 1, 520, 450, 11),
    ("מכבי תל אביב", 6, 4, 2, 510, 470, 10),
    ("מובילג'ירג'י וארזה", 6, 2, 4, 480, 500, 8),
    ("בל מלכן", 6, 1, 5, 440, 530, 7),
)
BASKETBALL_FINAL = (
    ("מכבי תל אביב", 10, 8, 2, 800, 700, 18),
    ("ריאל מדריד", 10, 7, 3, 790, 710, 17),
    ("ברצלונה", 10, 6, 4, 760, 720, 16),
    ("אולימפיאקוס", 10, 5, 5, 740, 730, 15),
    ("פנאתינייקוס", 10, 3, 7, 700, 760, 13),
    ("זלגיריס", 10, 1, 9, 650, 800, 11),
)
EUROLEAGUE = (
    "ריאל מדריד",
    "ברצלונה",
    "אולימפיאקוס",
    "פנאתינייקוס",
    "מונקו",
    "אנאדולו אפס",
    "פרטיזן",
    "הכוכב האדום בלגרד",
    "ולנסיה",
    "בסקוניה",
    "ארמאני מילאנו",
    "מכבי תל אביב",
    "באיירן מינכן",
    "אלבה ברלין",
    "דובאי",
    "אסוול ליון-וילרבאן",
    "פנרבחצ'ה",
    "זלגיריס",
)
VOLLEYBALL_LEAGUE = (
    "הפועל קרית אתא^10^9^1^^^27^6^19",
    "הפועל רמת אביב^10^7^3^^^23^12^17",
    "הפועל חצור^10^5^5^^^19^17^15",
    "מכבי תל אביב^10^4^6^^^16^20^14",
    "ביתר ירושלים^10^3^7^^^13^22^13",
    "הפועל עין המפרץ/כפר מסריק",
)


def _row(values: tuple[Any, ...]) -> str:
    return "^".join(str(value) for value in values)


def _call(renderer: str, **named: str) -> str:
    return (
        "{{"
        + renderer
        + "\n"
        + "\n".join(f"|{key}={value}" for key, value in named.items())
        + "\n}}"
    )


def _page(page_id: int, name: str, text: str) -> dict[str, Any]:
    return {"_pageID": page_id, "_pageName": f"תבנית:{name}", "wikitext": text}


def _euroleague_rows() -> str:
    """18 teams: 28 games each, a table the wiki sorts (the sums are not checked here)."""
    rows = [
        (name, 34, 30 - n, 4 + n, 2800 - 10 * n, 2600 + 10 * n, 64 - 2 * n)
        for n, name in enumerate(EUROLEAGUE)
    ]
    return ",\n".join(_row(row) for row in rows)


def table_pages() -> list[dict[str, Any]]:
    """The template pages of the sample, as the export writes them, with the three renderers
    themselves and a page that says there was no league (they hold no table)."""
    football = "טבלת ליגת כדורגל"
    return [
        _page(91000, football, "<includeonly>{{#if: {{{טבלה|}}}|renderer}}</includeonly>"),
        _page(91008, "טבלת ליגת כדורגל 1928", "<!-- בשנה זו לא התקיימה ליגה -->"),
        _page(
            91001,
            "טבלת ליגת כדורגל 1976/77",
            _call(
                football,
                עונה="1976/77",
                מפעל="ליגה לאומית",
                כותרת="טבלת הליגה",
                פלייאופים="עליון^0, תחתון^8",
                **{"מספר יורדות": "2", "מספר קבוצות למבחנים": "1"},
                הערות=(
                    "<nowiki></nowiki>\n* [[הפועל באר שבע|באר שבע]] קיבלה הפסד טכני."
                    "\n* מכבי נתניה ירדה נקודה."
                ),
                טבלה=",\n".join([*(_row(row) for row in FOOTBALL_LEAGUE), "הכח תל אביב"]),
            ),
        ),
        _page(
            91002,
            "טבלת בית בינלאומי כדורגל 2021/22",
            "{{#switch: {{{1|}}}\n|כותרת=הליגה האזורית - שלב הליגה\n|#default="
            + _call(
                football,
                עונה="2021/22",
                מפעל="הליגה האזורית",
                כותרת="הליגה האזורית - שלב הליגה",
                **{"מספר יורדות": "3", "מיקום ראשון": "26"},
                הערות="<nowiki> </nowiki>\n* רק שבע השורות האחרונות של הטבלה.",
                טבלה=",\n".join(_row(row) for row in FOOTBALL_EUROPE),
            )
            + "\n}}",
        ),
        _page(
            91003,
            "טבלת ליגת כדורסל 1976/77",
            _call(
                "טבלת כדורסל",
                עונה="1976/77",
                מפעל="הליגה הלאומית",
                כותרת="טבלת ליגה",
                **{"מספר יורדות": "2"},
                טבלה=",\n".join(_row(row) for row in BASKETBALL_LEAGUE),
            ),
        ),
        _page(
            91004,
            "טבלת גביע אירופה לאלופות (כדורסל) 1976/77 בית א",
            _call(
                "טבלת כדורסל",
                עונה="1976/77",
                מפעל="גביע אירופה לאלופות",
                כותרת="גביע אירופה לאלופות (שלב הבתים)",
                **{"מספר שלב": "1", "מספר יורדות": "3"},
                טבלה=",\n".join(_row(row) for row in BASKETBALL_GROUP),
            ),
        ),
        _page(
            91005,
            "טבלת גביע אירופה לאלופות (כדורסל) 1976/77 גמר",
            _call(
                "טבלת כדורסל",
                עונה="1976/77",
                מפעל="גביע אירופה לאלופות",
                כותרת="גביע אירופה לאלופות (בית הגמר)",
                **{"מספר שלב": "2"},
                טבלה=",\n".join(_row(row) for row in BASKETBALL_FINAL),
            ),
        ),
        _page(
            91006,
            "טבלת יורוליג 2025/26",
            _call(
                "טבלת כדורסל",
                עונה="2025/26",
                מפעל="יורוליג",
                כותרת="טבלת יורוליג",
                פלייאופים="^0,פליי-אין^6",
                **{"מספר יורדות": "8"},
                טבלה=_euroleague_rows(),
            ),
        ),
        _page(
            91007,
            "טבלת ליגת כדורעף 1976/77",
            _call(
                "טבלת ליגת כדורעף",
                עונה="1976/77",
                מפעל="הליגה הלאומית",
                כותרת="טבלת ליגה",
                **{"קבוצות שיורדות": "1"},
                טבלה=",\n".join(VOLLEYBALL_LEAGUE),
            ),
        ),
    ]


def add_tables(data: Path) -> None:
    helpers.add_raw_file(data, "lookups/season_tables.json", "season_tables", None, table_pages())
