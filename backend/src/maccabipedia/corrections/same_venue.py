"""Venues with two names (read by the grouping)."""

# Venues whose lookups group nothing: the bare name and the `אצטדיון` name of the same ground.
# Kept by hand and short, because a cut of `אצטדיון` by rule would join towns with grounds
# (`יבנה`, `בת ים`, `פתח תקווה`, `רחובות` are bare halls in volleyball and basketball, a
# different place from the football ground of the town). Measured on the whole wiki (T11): only
# football uses the bare form of the two below.
SAME_VENUE: tuple[tuple[str, str], ...] = (
    ("בלומפילד", "אצטדיון בלומפילד"),
    ("קריית אליעזר", "אצטדיון קריית אליעזר"),
)
