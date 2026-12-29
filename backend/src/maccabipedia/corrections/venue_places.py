"""Venue pages whose `מיקום` is not "city, country" (T146)."""

# The text as the wiki has it -> (city, country).
VENUE_PLACES: dict[str, tuple[str | None, str]] = {
    "שיקגו, אילינוי": ("שיקגו", "ארצות הברית"),
    "מלבורן": ("מלבורן", "אוסטרליה"),
    "נתן פרידמן, אשקלון": ("אשקלון", "ישראל"),
    "עוספיה": ("עוספיה", "ישראל"),
    "קוסובו": (None, "קוסובו"),
}
