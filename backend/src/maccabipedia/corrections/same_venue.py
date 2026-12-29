"""Venues with several names (read by the grouping): one place, one shown name."""

# Each line is one place: **the name to show first**, then the other names our games call it. The
# wiki's lookups group nothing, and the owner decides the shown name (T146). To show a place under
# another name, put that name first, even when no game uses it.
# Kept by hand and short, because a cut of `אצטדיון` by rule would join towns with grounds
# (`יבנה`, `בת ים`, `פתח תקווה`, `רחובות` are bare halls in volleyball and basketball, a
# different place from the football ground of the town). Measured on the whole wiki (T11): only
# football uses the bare form of the first two.
SAME_VENUE: tuple[tuple[str, ...], ...] = (
    ("אצטדיון בלומפילד", "בלומפילד"),
    ("אצטדיון קריית אליעזר", "קריית אליעזר"),
    ("יד אליהו", "היכל נוקיה", "היכל מנורה מבטחים"),
)
