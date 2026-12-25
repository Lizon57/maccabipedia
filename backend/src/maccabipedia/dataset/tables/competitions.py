"""The ``<sport>/competitions.json`` tables."""

from collections.abc import Collection
from dataclasses import dataclass

from maccabipedia.dataset.ids import IdRegistry, competition_key
from maccabipedia.dataset.tables import groups
from maccabipedia.dataset.tables.common import Lookup, Row, flag, text
from maccabipedia.domain import shelf
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Competition
from maccabipedia.text.names import match_key

# Game competitions that have no lookup row on the wiki and are unofficial by decision (D100):
# friendlies and the first-games cup (football). Any other game competition with no unique
# lookup row refuses its games, volleyball's `ליגה ארצית` too: the owner counts it as an
# official league until its row is added on the wiki (T12 Q1).
NO_LOOKUP_UNOFFICIAL: dict[Sport, frozenset[str]] = {
    Sport.FOOTBALL: frozenset(match_key(name) for name in ("ידידות", "משחקי הבכורה")),
}


@dataclass(frozen=True)
class CompetitionDraft:
    name: str
    current_name: str | None
    flags: tuple[bool, bool, bool, bool]  # league, cup, international, official
    looked_up: bool = True  # False: no unique lookup row, the flags are a default, not known


FLAG_COLUMNS = ("League", "Trophy", "International", "Official")


def check_flags(competition_lookup: Lookup, problems: list[str]) -> frozenset[str]:
    """Check the four flags of every lookup row once, up front.

    Returns the ``match_key`` of every name with a row whose flag is not 0 or 1: those
    competitions are refused (``collect`` and ``achievements.check`` get the set), and each bad
    flag is listed here, once.
    """
    refused: set[str] = set()
    for key, rows_of_key in competition_lookup.index.items():
        for row in rows_of_key:
            before = len(problems)
            for column in FLAG_COLUMNS:
                flag(row, column, problems)
            if len(problems) > before:
                refused.add(key)
    return frozenset(refused)


def lookup_draft(row: Row, fallback_name: str) -> CompetitionDraft:
    """A competition from its lookup row; the flags were checked by ``check_flags``."""
    league, cup, international, official = (row.get(column) == 1 for column in FLAG_COLUMNS)
    return CompetitionDraft(
        text(row.get("OriginalName")) or fallback_name,
        text(row.get("CurrentName")),
        (league, cup, international, official),
    )


def collect(
    sport: Sport,
    drafts: dict[str, CompetitionDraft],
    competition_lookup: Lookup,
    competition_name: str,
    page_id: int,
    problems: list[str],
    refused: Collection[str] = frozenset(),
) -> bool:
    """Add a game's competition (first one wins); returns whether the game is accepted.

    A game is refused (``False``) for an empty name, a name whose lookup row has a bad flag
    (``refused``, from ``check_flags``: listed there already, nothing added here) and a name
    with no unique lookup row, which is listed in ``problems``. The one exception: a name in
    the sport's ``NO_LOOKUP_UNOFFICIAL`` with no row at all. Two or more rows are always a
    refusal, listed or not.
    """
    key = match_key(competition_name)
    if not key:
        problems.append(f"{page_id}: empty competition name")
        return False
    if key in refused:
        return False
    if key in drafts:
        return True
    row = competition_lookup.unique(key)
    found = len(competition_lookup.index.get(key, []))
    if row is not None:
        drafts[key] = lookup_draft(row, competition_name)
    elif found == 0 and key in NO_LOOKUP_UNOFFICIAL.get(sport, frozenset()):
        drafts[key] = CompetitionDraft(competition_name, None, (False, False, False, False), False)
    else:
        why = "no row" if found == 0 else f"{found} rows"
        problems.append(
            f"{page_id}: competition {competition_name!r} has {why} in the competitions "
            "lookup (add the row on the wiki, or list it in NO_LOOKUP_UNOFFICIAL)"
        )
        return False
    return True


def rows(
    sport: Sport, drafts: dict[str, CompetitionDraft], registry: IdRegistry
) -> list[Competition]:
    ids = {k: registry.id_of(competition_key(sport, k)) for k in drafts}
    group_of = groups.group_ids(
        {ids[k]: groups.competition_label(d.current_name, d.name) for k, d in drafts.items()}
    )
    return sorted(
        (
            Competition(
                id=ids[k],
                name=d.name,
                current_name=d.current_name,
                is_league=d.flags[0],
                is_cup=d.flags[1],
                is_international=d.flags[2],
                is_official=d.flags[3],
                shelf_rank=shelf.shelf_rank(sport, d.name) if d.looked_up else None,
                group_id=group_of[ids[k]],
            )
            for k, d in drafts.items()
        ),
        key=lambda r: r.id,
    )
