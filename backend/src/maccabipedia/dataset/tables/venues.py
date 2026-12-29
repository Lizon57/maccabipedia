"""The ``venues.json`` table: one space for all sports, a lookup name beats a game's value."""

from collections.abc import Sequence

from maccabipedia.dataset.ids import IdRegistry, venue_key
from maccabipedia.dataset.tables import groups, venue_pages
from maccabipedia.dataset.tables.common import SPORT_ORDER, Lookup, Row, text
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Venue
from maccabipedia.text.names import match_key

VenueNames = dict[str, tuple[int, str]]  # match_key -> (priority, name)

# Volleyball's venue lookup leaves `OriginalName` empty and keeps the name in `CurrentName`.
NAME_COLUMN: dict[Sport, str] = {Sport.VOLLEYBALL: "CurrentName"}


def lookup(sport: Sport, rows: Sequence[Row]) -> Lookup:
    """The sport's venue lookup, indexed by the column that holds its names."""
    column = NAME_COLUMN.get(sport)
    if column is None:
        return Lookup(rows)
    return Lookup([{**row, "OriginalName": row.get(column)} for row in rows])


def collect(
    venue_names: VenueNames, venue_lookup: Lookup, venue_name: str | None, sport_index: int
) -> None:
    """Add a game's venue; earlier sports win ties."""
    if venue_name is None:
        return
    venue_key_ = match_key(venue_name)
    row = venue_lookup.unique(venue_key_)
    looked_up = text(row.get("OriginalName")) if row is not None else None
    # A lookup name beats a game's value; earlier sports win ties.
    priority = sport_index if looked_up else len(SPORT_ORDER) + sport_index
    name = looked_up or venue_name
    if venue_key_ not in venue_names or priority < venue_names[venue_key_][0]:
        venue_names[venue_key_] = (priority, name)


def rows(
    venue_names: VenueNames, registry: IdRegistry, details: venue_pages.VenueDetails
) -> list[Venue]:
    ids = {k: registry.id_of(venue_key(k)) for k in venue_names}
    group_of = groups.group_ids({ids[k]: groups.venue_label(k) for k in venue_names})
    found: list[Venue] = []
    for key, (_, name) in venue_names.items():
        place = details.of(key)
        found.append(
            Venue(
                id=ids[key],
                name=name,
                group_id=group_of[ids[key]],
                group_name=groups.venue_name(name),
                city=place.city,
                country=place.country,
                opened=place.opened,
                seats=place.seats,
            )
        )
    return sorted(found, key=lambda r: r.id)
