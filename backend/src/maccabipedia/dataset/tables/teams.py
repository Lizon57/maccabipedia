"""The ``<sport>/teams.json`` tables: the opponents of one sport."""

from dataclasses import dataclass

from maccabipedia.dataset.ids import IdRegistry, team_key
from maccabipedia.dataset.tables.common import Lookup, text
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Team
from maccabipedia.text.names import match_key


@dataclass(frozen=True)
class TeamDraft:
    name: str
    country: str | None
    wiki_group: str | None


def collect(
    drafts: dict[str, TeamDraft],
    opponent_lookup: Lookup,
    opponent_name: str,
    page_id: int,
    problems: list[str],
) -> bool:
    """Add a game's opponent (first one wins); an empty name is a problem.

    Returns whether the game is accepted (``False``: its problem is in ``problems``).
    """
    key = match_key(opponent_name)
    if not key:
        problems.append(f"{page_id}: empty opponent name")
        return False
    if key not in drafts:
        row = opponent_lookup.unique(key)
        if row is None:
            drafts[key] = TeamDraft(opponent_name, None, None)
        else:
            drafts[key] = TeamDraft(
                text(row.get("OriginalName")) or opponent_name,
                text(row.get("Country")),
                text(row.get("CanonicalName")),
            )
    return True


def rows(sport: Sport, drafts: dict[str, TeamDraft], registry: IdRegistry) -> list[Team]:
    return sorted(
        (
            Team(
                id=registry.id_of(team_key(sport, k)),
                name=d.name,
                country=d.country,
                wiki_group=d.wiki_group,
            )
            for k, d in drafts.items()
        ),
        key=lambda r: r.id,
    )
