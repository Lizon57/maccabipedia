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


@dataclass(frozen=True)
class CompetitionDraft:
    name: str
    current_name: str | None
    flags: tuple[bool, bool, bool, bool]  # league, cup, international, official
    is_second_tier: bool = False


@dataclass(frozen=True)
class OwnRow:
    """A competition the wiki has no lookup row for: what we say about it (T32)."""

    name: str
    flags: tuple[bool, bool, bool, bool]  # league, cup, international, official
    is_second_tier: bool = False


_UNOFFICIAL = (False, False, False, False)
_LEAGUE = (True, False, False, True)

# Our own lookup rows (owner, 2026-12-26): competitions that games or title entries name and the
# wiki's lookup has no row for. A unique wiki row always wins; two or more wiki rows are still a
# refusal. Any other name with no unique row refuses its games and its title entry.
# - Football: friendlies and the first-games cup are unofficial (D100). The Emergency League
#   (`ליגת החירום`, 1948) has a wiki row now (official, no other flag), so it needs none of ours.
# - Volleyball: `ליגה א`, `ליגה ב`, `ליגה ארצית` are official second-tier leagues (winning one is a
#   promotion); `מגן ההתאחדות` is an unofficial cup. `הליגה הארצית` is not here: it is another
#   league, an old name of the top one.
OWN_ROWS: dict[Sport, tuple[OwnRow, ...]] = {
    Sport.FOOTBALL: (
        OwnRow("ידידות", _UNOFFICIAL),
        OwnRow("משחקי הבכורה", _UNOFFICIAL),
    ),
    Sport.VOLLEYBALL: (
        OwnRow("ליגה א", _LEAGUE, is_second_tier=True),
        OwnRow("ליגה ב", _LEAGUE, is_second_tier=True),
        OwnRow("ליגה ארצית", _LEAGUE, is_second_tier=True),
        OwnRow("מגן ההתאחדות", (False, True, False, False)),
    ),
}
_OWN_BY_KEY: dict[Sport, dict[str, OwnRow]] = {
    sport: {match_key(row.name): row for row in own} for sport, own in OWN_ROWS.items()
}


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


def resolve(
    sport: Sport, competition_lookup: Lookup, key: str, fallback_name: str
) -> CompetitionDraft | None:
    """The competition of a ``match_key``: its unique wiki row, else our own row, else None.

    A name with two or more wiki rows is None too: it is never given our own row.
    """
    row = competition_lookup.unique(key)
    if row is not None:
        return lookup_draft(row, fallback_name)
    own = _OWN_BY_KEY.get(sport, {}).get(key)
    if own is None or competition_lookup.index.get(key):
        return None
    return CompetitionDraft(own.name, None, own.flags, own.is_second_tier)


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
    the sport's ``OWN_ROWS`` with no row at all. Two or more rows are always a refusal.
    """
    key = match_key(competition_name)
    if not key:
        problems.append(f"{page_id}: empty competition name")
        return False
    if key in refused:
        return False
    if key in drafts:
        return True
    draft = resolve(sport, competition_lookup, key, competition_name)
    if draft is None:
        found = len(competition_lookup.index.get(key, []))
        why = "no row" if found == 0 else f"{found} rows"
        problems.append(
            f"{page_id}: competition {competition_name!r} has {why} in the competitions "
            "lookup (add the row on the wiki, or list it in OWN_ROWS)"
        )
        return False
    drafts[key] = draft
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
                is_second_tier=d.is_second_tier,
                shelf_rank=shelf.shelf_rank(sport, d.name),
                group_id=group_of[ids[k]],
            )
            for k, d in drafts.items()
        ),
        key=lambda r: r.id,
    )
