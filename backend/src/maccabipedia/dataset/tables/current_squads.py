"""The current squads (T44): the wiki's hand-kept list of each sport, matched to its people.

A listed name is matched by ``match_key``. One who is in a lineup or an officials row is that
person; one with only a profile page becomes a person, under the key a later lineup will give him;
one who matches nobody is kept by name alone. Each of the last two is a warning.
"""

from collections.abc import Collection, Mapping, Sequence
from dataclasses import dataclass, field

from maccabipedia.cargo import config
from maccabipedia.cargo.config import CURRENT_SQUADS_TABLE
from maccabipedia.dataset.ids import IdRegistry
from maccabipedia.dataset.tables.common import Row
from maccabipedia.dataset.tables.people import People, key_of
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import SquadListEntry
from maccabipedia.tables import CURRENT_SQUAD, file_name
from maccabipedia.text.wikitext import name_list

TABLE = CURRENT_SQUADS_TABLE


@dataclass
class SquadLists:
    """Per sport: ``(name, person key)`` in the list's order; no key when nobody matched."""

    lists: dict[Sport, list[tuple[str, str | None]]] = field(default_factory=dict)
    warnings: list[str] = field(default_factory=list)


def collect(
    rows: Sequence[Row],
    known: Mapping[Sport, Collection[str]],
    profile_keys: Mapping[Sport, Collection[str]],
    people: People,
    problems: list[str],
) -> SquadLists:
    """``known``: the person keys of the lineups and officials; ``profile_keys``: those the
    sport's profile pages would have. New people are noted in ``people``."""
    found = SquadLists()
    by_title = {row.get("_pageName"): row for row in rows}
    for sport_config in config.SPORTS:
        sport, title = Sport(sport_config.sport), sport_config.squad_template
        row = by_title.get(title)
        try:
            names = name_list(str(row["wikitext"])) if row is not None else []
        except ValueError as error:
            problems.append(f"{title}: {error}")
            continue
        if not names:
            problems.append(f"{title}: no list of names")
            continue
        entries: list[tuple[str, str | None]] = []
        listed: set[str] = set()
        for name in names:
            key = key_of(sport, "maccabi", name)
            if key in listed:
                found.warnings.append(
                    f"{sport.value} current squad: {name!r} is listed twice, the first is kept"
                )
                continue
            listed.add(key)
            if key not in known[sport]:
                if key not in profile_keys[sport]:
                    found.warnings.append(
                        f"{sport.value} current squad: {name!r} matches nobody, shown by name"
                    )
                    entries.append((name, None))
                    continue
                people.note(sport, "maccabi", name)
                found.warnings.append(
                    f"{sport.value} current squad: {name!r} has a profile and no game yet, added"
                )
            entries.append((name, key))
        found.lists[sport] = entries
    return found


def rows(found: SquadLists, registry: IdRegistry) -> dict[str, list[SquadListEntry]]:
    """``<sport>/current_squad.json`` of every sport."""
    return {
        file_name(CURRENT_SQUAD, sport): [
            SquadListEntry(
                order=order, name=name, person_id=None if key is None else registry.id_of(key)
            )
            for order, (name, key) in enumerate(found.lists.get(sport, []), start=1)
        ]
        for sport in Sport
    }
