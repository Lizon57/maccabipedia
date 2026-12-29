"""The ``basketball|volleyball/periods/<season>.json`` tables: a game's quarters or sets.

Read from the raw games. A game's periods are written only when every period is known and
they add up: to the score in basketball, to the sets count in volleyball. Halves are used only
when the game has no quarter at all (1976/77 and a few 2011/12 games).
"""

from collections.abc import Callable, Sequence
from dataclasses import dataclass
from typing import get_args

from maccabipedia.dataset.tables.common import Row
from maccabipedia.domain.models import Period, PeriodKind
from maccabipedia.domain.rules import volleyball_total_points

BASKETBALL_ORDINALS = ("First", "Second", "Third", "Fourth")
VOLLEYBALL_ORDINALS = ("First", "Second", "Third", "Fourth", "Fifth")
KIND_ORDER = {kind: place for place, kind in enumerate(get_args(PeriodKind))}


@dataclass(frozen=True)
class PeriodDraft:
    page_id: int
    kind: PeriodKind
    number: int
    maccabi: int
    opponent: int


def _pair(row: Row, middle: str) -> tuple[int, int] | None:
    maccabi, opponent = row.get(f"{middle}PointsMaccabi"), row.get(f"{middle}PointsOpponent")
    if isinstance(maccabi, int) and isinstance(opponent, int):
        return maccabi, opponent
    return None


def _known(row: Row, names: Sequence[str]) -> list[tuple[int, int]] | None:
    """The leading known pairs of the names, ``None`` when a later one is known past a gap."""
    pairs = [_pair(row, name) for name in names]
    count = next((i for i, pair in enumerate(pairs) if pair is None), len(pairs))
    if any(pair is not None for pair in pairs[count:]):
        return None
    return [pair for pair in pairs[:count] if pair is not None]


def basketball(page_id: int, row: Row) -> tuple[list[PeriodDraft], str | None]:
    """The game's periods and a warning when it has some that do not add up."""
    quarters = _known(row, [f"{n}Quarter" for n in BASKETBALL_ORDINALS])
    halves = _known(row, ["FirstHalf", "SecondHalf"])
    overtimes = _known(row, [f"{n}Overtime" for n in (*BASKETBALL_ORDINALS,)])
    if quarters is None or overtimes is None:
        return [], f"{page_id}: periods with a gap, not written"
    kind: PeriodKind
    if len(quarters) == len(BASKETBALL_ORDINALS):
        base, kind = quarters, "quarter"
    elif not quarters and halves is not None and len(halves) == 2:
        base, kind = halves, "half"
    else:
        return [], None  # not every period is known
    periods = [PeriodDraft(page_id, kind, i, m, o) for i, (m, o) in enumerate(base, start=1)]
    periods += [PeriodDraft(page_id, "overtime", i, m, o) for i, (m, o) in enumerate(overtimes, 1)]
    total = (row.get("TotalPointsMaccabi"), row.get("TotalPointsOpponent"))
    if (sum(p.maccabi for p in periods), sum(p.opponent for p in periods)) != total:
        return [], f"{page_id}: periods do not add up to the score, not written"
    return periods, None


def volleyball(page_id: int, row: Row) -> tuple[list[PeriodDraft], str | None]:
    """Sets (and a golden set), written only when they match the sets and points totals.

    The wiki's `TotalSets*` leave the golden set out (it decides a two-leg tie, not the match),
    while `TotalPoints*` include its points (pages 32036, 37467 and three more).
    """
    sets = _known(row, [f"{n}Set" for n in VOLLEYBALL_ORDINALS])
    if sets is None:
        return [], f"{page_id}: sets with a gap, not written"
    golden = _pair(row, "GoldenSet")
    if not sets and golden is None:
        return [], None
    periods = [PeriodDraft(page_id, "set", i, m, o) for i, (m, o) in enumerate(sets, start=1)]
    if golden is not None:
        periods.append(PeriodDraft(page_id, "golden_set", 1, golden[0], golden[1]))
    won = (
        sum(1 for p in periods if p.kind == "set" and p.maccabi > p.opponent),
        sum(1 for p in periods if p.kind == "set" and p.opponent > p.maccabi),
    )
    if won != (row.get("TotalSetsMaccabi"), row.get("TotalSetsOpponent")):
        return [], f"{page_id}: sets do not add up to the sets count, not written"
    return periods, None


def points_problem(page_id: int, row: Row, periods: Sequence[PeriodDraft]) -> str | None:
    """Volleyball: the points derived from the sets (D58) against ``TotalPoints*``."""
    stored = (row.get("TotalPointsMaccabi"), row.get("TotalPointsOpponent"))
    if not periods or stored == (None, None):
        return None
    derived = volleyball_total_points((p.maccabi, p.opponent) for p in periods)
    if derived != stored:
        return f"{page_id}: sets add up to {derived}, TotalPoints says {stored}"
    return None


def rows(drafts: Sequence[PeriodDraft], game_id: Callable[[int], int]) -> list[Period]:
    found = [
        Period(
            game_id=game_id(d.page_id),
            kind=d.kind,
            number=d.number,
            maccabi=d.maccabi,
            opponent=d.opponent,
        )
        for d in drafts
    ]
    return sorted(found, key=lambda row: (row.game_id, KIND_ORDER[row.kind], row.number))
