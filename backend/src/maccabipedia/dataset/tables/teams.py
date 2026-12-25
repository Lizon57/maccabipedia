"""The ``<sport>/teams.json`` tables: the opponents of one sport."""

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date

from maccabipedia.dataset.ids import IdRegistry, game_key, team_key
from maccabipedia.dataset.tables import groups
from maccabipedia.dataset.tables.common import Lookup, text
from maccabipedia.dataset.tables.game_rows import DecodedGame
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Team
from maccabipedia.text.names import match_key


@dataclass(frozen=True)
class TeamDraft:
    name: str
    country: str | None
    wiki_group: str | None
    group_label: str  # the club's group (``groups.club_label``): its names share it


def collect(
    drafts: dict[str, TeamDraft],
    opponent_lookup: Lookup,
    opponent_name: str,
    page_id: int,
    problems: list[str],
    warnings: list[str] | None = None,
) -> bool:
    """Add a game's opponent (first one wins); an empty name is a problem.

    A name whose lookup rows give different ``CanonicalName`` values gets no group and a line
    in ``warnings``.

    Returns whether the game is accepted (``False``: its problem is in ``problems``).
    """
    key = match_key(opponent_name)
    if not key:
        problems.append(f"{page_id}: empty opponent name")
        return False
    if key not in drafts:
        label, disagree = groups.club_label(opponent_lookup.index.get(key, []), opponent_name)
        if disagree and warnings is not None:
            warnings.append(
                f"{page_id}: opponent {opponent_name!r} has lookup rows with different "
                "CanonicalName values, so it has no group"
            )
        row = opponent_lookup.unique(key)
        if row is None:
            drafts[key] = TeamDraft(opponent_name, None, None, label)
        else:
            drafts[key] = TeamDraft(
                text(row.get("OriginalName")) or opponent_name,
                text(row.get("Country")),
                text(row.get("CanonicalName")),
                label,
            )
    return True


def rows(
    sport: Sport,
    drafts: dict[str, TeamDraft],
    registry: IdRegistry,
    sport_games: Sequence[DecodedGame],
) -> list[Team]:
    """The sport's teams, each with its group (``groups.group_ids``) and the group's name.

    The group's name is the opponent name of Maccabi's latest game against any of its names
    (``played_on``, then game ID), friendlies too. A group none of whose names has a kept game
    uses the name of its first row.
    """
    ids = {k: registry.id_of(team_key(sport, k)) for k in drafts}
    group_of = groups.group_ids({ids[k]: d.group_label for k, d in drafts.items()})
    name_of = {ids[k]: d.name for k, d in drafts.items()}
    latest: dict[int, tuple[tuple[date, int], int]] = {}  # group -> (game order, team ID)
    for game in sport_games:
        key = match_key(game.opponent_name)
        if key not in drafts:
            continue
        order = (game.played_on, registry.id_of(game_key(game.page_id)))
        group = group_of[ids[key]]
        if group not in latest or order > latest[group][0]:
            latest[group] = (order, ids[key])
    shown = {group: name_of[team_id] for group, (_, team_id) in latest.items()}
    shown.update({group: name_of[group] for group in set(group_of.values()) - set(latest)})
    return sorted(
        (
            Team(
                id=ids[k],
                name=d.name,
                country=d.country,
                wiki_group=d.wiki_group,
                group_id=group_of[ids[k]],
                group_name=shown[group_of[ids[k]]],
            )
            for k, d in drafts.items()
        ),
        key=lambda r: r.id,
    )
