"""Checks on the groups of teams, competitions and venues (T11): ``group_id`` and ``group_name``.
Called by ``validate.check``."""

from collections import defaultdict
from collections.abc import Sequence

from maccabipedia.domain.models import Competition, Team, Venue


def check(where: str, rows: Sequence[Team | Competition | Venue], problems: list[str]) -> None:
    """Every ``group_id`` is a row of the table, that row is in the same group, and it is the
    group's lowest ID; a team group has one ``group_name``, and it is the ``name`` of one of the
    group's rows (the club's name in some game, never an invented one)."""
    by_id = {row.id: row for row in rows}
    members: defaultdict[int, list[int]] = defaultdict(list)
    for row in rows:
        members[row.group_id].append(row.id)
        target = by_id.get(row.group_id)
        if target is None:
            problems.append(f"{where} {row.id}: group_id {row.group_id} is no row of the table")
        elif target.group_id != row.group_id:
            problems.append(
                f"{where} {row.id}: group_id {row.group_id} is a row of another group "
                f"({target.group_id})"
            )
    for group, ids in members.items():
        if group in by_id and group != min(ids):
            problems.append(f"{where} group {group}: not its lowest ID ({min(ids)})")
    names: defaultdict[int, set[str]] = defaultdict(set)
    own_names: defaultdict[int, set[str]] = defaultdict(set)
    for row in rows:
        if isinstance(row, Team):
            names[row.group_id].add(row.group_name)
            own_names[row.group_id].add(row.name)
    for group, found in sorted(names.items()):
        if len(found) > 1:
            problems.append(f"{where} group {group}: {len(found)} group_names: {sorted(found)}")
        elif not found <= own_names[group]:
            problems.append(f"{where} group {group}: group_name {sorted(found)} is no name in it")
