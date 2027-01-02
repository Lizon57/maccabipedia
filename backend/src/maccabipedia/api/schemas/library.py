"""Response models of the library (T194): the list and one item's page."""

from typing import Literal

from pydantic import Field

from maccabipedia.api.schemas.common import LibraryRow, Model
from maccabipedia.api.schemas.player import CareerSummary
from maccabipedia.api.schemas.song import TextRun


class LibraryList(Model):
    items: list[LibraryRow] = Field(
        description="Every item of both branches, newest first; unknown year last."
    )


class LibraryBlock(Model):
    kind: Literal["paragraph", "quote"]
    runs: list[TextRun]
    speaker: str | None = Field(description="Who said a quote.")


class LibraryPerson(Model):
    """The person a biography is about, when we hold a page of him."""

    id: int
    name: str
    page: Literal["player", "coach"] = Field(
        description="His player page, else his coach page: which one `career` sums up."
    )
    career: CareerSummary


class LibrarySeason(Model):
    """The season an item reviews, when we hold its page."""

    label: str
    slug: str
    games: int = Field(description="Official games.")
    titles: int


class LibraryPage(LibraryRow):
    directors: str | None
    publisher: str | None
    length: int | None = Field(description="A book's pages, a film's minutes.")
    description: list[LibraryBlock]
    person: LibraryPerson | None
    season: LibrarySeason | None
    more: list[LibraryRow] = Field(
        description="The other items of its branch's shelf, newest first."
    )
