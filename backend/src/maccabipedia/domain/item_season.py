"""The season of a date (T57): which season a collectible with no known game belongs to.

Pure. A ticket, poster, programme or scarf that names no game has only the date in its file name.
The seasons of one sport answer in this order, the first that does:

1. the season of our games that day;
2. the seasons whose first-to-last game holds the date;
3. the season before and the season after the date, only those whose label has the date's year
   (`1976/77` has 1976 and 1977), for a date in a gap between two seasons.

When two seasons remain, a date before 1 August is the earlier season's, any other the later's
(a season starts in the summer). No answer: ``None``.
"""

from collections.abc import Iterable
from datetime import date

from maccabipedia.domain.season_slug import season_years

FIRST_SUMMER_MONTH = 8  # a date from August on belongs to the season that starts then


class SeasonCalendar:
    """The seasons one sport played, from its games: ``(played_on, season label)`` pairs."""

    def __init__(self, games: Iterable[tuple[date, str]]) -> None:
        self._on_day: dict[date, set[str]] = {}
        spans: dict[str, tuple[date, date]] = {}
        for day, label in games:
            self._on_day.setdefault(day, set()).add(label)
            first, last = spans.get(label, (day, day))
            spans[label] = (min(first, day), max(last, day))
        # oldest first: by the first game, then by label so that a tie is never random
        self._spans = sorted(spans.items(), key=lambda item: (item[1][0], item[0]))

    def has(self, label: str) -> bool:
        """Whether the sport played in the season of this label."""
        return any(label == known for known, _ in self._spans)

    def season_of(self, day: date) -> str | None:
        """The season label of a date, or ``None`` when no season fits."""
        played = self._on_day.get(day, set())
        if len(played) == 1:
            return next(iter(played))
        inside = [label for label, (first, last) in self._spans if first <= day <= last]
        if inside:
            return _pick(day, inside)
        before = [(last, label) for label, (_, last) in self._spans if last < day]
        after = [(first, label) for label, (first, _) in self._spans if first > day]
        near = [max(before)[1]] if before else []
        near += [min(after)[1]] if after else []
        near = [label for label in near if _has_year(label, day.year)]
        return _pick(day, near) if near else None


def _has_year(label: str, year: int) -> bool:
    first, last = season_years(label)
    return first <= year <= last


def _pick(day: date, candidates: list[str]) -> str:
    """One of the candidates, oldest first: the earlier before August, the later after."""
    if len(candidates) == 1 or day.month < FIRST_SUMMER_MONTH:
        return candidates[0]
    return candidates[-1]
