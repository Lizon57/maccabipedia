"""The game search (T13): what is asked (`SearchQuery`, not part of the answers) and its answers."""

from dataclasses import dataclass
from typing import Literal

from pydantic import Field

from maccabipedia.api.schemas.common import (
    CompetitionKindName,
    HomeAwayName,
    ListedGame,
    Model,
    ResultName,
)
from maccabipedia.domain.search import MarginName as MarginName
from maccabipedia.domain.search import StageName as StageName

SortName = Literal["old", "win", "loss"]
OfficialName = Literal["all"]
# The filters whose lists of choices are too long for every page: asked for when opened.
LongFilterName = Literal["opponent", "competition", "season", "venue", "coach"]


@dataclass(frozen=True)
class SearchQuery:
    """One search of one sport. None: not chosen."""

    opponent: int | None = None  # a club's group ID
    competition: int | None = None  # a competition's group ID
    kind: CompetitionKindName | None = None
    stage: StageName | None = None
    place: HomeAwayName | None = None
    result: ResultName | None = None
    season: str | None = None  # slug
    decade: int | None = None  # its first year, `1990`
    venue: int | None = None  # a place's group ID
    coach: int | None = None  # a person ID: Maccabi's head coach
    margin: MarginName | None = None
    official: OfficialName | None = None  # None: official games only
    sort: SortName | None = None  # None: newest first
    limit: int = 30


class FoundRecord(Model):
    """The record of the games found. Unlike `Record` it counts friendlies too, when
    `official=all` asks for them."""

    games: int
    wins: int
    draws: int
    losses: int
    no_result: int = Field(description="Games with no shown score.")
    scored: int = Field(description="Goals / points / sets scored.")
    conceded: int = Field(description="Goals / points / sets conceded.")
    clean_sheets: int = Field(description="Games whose shown score has 0 for the opponent.")


class ChosenNames(Model):
    """The names of the chosen things that the address gives only as an ID or a slug; null when
    that filter is not chosen. A club, competition or place: its group's one name."""

    opponent: str | None
    competition: str | None
    season: str | None = Field(description="The season's label (`1990/91`).")
    venue: str | None
    coach: str | None


class Choice(Model):
    value: str = Field(description="What the query takes.")
    games: int = Field(
        description="The games left with this value and the other filters as they are; the "
        "filter's own chosen value is put aside. `kind` and `competition` are one pair, `season` "
        "and `decade` another: a filter of a pair puts aside both. 0: cannot be pressed."
    )


class ShortChoices(Model):
    """Every value of each short filter, those with no game too, in a fixed order."""

    kind: list[Choice] = Field(description="league, cup, international, other.")
    stage: list[Choice] = Field(description="final, semi, quarter, last16.")
    place: list[Choice] = Field(description="home, away, neutral, radius.")
    result: list[Choice] = Field(description="win, draw, loss.")
    decade: list[Choice] = Field(
        description="The decades (`1990`) of the sport's seasons with games, newest first; by "
        "the year the season began."
    )
    margin: list[Choice] = Field(
        description="close, big, huge (a huge game is also big); volleyball has no huge."
    )


class GameSearch(Model):
    chosen: ChosenNames
    total: int = Field(description="The games found, also those beyond `limit`.")
    record: FoundRecord
    first: ListedGame | None = Field(description="The earliest game found; null when none.")
    last: ListedGame | None = Field(description="The latest game found; null when none.")
    biggest_win: ListedGame | None = Field(
        description="Of the games found; null when none is a win by the played score."
    )
    games: list[ListedGame] = Field(
        description="The first `limit` games found, in the order of `sort`: newest first; `old`: "
        "oldest first; `win` / `loss`: the biggest first, then the other games newest first."
    )
    choices: ShortChoices


class NamedChoice(Choice):
    name: str
    search: str = Field(
        description="Every name it had as keys for matching, joined by a space, the shown first."
    )


class GameChoices(Model):
    """A long filter's whole list: every value the sport's games have, those with no game under
    the other filters too. Most games first, then by name; seasons newest first."""

    choices: list[NamedChoice]
