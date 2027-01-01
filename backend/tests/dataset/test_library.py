"""The library's pages -> rows (T194): the shelf, the typos we correct, the text as blocks.

Every page below is invented.
"""

from typing import Any

from maccabipedia.dataset.tables import library
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import LibraryBlock

CLUB = "|סקירת מועדון=כן"


def page(parameters: str = CLUB, branch: str = "כדורגל", kind: str = "ספר") -> str:
    return f"{{{{פריט ספריה|סוג={kind}|ענף={branch}|שם=ספר{parameters}}}}}"


def read(*rows: tuple[int, str]) -> tuple[library.LibraryParts, list[str]]:
    problems: list[str] = []
    raw: list[dict[str, Any]] = [
        {"_pageID": page_id, "_pageName": "עמוד", "wikitext": text} for page_id, text in rows
    ]
    return library.collect(raw, problems), problems


def test_the_branch_kind_shelf_and_fields() -> None:
    text = page(
        "|סקירת עונה=1966/68|כותבים=[[א]], ב|במאים=ג|מפיצים=ד|שנת הפצה=1968|אורך=64"
        "|תמונה=שער_א .jpg",
        branch="כדורסל",
        kind="סרט",
    )
    parts, problems = read((1, text))
    assert problems == [] and parts.warnings == []
    item = parts.items[0]
    assert (item.sport, item.kind, item.shelf) == (Sport.BASKETBALL, "film", "season")
    assert (item.season, item.writers, item.directors, item.publisher) == (
        "1966/68",
        "א, ב",
        "ג",
        "ד",
    )
    assert (item.year, item.length, item.image) == (1968, 64, "שער א .jpg")
    assert item.about is None and item.description == []


def test_not_exactly_one_shelf_or_an_unknown_kind_or_branch_is_refused() -> None:
    for text in (
        page(""),
        page(CLUB + "|אוטוביוגרפיה=א"),
        page(branch="שחמט"),
        page(kind="דיסק"),
        "אין כאן תבנית",
    ):
        parts, problems = read((7, text))
        assert parts.items == [] and len(problems) == 1 and problems[0].startswith("7:")


def test_a_length_left_empty_is_none_and_a_wrong_one_warns() -> None:
    parts, _ = read((1, page(CLUB + "|אורך=")), (2, page(CLUB + "|אורך=כ-30")))
    assert [item.length for item in parts.items] == [None, None]
    assert len(parts.warnings) == 1 and parts.warnings[0].startswith("2:")


def test_the_typo_is_corrected_and_another_value_is_kept_with_a_warning() -> None:
    parts, _ = read((37750, page(CLUB + "|כותבים=פנסח זהבי")))
    assert parts.items[0].writers == "פנחס זהבי" and parts.warnings == []
    parts, _ = read((37750, page(CLUB + "|כותבים=אחר")))
    assert parts.items[0].writers == "אחר" and len(parts.warnings) == 1


def test_the_text_is_paragraphs_and_quotes_with_their_speaker() -> None:
    chapter = "{{פרק|כותרת=על הספר|טקסט={{ציטוט|ציטוט=אמר\nכך|מצוטט=[[פלוני]]}}\nסוף}}"
    parts, _ = read((1, page(f"{CLUB}|מידע=[[א|ב]] ג\n\nד|תוכן=\n{chapter}")))
    assert parts.warnings == []

    def text(block: LibraryBlock) -> tuple[str, str, str | None]:
        return block.kind, "".join(run.text for run in block.runs), block.speaker

    assert [text(block) for block in parts.items[0].description] == [
        ("paragraph", "ב ג", None),
        ("paragraph", "ד", None),
        ("quote", "אמר כך", "פלוני"),
        ("paragraph", "סוף", None),
    ]
    assert parts.items[0].description[0].runs[0].link == "א"
