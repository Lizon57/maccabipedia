"""The titles pages' answer (T75): the portal and the cabinet of every branch, one endpoint."""

from typing import Literal

from pydantic import Field

from maccabipedia.api.schemas.common import GameSummary, Model, TitleName
from maccabipedia.domain.enums import Sport

CupName = Literal["plate", "state_cup", "super_cup", "international", "other"]


class CupCount(Model):
    cup: CupName
    count: int = Field(description="Above 0.")


class TitleWin(Model):
    """One title (or one promotion) as a season page shows it."""

    label: str = Field(description="The edition when the season page holds two, else the season.")
    slug: str = Field(description="The season page's slug.")


class TitleShelf(Model):
    """The wins of one competition (every top league is one `אליפות המדינה` shelf)."""

    title: TitleName
    name: str
    cup: CupName = Field(description="How the title is drawn.")
    wins: list[TitleWin] = Field(description="Newest first.")


class SportTitles(Model):
    sport: Sport
    count: int = Field(description="Official titles won, promotions not counted.")
    groups: list[TitleShelf] = Field(
        description="Most wins first, ties by the player page's order."
    )
    promotions: list[TitleWin] = Field(
        description="Second-tier leagues won: not titles here, newest first."
    )


class LatestTitle(Model):
    sport: Sport
    name: str = Field(description="The competition's own name; a league is `אליפות המדינה`.")
    cup: CupName
    label: str
    slug: str
    game: GameSummary | None = Field(
        description="The game that won it, as the wiki marks it; null when none is marked."
    )


class TitlesPage(Model):
    sports: list[SportTitles] = Field(description="Every sport, in the order of `/api/sports`.")
    latest: list[LatestTitle] = Field(
        description="The newest titles of all sports, newest first: by the winning game's date, "
        "else by the end of the season."
    )
