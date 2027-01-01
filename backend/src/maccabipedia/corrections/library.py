"""Typos on the wiki's library pages, fixed on our side only (the owner, T194): the page ID and the
template's parameter to (the wiki's value, ours). A page that says something else gets a warning."""

LIBRARY_TYPOS: dict[tuple[int, str], tuple[str, str]] = {
    (37750, "כותבים"): ("פנסח זהבי", "פנחס זהבי"),
    (37729, "שם"): ("נתן פנץ - כדורגל, לוחם ואדם", "נתן פנץ - כדורגלן, לוחם ואדם"),
}
