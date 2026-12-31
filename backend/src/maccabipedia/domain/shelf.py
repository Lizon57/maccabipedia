"""The season shelf rules, in one place (D83): what is on it, in what order, what counts as won.

- ``shelf_rank``: a competition's place in ``corrections/shelf_order.py``.
- ``clean_result`` / ``is_won`` / ``title_kind`` / ``won_kind``: the wiki's result text, and
  what it means (a title is a championship, a promotion or a trophy).
- ``season_shelf``: the one filter (official only) and order (by rank) of a season's shelf.
  Every store calls it, so a later PostgresStore must give the same result
  (``WHERE c.is_official ORDER BY c.shelf_rank``).
"""

from collections.abc import Iterable, Mapping
from enum import StrEnum

from maccabipedia.corrections.shelf_order import SHELF_ORDER
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Achievement, Competition
from maccabipedia.domain.rules import official_only
from maccabipedia.text.names import UNKNOWN, canonical_text, match_key

WON_RESULT = "זכיה"  # the only won word on the wiki (measured on all three sports)

# The two words of a final lost, or of a second place. A stage that only ends like them (`חצי
# גמר`, a place in a group) is none, and nor is `גמר*`, a final that was cancelled.
_RUNNER_UP = frozenset({"גמר", "מקום 2"})

# A result that contains one of these, or is "מקום 1", is a title written some other way
# than WON_RESULT: the build stops rather than guess.
_TITLE_LIKE_PARTS = ("זכי", "אליפות", "אלוף")
_TITLE_LIKE_EXACT = ("מקום 1",)


class TitleKind(StrEnum):
    CHAMPIONSHIP = "championship"  # a top-tier league won (shown `אליפות`)
    PROMOTION = "promotion"  # a second-tier league won (shown `עליית ליגה`, T32)
    TROPHY = "trophy"  # any other competition won (shown `זכייה`)


def _ranks() -> dict[Sport, dict[str, int]]:
    ranks: dict[Sport, dict[str, int]] = {}
    for sport, names in SHELF_ORDER.items():
        by_key: dict[str, int] = {}
        for position, name in enumerate(names, start=1):
            key = match_key(name)
            if key in by_key:
                raise ValueError(f"SHELF_ORDER {sport.value}: {name!r} is listed twice")
            by_key[key] = position
        ranks[sport] = by_key
    return ranks


_RANKS = _ranks()


def clean_result(raw: object) -> str | None:
    """The stored form of a wiki result: canonical text; empty and ``לא ידוע`` become None.

    Raises ``ValueError`` for a value that is not text, or that looks like a title but is
    not exactly ``WON_RESULT`` (``זכייה*``, ``אליפות``, ``מקום 1``, ...).
    """
    if raw is None:
        return None
    if not isinstance(raw, str):
        raise ValueError(f"result is not text: {raw!r}")
    text = canonical_text(raw)
    if text in ("", UNKNOWN):
        return None
    if text != WON_RESULT and (
        text in _TITLE_LIKE_EXACT or any(part in text for part in _TITLE_LIKE_PARTS)
    ):
        raise ValueError(f"result looks like a title but is not {WON_RESULT!r}: {text!r}")
    return text


def is_won(result: str | None) -> bool:
    return result == WON_RESULT


def is_runner_up(result: str | None) -> bool:
    return result in _RUNNER_UP


def title_kind(result: str | None, competition: Competition) -> TitleKind | None:
    """Null when not won, else ``won_kind`` of the competition."""
    if not is_won(result):
        return None
    return won_kind(competition)


def won_kind(competition: Competition) -> TitleKind:
    """The one rule: a top-tier league is a championship, a second-tier league a promotion,
    any other competition a trophy."""
    if not competition.is_league:
        return TitleKind.TROPHY
    return TitleKind.PROMOTION if competition.is_second_tier else TitleKind.CHAMPIONSHIP


def shelf_rank(sport: Sport, competition_name: str) -> int | None:
    """1-based place in ``SHELF_ORDER`` (by ``match_key``), or None when not listed."""
    return _RANKS[sport].get(match_key(competition_name))


def season_shelf(
    rows: Iterable[Achievement], competitions: Mapping[int, Competition]
) -> list[Achievement]:
    """One season's shelf: official competitions only, ordered by ``shelf_rank``.

    Unofficial entries stay in the static data (the wiki's facts) but are dropped here, so
    they are never shown and never counted. The sort is stable and an unranked official
    competition goes last; the build refuses that case, so it only guards the order. A
    competition twice in a season (two editions) keeps its rows next to each other, by edition.
    """
    official = official_only(rows, competitions)
    return sorted(
        official,
        key=lambda row: (*_rank_key(competitions[row.competition_id]), row.edition or ""),
    )


def won_competitions(
    rows: Iterable[Achievement], competitions: Mapping[int, Competition]
) -> list[Competition]:
    """What a season's players won (T29, T93): the won official entries of its shelf, promotions
    too. A player has every one of them once he took part in one official game of the season."""
    return [
        competitions[row.competition_id]
        for row in season_shelf(rows, competitions)
        if is_won(row.result)
    ]


def _rank_key(competition: Competition) -> tuple[bool, int]:
    rank = competition.shelf_rank
    return (rank is None, rank or 0)
