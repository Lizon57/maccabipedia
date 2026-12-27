"""The sample's album categories (T51): the rows the export fetches (`lookups/albums.json`). Every
number the tests expect is worked out by hand here, from the sample's people (`tests/sample.py`).

Rows, in the file's order, and what the build makes of each (football `חלוץ`, `שוער`; basketball
`דן לוי`, `שחקן 1`, `שחקן 2`; volleyball `א א` are Maccabi people of the sample):

- `מדבקות וקלפים של חלוץ (כדורגל)` 12: football, stickers 12.
- `חלוץ/תמונות` 30: a bare name, and `חלוץ` is a person in one sport only: photos 30.
  So `חלוץ` has stickers 12 and photos 30.
- `מדבקות וקלפים של שוער (כדורגל)` 3: `שוער` has stickers 3 and no photos (a single album tile).
- `דן לוי/תמונות` 6: a bare name of a basketball person: basketball, photos 6, no stickers.
- `שחקן 1/תמונות` 4 and `שחקן 1 (כדורסל)/תמונות` 9: one person, two categories (a file may be in
  both): the larger, 9, with a warning. Never 13.
- `מדבקות וקלפים של שחקן 2 (כדורסל)` 0: no files, no number, no row.
- `א א (כדורעף)/תמונות` 15: volleyball, photos 15.
- Left out, and listed as a name that looks like a person and matched nobody:
  `מדבקות וקלפים של זר (כדורגל)` 8 (an opponent's player is a stub, never matched),
  `שחקן 3 (כדורגל)/תמונות` 2 (a sport named: only that sport's person counts, and `שחקן 3` is a
  basketball player), `שחקן 3 (החלוץ)/תמונות` 1 (a bracket that is no sport word stays in the name)
  and `איש לא ידוע/תמונות` 2.
- Left out and only counted (not a person): a game `משחק:18-09-1976 מכבי חיפה נגד מכבי תל אביב -
  ליגה לאומית/תמונות` 5, a season `עונת 1976/77/תמונות` 5, a club `מכבי חיפה/תמונות` 7.

So the build has football 2 people (`חלוץ`, `שוער`), basketball 2 (`דן לוי`, `שחקן 1`), volleyball 1
(`א א`); stickers: 2 people with 15 files (12 + 3); photos: 4 people with 60 files (30 + 6 + 9 +
15). Unmatched: 4 names, 3 of them photos' and 1 stickers'.
"""

from pathlib import Path
from typing import Any

from tests.dataset import helpers

CATEGORY = "קטגוריה:"
STICKERS = CATEGORY + "מדבקות וקלפים של "


def _photos(name: str) -> str:
    return f"{CATEGORY}{name}/תמונות"


ROWS: list[tuple[str, int]] = [
    (STICKERS + "חלוץ (כדורגל)", 12),
    (_photos("חלוץ"), 30),
    (STICKERS + "שוער (כדורגל)", 3),
    (_photos("דן לוי"), 6),
    (_photos("שחקן 1"), 4),
    (_photos("שחקן 1 (כדורסל)"), 9),
    (STICKERS + "שחקן 2 (כדורסל)", 0),
    (_photos("א א (כדורעף)"), 15),
    (STICKERS + "זר (כדורגל)", 8),
    (_photos("שחקן 3 (כדורגל)"), 2),
    (_photos("שחקן 3 (החלוץ)"), 1),
    (_photos("איש לא ידוע"), 2),
    (_photos("משחק:18-09-1976 מכבי חיפה נגד מכבי תל אביב - ליגה לאומית"), 5),
    (_photos("עונת 1976/77"), 5),
    (_photos("מכבי חיפה"), 7),
]


def rows() -> list[dict[str, Any]]:
    return [{"_pageName": name, "files": files} for name, files in ROWS]


def add_albums(data: Path) -> None:
    helpers.add_raw_file(data, "lookups/albums.json", "albums", None, rows())
