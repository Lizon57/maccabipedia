"""The Hebrew month names, and the ways a reader may type a date."""

from datetime import date

HEBREW_MONTHS = (
    "ינואר",
    "פברואר",
    "מרץ",
    "אפריל",
    "מאי",
    "יוני",
    "יולי",
    "אוגוסט",
    "ספטמבר",
    "אוקטובר",
    "נובמבר",
    "דצמבר",
)


def date_spellings(day: date) -> tuple[str, ...]:
    """`17-04-2005`, `17.04.2005`, `17/04/2005`, the same with no leading zeros, and
    `17 באפריל 2005`."""
    padded = (f"{day.day:02}", f"{day.month:02}", str(day.year))
    short = (str(day.day), str(day.month), str(day.year))
    numeric = (mark.join(parts) for parts in (padded, short) for mark in "-./")
    return (*dict.fromkeys(numeric), f"{day.day} ב{HEBREW_MONTHS[day.month - 1]} {day.year}")
