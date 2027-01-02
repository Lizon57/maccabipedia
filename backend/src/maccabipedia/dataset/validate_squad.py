"""Checks on the squad tables (T30): ``<sport>/profiles.json`` and, for basketball and
volleyball, ``season_captains.json``, ``season_staff.json`` and ``season_articles.json``.
Called by ``validate.check``."""

from collections.abc import Collection, Mapping, Sequence
from datetime import date
from typing import Protocol

from pydantic import BaseModel

from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Person, Season
from maccabipedia.domain.season_slug import season_slug
from maccabipedia.domain.squad import MAX_SHIRT_NUMBER, POSITION_OF_CODE
from maccabipedia.tables import (
    CURRENT_SQUAD,
    PROFILES,
    SEASON_ARTICLES,
    SEASON_CAPTAINS,
    SEASON_STAFF,
    Table,
)


class Loader(Protocol):
    """Reads one single-file table of a sport and counts its rows, reporting problems."""

    def __call__[M: BaseModel](self, table: Table[M], sport: Sport) -> list[M]: ...


def _is_partial_date(value: str) -> bool:
    """A real day (`1987-07-25`) or only a year (`1909`)."""
    try:
        if len(value) == 4:
            return value.isdecimal()
        return date.fromisoformat(value) is not None
    except ValueError:
        return False


def check(
    sport: Sport,
    load: Loader,
    people: Sequence[Person],
    opponents: Collection[int],
    season_by_id: Mapping[int, Season],
    lineup_people: Mapping[str, Collection[int]],
    problems: list[str],
) -> None:
    """Validate the sport's squad tables.

    ``opponents``: the IDs on an opponent's side. ``lineup_people``: season file stem
    (``1976-77``) -> the IDs of the Maccabi people in that season's lineups.
    """
    person_ids = {person.id for person in people}

    def person_ok(where: str, person_id: int) -> None:
        if person_id not in person_ids:
            problems.append(f"{where}: person {person_id} does not exist")
        elif person_id in opponents:
            problems.append(f"{where}: person {person_id} is an opponent's")

    profiles = load(PROFILES, sport)
    allowed = set(POSITION_OF_CODE[sport].values())
    texts = ("foreign_name", "birth_city", "birth_country")
    seen_people: set[int] = set()
    seen_pages: set[int] = set()
    for profile in profiles:
        where = f"{sport.value} profiles.json person {profile.person_id}"
        person_ok(where, profile.person_id)
        if profile.person_id in seen_people:
            problems.append(f"{where}: appears twice")
        seen_people.add(profile.person_id)
        if profile.wiki_page_id in seen_pages:
            problems.append(f"{where}: wiki_page_id {profile.wiki_page_id} appears twice")
        seen_pages.add(profile.wiki_page_id)
        if profile.position is not None and profile.position not in allowed:
            problems.append(f"{where}: position {profile.position.name} is not a {sport.value} one")
        for name in texts:
            value = getattr(profile, name)
            if value is not None and (not value or value != " ".join(value.split())):
                problems.append(f"{where}: {name} is empty or has stray spaces")
        for name in ("birth_date", "death_date"):
            value = getattr(profile, name)
            if value is not None and not _is_partial_date(value):
                problems.append(f"{where}: {name} {value!r} is not a date or a year")
        if profile.height_cm is not None and not 100 <= profile.height_cm <= 250:
            problems.append(f"{where}: height {profile.height_cm} cm is out of range")
        number = profile.main_number
        if number is not None and (
            sport is not Sport.FOOTBALL or not 1 <= number <= MAX_SHIRT_NUMBER
        ):
            problems.append(f"{where}: main number {number} is not a football shirt number")
        if profile.foot is not None and sport is not Sport.FOOTBALL:
            problems.append(f"{where}: a foot is football only")
        if profile.birth_date and profile.death_date and profile.death_date < profile.birth_date:
            problems.append(f"{where}: died before he was born")
    if [p.person_id for p in profiles] != sorted(p.person_id for p in profiles):
        problems.append(f"{sport.value} profiles.json: rows are not sorted by person_id")

    current = load(CURRENT_SQUAD, sport)
    if [entry.order for entry in current] != list(range(1, len(current) + 1)):
        problems.append(f"{sport.value} current_squad.json: the order is not 1..n")
    for entry in current:
        if entry.person_id is not None:
            person_ok(f"{sport.value} current_squad.json {entry.order}", entry.person_id)

    if sport not in SEASON_CAPTAINS.sports:
        return

    stems = {season.id: season_slug(season.label) for season in season_by_id.values()}
    captains = load(SEASON_CAPTAINS, sport)
    keys = [(c.season_id, c.person_id) for c in captains]
    if keys != sorted(set(keys)):
        problems.append(f"{sport.value} season_captains.json: rows are not sorted and unique")
    for captain in captains:
        where = f"{sport.value} season_captains.json season {captain.season_id}"
        if captain.season_id not in season_by_id:
            problems.append(f"{where}: season does not exist")
            continue
        person_ok(where, captain.person_id)
        if captain.person_id not in lineup_people.get(stems[captain.season_id], ()):
            problems.append(f"{where}: person {captain.person_id} is not in the season's lineups")

    staff = load(SEASON_STAFF, sport)
    lines: dict[int, list[int]] = {}
    for member in staff:
        where = f"{sport.value} season_staff.json season {member.season_id} line {member.line}"
        if member.season_id not in season_by_id:
            problems.append(f"{where}: season does not exist")
        if not member.name or member.name != " ".join(member.name.split()):
            problems.append(f"{where}: name is empty or has stray spaces")
        if member.role is not None and (
            not member.role or member.role != " ".join(member.role.split())
        ):
            problems.append(f"{where}: role is empty or has stray spaces")
        lines.setdefault(member.season_id, []).append(member.line)
    if [(s.season_id, s.line) for s in staff] != sorted((s.season_id, s.line) for s in staff):
        problems.append(f"{sport.value} season_staff.json: rows are not sorted")
    for season_id, numbers in lines.items():
        if numbers != list(range(1, len(numbers) + 1)):
            problems.append(f"{sport.value} season_staff.json season {season_id}: lines not 1..n")

    place: tuple[int, int] = (0, 0)  # season and line of the row before
    for article in load(SEASON_ARTICLES, sport):
        where = f"{sport.value} season_articles.json season {article.season_id} line {article.line}"
        if article.season_id not in season_by_id:
            problems.append(f"{where}: season does not exist")
        if not article.title.strip() or article.source == "":
            problems.append(f"{where}: title or source is empty")
        if not article.url.startswith(("https://", "http://")):
            problems.append(f"{where}: not an http address")
        next_line = place[1] + 1 if article.season_id == place[0] else 1
        if article.season_id < place[0] or article.line != next_line:
            problems.append(f"{where}: rows are not sorted, or lines not 1..n")
        place = (article.season_id, article.line)
