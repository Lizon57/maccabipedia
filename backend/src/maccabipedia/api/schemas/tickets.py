"""The tickets and posters portals (T183, T193): every item of a portal's kinds, in one answer."""

from datetime import date
from typing import Literal

from pydantic import Field

from maccabipedia.api.schemas.common import Model, ResultName, Score
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import ItemKind

TicketGroupName = Literal["league", "cup", "international"]


class TicketGame(Model):
    id: int
    played_on: date
    opponent: str = Field(description="The club's name at the time of the game.")
    club_id: int = Field(description="The club's group ID, as in `clubs`.")
    competition: str
    group: TicketGroupName | None = Field(
        description="The competition's group: an official cup of no kind is `cup`; null for a "
        "friendly and the like."
    )
    score: Score | None
    result: ResultName | None
    final: bool


class TicketItem(Model):
    kind: ItemKind
    wiki_page_id: int = Field(description="The first file page: the item's picture.")
    played_on: date | None = Field(
        description="The first game's day; with no game, the date in the file's name."
    )
    seasons: list[str] = Field(description="Season labels (`2004/05`), oldest first.")
    search: str = Field(
        description="Opponents' names, seasons and the dates' spellings, as keys for matching."
    )
    games: list[TicketGame] = Field(description="None, one or two, by date.")


class TicketClub(Model):
    id: int
    name: str


class TicketList(Model):
    sport: Sport
    items: list[TicketItem] = Field(description="Newest first.")
    clubs: list[TicketClub] = Field(description="The clubs of the items' games, by name.")
