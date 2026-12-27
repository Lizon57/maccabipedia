"""Response models of the players portal (T44): all players, the current squad and the all-time
leaders of one sport, official games only (D82). Every person here is real, never a placeholder."""

from datetime import date

from pydantic import Field

from maccabipedia.api.schemas.common import Model, PersonRef, PositionName, SeasonRef
from maccabipedia.api.schemas.leaders import LeaderKindName, LeaderStatName
from maccabipedia.domain.enums import Sport


class PlayerSpell(Model):
    """One period at Maccabi, as the player page splits them."""

    first_year: int = Field(description="The year of its first game.")
    last_year: int = Field(description="The year of its last game.")
    current: bool = Field(
        description="No known season of the sport comes after his last one (still at Maccabi)."
    )


class PlayerRow(Model):
    id: int = Field(description="`GET /api/players/{id}` answers for him.")
    name: str
    search: str = Field(
        description="The name and the foreign name, normalised for matching and joined by `|`."
    )
    position: PositionName | None
    spells: list[PlayerSpell] = Field(description="Oldest first.")
    seasons: int = Field(description="Seasons he played in.")
    decades: list[int] = Field(
        description="The decades (`1990`) in which a season he played began, oldest first."
    )
    games: int = Field(description="Official games he took part in.")
    scored: int | None = Field(
        description="Goals (football) or points, as the player page's total; null when unknown."
    )
    scored_partial: bool = Field(description="`scored` misses some of his games.")
    last_game: date


class PlayerList(Model):
    sport: Sport
    players: list[PlayerRow] = Field(description="Most games first, then by name.")


class SquadMember(Model):
    """A name of the wiki's hand-kept squad list."""

    name: str
    player_id: int | None = Field(description="Null when he has no player page.")
    number: int | None = Field(
        description="Football: his main number. Else the one he wore most this season."
    )
    position: PositionName | None
    birth_date: str | None = Field(
        description="As stored: `1987-07-25`, or only the year (`1909`) when that is all known."
    )
    height_cm: int | None
    home_player: bool
    naturalized: bool
    foreign: bool


class CurrentSquad(Model):
    sport: Sport
    season: SeasonRef = Field(description="The sport's newest listed season.")
    coach: PersonRef | None = Field(description="The coach of the latest official game.")
    players: list[SquadMember] = Field(
        description="In the page's order: by position, then shirt number."
    )


class PlayerLeaderRow(Model):
    person_id: int = Field(description="A person of the answer's `people`.")
    value: int = Field(description="Above 0.")
    partial: bool = Field(description="Some game of his in this kind lacks the stat.")


class PlayerLeaderKind(Model):
    kind: LeaderKindName = Field(description="`all`: every official game.")
    count: int = Field(description="Everyone above 0; 0 for an empty list.")
    rows: list[PlayerLeaderRow] = Field(description="The first 7, best first.")


class PlayerLeaderList(Model):
    stat: LeaderStatName
    kinds: list[PlayerLeaderKind] = Field(
        description="Always four: `all`, league, cup, international."
    )


class PlayerLeaders(Model):
    sport: Sport
    people: list[PersonRef] = Field(description="Each person of the rows, once.")
    lists: list[PlayerLeaderList] = Field(description="The sport's lists, in the page's order.")


class PlayerLeadersFull(Model):
    """One list, everyone in it."""

    people: list[PersonRef] = Field(description="Each person of the rows, once.")
    kind: LeaderKindName
    stat: LeaderStatName
    count: int
    rows: list[PlayerLeaderRow] = Field(description="Everyone above 0, best first.")
