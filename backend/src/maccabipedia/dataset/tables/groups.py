"""Groups of rows that are one thing under several names (T11, D52).

A club, a competition or a venue that was renamed has a row per name, because the games keep
the name of their time. Each row says which group it belongs to: ``group_id`` is the lowest ID
among the group's rows, so it stays put when later names (higher IDs) join. A lone name is its
own group. Nothing is merged: no ID is retired.
"""

from collections.abc import Mapping, Sequence

from maccabipedia.dataset.tables.common import Row, text
from maccabipedia.text.names import match_key

# Venues whose lookups group nothing: the bare name and the `אצטדיון` name of the same ground.
# Kept by hand and short, because a cut of `אצטדיון` by rule would join towns with grounds
# (`יבנה`, `בת ים`, `פתח תקווה`, `רחובות` are bare halls in volleyball and basketball, a
# different place from the football ground of the town). Measured on the whole wiki (T11): only
# football uses the bare form of the two below.
SAME_VENUE: tuple[tuple[str, str], ...] = (
    ("בלומפילד", "אצטדיון בלומפילד"),
    ("קריית אליעזר", "אצטדיון קריית אליעזר"),
)


# Starts the label of a name whose lookup rows disagree: a NUL character, which no wiki text holds,
# so no other name or `CanonicalName` can give the same label.
DISAGREED_PREFIX = "\x00disagreed:"


def group_ids(labels: Mapping[int, str]) -> dict[int, int]:
    """Row ID -> the lowest row ID that has the same label."""
    lowest: dict[str, int] = {}
    for row_id in sorted(labels):
        lowest.setdefault(labels[row_id], row_id)
    return {row_id: lowest[label] for row_id, label in labels.items()}


def club_label(rows_of_name: Sequence[Row], name: str) -> tuple[str, bool]:
    """The group label of a club name, from all its lookup rows, and whether they disagree.

    The label is the ``match_key`` of the rows' ``CanonicalName``. No row, or no
    ``CanonicalName``: the name itself. Rows with different ones: a label of its own that no
    other name produces (``DISAGREED_PREFIX`` and the name), so it has no group, and ``True``.
    """
    own = match_key(name)
    labels = {
        match_key(canonical)
        for row in rows_of_name
        if (canonical := text(row.get("CanonicalName"))) and match_key(canonical)
    }
    if len(labels) == 1:
        return next(iter(labels)), False
    if len(labels) > 1:
        return f"{DISAGREED_PREFIX}{own}", True
    return own, False


def competition_label(current_name: str | None, name: str) -> str:
    """The group label of a competition: its current name, else its own name."""
    return match_key(current_name) if current_name and match_key(current_name) else match_key(name)


def venue_label(name: str) -> str:
    """The group label of a venue: the full name of a ``SAME_VENUE`` pair, else its own."""
    key = match_key(name)
    for bare, full in SAME_VENUE:
        if key == match_key(bare):
            return match_key(full)
    return key
