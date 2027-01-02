"""The sample's library (T194): six invented items on the three shelves, page IDs 910001-910006.
Their texts, names and covers are invented here.

- 910001  football, biography of the player `חלוץ`, 1992: everything a book has, and a text with a
  link, a quote with its speaker and a second paragraph.
- 910002  football, biography of `מאמן משחק אחד`, who has only a coach page, 1976; no writer.
- 910003  football, about the club, 2006: its text names a season of its branch, 910001 and a
  year (no page of ours).
- 910004  football, reviews 1976/77, 1977: no writer, publisher or length.
- 910005  basketball, biography of `כדורסל:שחקן 1`, 1997.
- 910006  basketball, a film that reviews 1976/77, 1988: a director and minutes.
"""

from pathlib import Path

from tests.dataset import helpers

TEXT = (
    "ספרו של [[חלוץ]] על ימיו בקבוצה.\n\nפסקה שנייה.\n\n"
    "|תוכן={{פרק|כותרת=על הספר|טקסט={{ציטוט|ציטוט=משפט לדוגמה|מצוטט=חלוץ}}\nסוף הפרק.}}"
)

# (page ID, title, the template's parameters)
PAGES: tuple[tuple[int, str, str], ...] = (
    (
        910001,
        "כדורגל:ספר של חלוץ",
        "|סוג=ספר|שם=ספר של חלוץ|תמונה=cover_1.jpg|ענף=כדורגל|אוטוביוגרפיה=חלוץ"
        f"|כותבים=כותב ראשון וכותב שני|שנת הפצה=1992|אורך=190|מפיצים=הוצאת הדוגמה|מידע={TEXT}",
    ),
    (
        910002,
        "כדורגל:ספר על מאמן",
        "|סוג=ספר|שם=ספר על מאמן|תמונה=cover_2.jpg|ענף=כדורגל|אוטוביוגרפיה=מאמן משחק אחד"
        "|שנת הפצה=1976|אורך=128",
    ),
    (
        910003,
        "כדורגל:ספר על המועדון",
        "|סוג=ספר|שם=ספר על המועדון|תמונה=cover_3.jpg|ענף=כדורגל|כותבים=כותב ראשון"
        "|שנת הפצה=2006|אורך=275|סקירת מועדון=כן"
        "|מידע=עונת [[1976/77]], [[כדורגל:ספר של חלוץ|ספר אחר]] ושנת [[1956]].",
    ),
    (
        910004,
        "כדורגל:ספר על עונה",
        "|סוג=ספר|שם=ספר על עונה|תמונה=cover_4.jpg|ענף=כדורגל|שנת הפצה=1977|סקירת עונה=1976/77",
    ),
    (
        910005,
        "כדורסל:ספר על שחקן 1",
        "|סוג=ספר|שם=ספר על שחקן 1|תמונה=cover_5.jpg|ענף=כדורסל"
        "|אוטוביוגרפיה=כדורסל: שחקן 1|כותבים=כותב שלישי|שנת הפצה=1997|אורך=237",
    ),
    (
        910006,
        "כדורסל:סרט על עונה",
        "|סוג=סרט|שם=סרט על עונה|תמונה=cover_6.jpg|ענף=כדורסל|במאים=במאי לדוגמה"
        "|שנת הפצה=1988|אורך=64|סקירת עונה=1976/77",
    ),
)


def add_library(data: Path) -> None:
    helpers.add_raw_file(
        data,
        "lookups/library.json",
        "library",
        None,
        [
            {
                "_pageID": page_id,
                "_pageName": title,
                "wikitext": "{{פריט ספריה" + parameters + "}}",
            }
            for page_id, title, parameters in PAGES
        ],
    )
