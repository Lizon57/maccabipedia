"""The sample's venue pages (T146): the rows the export fetches (`lookups/venue_pages.json`).

What the build makes of each, by hand:

- `אצטדיון בלומפילד`: תל אביב-יפו, ישראל, 1932 (its first game here is of 1947), 29,400 seats; also
  for its other name `בלומפילד`.
- `אסטנה ארנה`: אסטנה, קזחסטן, 30,244 seats, no year.
- `כדורסל:היכל פיוניר (מגרש)`: `ישראל` alone is a country, because another page has it as one.
- `כדורעף:הדר יוסף (אולם)`: תל אביב, ישראל, and the year.
- `אצטדיון הקופסה`: 7,500 seats; its year, 2012, is after its one game (1976/77), so it is left
  out with a warning.
- `אצטדיון שאין` fits no venue of the sample's games: a warning names it.
"""

from pathlib import Path

from tests.dataset import helpers

PAGES: tuple[tuple[str, str], ...] = (
    (
        "אצטדיון בלומפילד",
        "{{אצטדיון כדורגל\n|תמונה=x.jpg\n|שנת הקמה=1932\n|מיקום=תל אביב-יפו, ישראל\n"
        "|מספר מקומות=29,400\n|פתיח='''אצטדיון''' מאז [[1963]]\n}}",
    ),
    ("אסטנה ארנה", "{{אצטדיון כדורגל\n|שנת הקמה=\n|מיקום=אסטנה, קזחסטן\n|מספר מקומות=30,244}}"),
    ("כדורסל:היכל פיוניר (מגרש)", "{{מגרש כדורסל\n|שם להצגה=היכל פיוניר\n|מיקום=ישראל\n}}"),
    (
        "כדורעף:הדר יוסף (אולם)",
        "{{מתקן כדורעף\n|שם להצגה=הדר יוסף\n|שנת הקמה=1995\n|מיקום=[[תל אביב]], ישראל\n}}",
    ),
    ("אצטדיון הקופסה", "{{אצטדיון כדורגל\n|שנת הקמה=2012\n|מספר מקומות=7,500\n}}"),
    ("אצטדיון שאין", "{{אצטדיון כדורגל\n|מיקום=חיפה, ישראל\n}}"),
)


def add_venue_pages(data: Path) -> None:
    helpers.add_raw_file(
        data,
        "lookups/venue_pages.json",
        "venue_pages",
        None,
        [
            {"_pageID": 9410000 + n, "_pageName": title, "wikitext": wikitext}
            for n, (title, wikitext) in enumerate(PAGES, start=1)
        ],
    )
