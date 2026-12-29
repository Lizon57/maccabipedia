"""The wiki's venue pages (T146): where a place is, when it opened and how many seats it has.

Every page is one template call (`אצטדיון כדורגל`, `מגרש כדורסל`, `מתקן כדורעף`). A page is
matched to our venues by its title, without the sport's namespace and a last bracket that is only
`(מגרש)` or `(אולם)`; when no title fits a venue, by its `שם להצגה`, then its `שם מלא`.

The venues are shared by the sports, so one name may have a page in two of them, and a place with
several names (`SAME_VENUE`) may have a page for each. A detail on which the pages disagree is left
out, with a warning: no answer is better than a doubtful one. So is an opening year later than our
first official game there (the places of the old friendlies are themselves doubtful).
"""

import re
from collections import defaultdict
from collections.abc import Callable, Collection, Mapping, Sequence
from dataclasses import dataclass, field

from maccabipedia.cargo.config import SPORTS, VENUE_PAGES_TABLE
from maccabipedia.corrections.venue_places import VENUE_PLACES
from maccabipedia.dataset.tables import groups
from maccabipedia.dataset.tables.common import Row
from maccabipedia.text.names import canonical_text, match_key
from maccabipedia.text.wikitext import plain_text, strip_comments, templates

TABLE = VENUE_PAGES_TABLE

_KIND_BRACKETS = re.compile(r"\s*\((?:מגרש|אולם)\)$")
_YEAR = re.compile(r"(?<!\d)(?:18|19|20)\d\d(?!\d)")
_SEATS = re.compile(r"\d{1,3}(?:,\d{3})+|\d+")
_LOCATION, _SEATS_KEY = "מיקום", "מספר מקומות"
_OPENED_KEYS = ("שנת הקמה", "תאריך הקמה", "הקמה")
_NAME_KEYS = ("שם להצגה", "שם מלא")


@dataclass(frozen=True)
class Place:
    city: str | None = None
    country: str | None = None
    opened: int | None = None
    seats: int | None = None


@dataclass
class VenueDetails:
    by_label: dict[str, Place] = field(default_factory=dict)  # the venue group's label
    warnings: list[str] = field(default_factory=list)

    def of(self, venue_key: str) -> Place:
        """The place of a venue name's ``match_key``; an empty one when it has no page."""
        return self.by_label.get(groups.venue_label(venue_key), Place())


def page_name(title: str) -> str:
    """The place's name in a page title: no namespace, no `(מגרש)` / `(אולם)`."""
    name = canonical_text(title)
    for sport in SPORTS:
        if sport.season_page_prefix:
            name = name.removeprefix(sport.season_page_prefix)
    return _KIND_BRACKETS.sub("", name)


def _split(location: str) -> list[str]:
    return [part for each in location.split(",") if (part := each.strip())]


def _city_and_country(location: str, countries: Collection[str]) -> tuple[str | None, str | None]:
    """`תל אביב-יפו, ישראל`. One word alone is a country when another page has it as one."""
    if location in VENUE_PLACES:
        return VENUE_PLACES[location]
    parts = _split(location)
    if len(parts) > 1:
        return parts[0], parts[-1]
    if not parts:
        return None, None
    return (None, parts[0]) if parts[0] in countries else (parts[0], None)


def _one[T](values: Sequence[T | None], disagree: Callable[[], None]) -> T | None:
    known = {value for value in values if value is not None}
    if len(known) > 1:
        disagree()
        return None
    return next(iter(known), None)


def collect(
    rows: Sequence[Row], first_years: Mapping[str, int | None], problems: list[str]
) -> VenueDetails:
    """The places of our venues. ``first_years``: the ``match_key`` of every venue name -> the
    year of its first official game, None for none. A page with no template is a problem; one that
    fits no venue of ours is only counted."""
    details = VenueDetails()
    first_of: dict[str, int] = {}  # by the venue group's label
    for name_key, year in first_years.items():
        if year is not None:
            label = groups.venue_label(name_key)
            first_of[label] = min(year, first_of.get(label, year))
    # A shown name counts too: it may be one that no game uses.
    venue_keys = {*first_years, *map(groups.venue_label, first_years)}
    pages: list[tuple[str, dict[str, str]]] = []
    for row in rows:
        title, wikitext = str(row.get("_pageName")), row.get("wikitext")
        calls = templates(strip_comments(wikitext)) if isinstance(wikitext, str) else []
        if not calls:
            problems.append(f"{row.get('_pageID')}: venue page {title!r} has no template")
            continue
        pages.append((title, {key: plain_text(value) for key, value in calls[0].named.items()}))
    countries = {
        parts[-1]
        for _, named in pages
        if len(parts := _split(named.get(_LOCATION, ""))) > 1
        and named[_LOCATION] not in VENUE_PLACES
    }

    titled = {match_key(page_name(title)) for title, _ in pages}
    found: defaultdict[str, list[Place]] = defaultdict(list)
    unmatched: list[str] = []
    for title, named in pages:
        own = match_key(page_name(title))
        others = (match_key(named.get(key, "")) for key in _NAME_KEYS)
        # A page never takes a venue that has a page of that very title.
        key = (
            own
            if own in venue_keys
            else next((k for k in others if k in venue_keys and k not in titled), None)
        )
        if key is None:
            unmatched.append(page_name(title))
            continue
        city, country = _city_and_country(named.get(_LOCATION, ""), countries)
        years = (_YEAR.search(named.get(each, "")) for each in _OPENED_KEYS)
        seats = _SEATS.search(named.get(_SEATS_KEY, ""))
        found[groups.venue_label(key)].append(
            Place(
                city=city,
                country=country,
                opened=next((int(year[0]) for year in years if year), None),
                seats=int(seats[0].replace(",", "")) or None if seats else None,
            )
        )

    for label, places in sorted(found.items()):

        def disagree(what: str, name: str = label) -> Callable[[], None]:
            return lambda: details.warnings.append(
                f"venue pages: {name}: its pages disagree about the {what}, left out"
            )

        opened = _one([place.opened for place in places], disagree("opening year"))
        first = first_of.get(label)
        if opened is not None and first is not None and opened > first:
            details.warnings.append(
                f"venue pages: {label}: opened in {opened}, after our first game there in "
                f"{first}, left out"
            )
            opened = None
        details.by_label[label] = Place(
            city=_one([place.city for place in places], disagree("city")),
            country=_one([place.country for place in places], disagree("country")),
            opened=opened,
            seats=_one([place.seats for place in places], disagree("seats")),
        )
    if unmatched:
        details.warnings.append(
            f"venue pages: {len(unmatched)} pages fit no venue of our games: "
            f"{', '.join(sorted(unmatched))}"
        )
    return details
