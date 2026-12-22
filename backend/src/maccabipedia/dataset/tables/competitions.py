"""The ``<sport>/competitions.json`` tables."""

from dataclasses import dataclass

from maccabipedia.dataset.ids import IdRegistry, competition_key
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
    looked_up: bool = True  # False: no unique lookup row, the flags are a default, not known


def lookup_draft(row: Row, fallback_name: str, problems: list[str]) -> CompetitionDraft:
    return CompetitionDraft(
        text(row.get("OriginalName")) or fallback_name,
        text(row.get("CurrentName")),
        (
            flag(row, "League", problems),
            flag(row, "Trophy", problems),
            flag(row, "International", problems),
            flag(row, "Official", problems),
        ),
    )


def collect(
    drafts: dict[str, CompetitionDraft],
    competition_lookup: Lookup,
    competition_name: str,
    page_id: int,
    problems: list[str],
) -> None:
    """Add a game's competition (first one wins); an empty name is a problem."""
    key = match_key(competition_name)
    if not key:
        problems.append(f"{page_id}: empty competition name")
    elif key not in drafts:
        row = competition_lookup.unique(key)
        if row is None:  # e.g. friendlies: no Competitions row
            drafts[key] = CompetitionDraft(
                competition_name, None, (False, False, False, False), False
            )
        else:
            drafts[key] = lookup_draft(row, competition_name, problems)


def rows(
    sport: Sport, drafts: dict[str, CompetitionDraft], registry: IdRegistry
) -> list[Competition]:
    return sorted(
        (
            Competition(
                id=registry.id_of(competition_key(sport, k)),
                name=d.name,
                current_name=d.current_name,
                is_league=d.flags[0],
                is_cup=d.flags[1],
                is_international=d.flags[2],
                is_official=d.flags[3],
                shelf_rank=shelf.shelf_rank(sport, d.name) if d.looked_up else None,
            )
            for k, d in drafts.items()
        ),
        key=lambda r: r.id,
    )
