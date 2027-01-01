"""The library (T194): the list and an item's page. Pure (D65): the store gives the person's
career and the season's numbers, which are other pages' own."""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass

from maccabipedia.api.parts.facts import SportFacts
from maccabipedia.api.parts.links import Links
from maccabipedia.api.schemas.library import (
    LibraryBlock,
    LibraryList,
    LibraryPage,
    LibraryPerson,
    LibraryRow,
    LibrarySeason,
)
from maccabipedia.api.schemas.song import TextRun
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import LibraryItem, SongRun
from maccabipedia.text.names import match_key


@dataclass(frozen=True)
class Subject:
    """The person a biography is about and the page of his that we hold."""

    id: int
    name: str
    page: str  # `player` or `coach`
    sport: Sport


class LibraryIndex:
    """Every item, newest first, and what its texts link to."""

    def __init__(
        self,
        items: Mapping[Sport, Sequence[LibraryItem]],
        links: Links,
        facts: Mapping[Sport, SportFacts],
    ) -> None:
        ordered = sorted(
            ((sport, item) for sport, rows in items.items() for item in rows),
            key=lambda found: (
                found[1].year is None,
                -(found[1].year or 0),
                -found[1].wiki_page_id,
            ),
        )
        self._items = {item.id: (sport, item) for sport, item in ordered}
        self._links = links
        self._facts = facts

    def ids(self) -> list[int]:
        """Every item's registry ID, in order."""
        return sorted(self._items)

    def find(self, item_id: int) -> tuple[Sport, LibraryItem] | None:
        return self._items.get(item_id)

    def subject(self, sport: Sport, item: LibraryItem) -> Subject | None:
        """The person of a biography: by the link's own rules, else the one coach of the item's
        branch with that exact name."""
        if item.about is None:
            return None
        link = self._links.link(item.about)
        if link is not None and link.kind == "player" and link.id is not None:
            for branch in reversed(Sport):  # the sport `/players/{id}` shows
                if link.id in self._facts[branch].pages.players:
                    name = self._facts[branch].people[link.id].name
                    return Subject(link.id, name, "player", branch)
        named, rest = self._links.split_sport(item.about)
        facts = self._facts[named or sport]
        key = match_key(rest)
        coaches = [i for i in facts.pages.coaches if match_key(facts.people[i].name) == key]
        if len(coaches) != 1:
            return None
        return Subject(coaches[0], facts.people[coaches[0]].name, "coach", facts.sport)

    def season(self, sport: Sport, item: LibraryItem) -> str | None:
        """The slug of the reviewed season, when we hold its page."""
        return None if item.season is None else self._links.season_slug(sport, item.season)

    def rows(self) -> LibraryList:
        return LibraryList(items=[_row(sport, item) for sport, item in self._items.values()])

    def page(
        self, item_id: int, person: LibraryPerson | None, season: LibrarySeason | None
    ) -> LibraryPage:
        sport, item = self._items[item_id]
        return LibraryPage(
            **_row(sport, item).model_dump(),
            directors=item.directors,
            publisher=item.publisher,
            length=item.length,
            description=[
                LibraryBlock(
                    kind=block.kind,
                    runs=[self._run(run) for run in block.runs],
                    speaker=block.speaker,
                )
                for block in item.description
            ],
            person=person,
            season=season,
            more=[
                _row(other_sport, other)
                for other_sport, other in self._items.values()
                if other_sport is sport and other.shelf == item.shelf and other.id != item.id
            ],
        )

    def _run(self, run: SongRun) -> TextRun:
        return TextRun(
            text=run.text,
            bold=run.bold,
            url=run.url,
            link=self._links.link(run.link),
            source=run.source,
        )


def _row(sport: Sport, item: LibraryItem) -> LibraryRow:
    return LibraryRow(
        id=item.id,
        wiki_page_id=item.wiki_page_id,
        sport=sport,
        kind=item.kind,
        shelf=item.shelf,
        name=item.name,
        writers=item.writers,
        year=item.year,
    )
