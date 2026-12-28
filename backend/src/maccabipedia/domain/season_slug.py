"""A season's label and its URL slug: `1976/77` <-> `1976-77`; and the years a label spans."""

import re
from datetime import date
from functools import cache

# A season label as text: one year (`1937`) or two (`1976/77`, `1966/68`).
LABEL_PATTERN = r"\d{4}(?:/\d{2})?"
_LABEL = re.compile(r"(\d{4})(?:/(\d{2}))?")
_LABEL_ONLY = re.compile(LABEL_PATTERN)
# A season page's title, with the sport's namespace (`כדורסל:עונת 2011/12`).
_PAGE_TITLE = re.compile(rf"(?:[^:]+:)?עונת ({LABEL_PATTERN})")


def is_season_label(text: str) -> bool:
    """The whole text is a season label (`1976/77`, `1937`)."""
    return _LABEL_ONLY.fullmatch(text) is not None


def season_page_label(title: str) -> str | None:
    """The label in a season page's title, `[namespace:]עונת <label>`; None for any other."""
    found = _PAGE_TITLE.fullmatch(title)
    return None if found is None else found.group(1)


def season_slug(label: str) -> str:
    """`1976/77` -> `1976-77`; a single-year label (`1937`) is its own slug."""
    return label.replace("/", "-")


def season_label(slug: str) -> str:
    """The inverse of `season_slug`."""
    return slug.replace("-", "/")


@cache  # the labels of our own data only, a few hundred, asked about 90,000 times at start
def season_years(label: str) -> tuple[int, int]:
    """The first and last year of a label: `1937` -> (1937, 1937), `1976/77` -> (1976, 1977),
    `1966/68` -> (1966, 1968). Raises ``ValueError`` for any other shape."""
    found = _LABEL.fullmatch(label)
    if found is None:
        raise ValueError(f"unknown season label shape: {label!r}")
    first = int(found.group(1))
    if found.group(2) is None:
        return first, first
    last = first - first % 100 + int(found.group(2))
    return first, last if last >= first else last + 100


def is_multi_year(label: str) -> bool:
    """A season page over more than one season (`1966/68`): it may list a competition twice."""
    first, last = season_years(label)
    return last - first > 1


def date_in_label(label: str, played_on: date) -> bool:
    """The game's year is one of the label's own years (`1976/77`: 1976 or 1977)."""
    first, last = season_years(label)
    return first <= played_on.year <= last


def date_allowed(label: str, played_on: date) -> bool:
    """The game's year is at most one before the label's first year or one after its last.

    Outside the label itself but inside this window is a warning; outside it, a refusal.
    """
    first, last = season_years(label)
    return first - 1 <= played_on.year <= last + 1
