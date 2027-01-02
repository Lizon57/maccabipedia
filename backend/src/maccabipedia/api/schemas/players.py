"""Response models of the players portal (T44): all players, the current squad and the all-time
leaders of one sport, official games only (D82). Every person here is real, never a placeholder."""

from datetime import date
from typing import Literal

from pydantic import Field

from maccabipedia.api.schemas.common import Model, OriginName, PersonRef, PositionName, SeasonRef
from maccabipedia.api.schemas.leaders import LeaderKindName
from maccabipedia.api.schemas.titles import CupCount, CupName
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.leaders import LeaderStatName

OnSiteName = Literal["song", "stickers", "photos", "coach"]
# The choices of the lists' filters (`?position=`, `?cup=`, `?per=`).
PositionFilterName = Literal[PositionName, "none"]
TitleFilterName = Literal["plate", "state_cup", "international", "other"]
PerName = Literal["game"]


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
        description="The name and the foreign name as keys for matching, joined by a space."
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
    origin: OriginName | None
    in_squad: bool = Field(description="In the wiki's hand-kept current squad list.")
    titles: int = Field(description="Official titles, promotions not counted (`TitledPlayer`).")
    cups: list[CupCount] = Field(description="The same titles by the cup drawn, in a fixed order.")
    on_site: list[OnSiteName] = Field(
        description="What the site has of him: a song, stickers and cards, photos, a coach page."
    )


class PlayerList(Model):
    sport: Sport
    players: list[PlayerRow] = Field(description="Most games first, then by name.")


class SquadMember(Model):
    """A name of the wiki's hand-kept squad list."""

    name: str
    player_id: int | None = Field(description="Null when he has no player page.")
    number: int | None = Field(
        description="The one he was listed with most this season; football: else his main number."
    )
    position: PositionName | None
    birth_date: str | None = Field(
        description="As stored: `1987-07-25`, or only the year (`1909`) when that is all known."
    )
    height_cm: int | None
    origin: OriginName | None
    games: int = Field(description="Official games of all time; 0 when he has none.")


class CurrentSquad(Model):
    sport: Sport
    season: SeasonRef = Field(description="The sport's newest listed season.")
    coach: PersonRef | None = Field(description="The coach of the latest official game.")
    players: list[SquadMember] = Field(
        description="In the page's order: by position, then shirt number."
    )


class PlayerLeaderRow(Model):
    person_id: int = Field(description="A person of the answer's `people`.")
    value: int | float = Field(
        description="Above 0. An average (`per=game`) has 2 decimals in football, else 1."
    )
    partial: bool = Field(description="Some game of his in this kind lacks the stat.")


class PlayerLeaderKind(Model):
    kind: LeaderKindName = Field(description="`all`: every official game.")
    count: int = Field(description="Everyone above 0 of those asked for; 0 for an empty list.")
    recorded: bool = Field(
        description="Somebody has the stat in this kind with no filter: the filters never remove "
        "a tab."
    )
    least: int | None = Field(
        description="`per=game`: the least games with the stat recorded to be listed; else null."
    )
    rows: list[PlayerLeaderRow] = Field(description="The first 7, best first.")


class PlayerLeaderList(Model):
    stat: LeaderStatName
    kinds: list[PlayerLeaderKind] = Field(
        description="Always four: `all`, league, cup, international."
    )


class PlayerLeaders(Model):
    sport: Sport
    people: list[PersonRef] = Field(description="Each person of the rows, once.")
    lists: list[PlayerLeaderList] = Field(
        description="The sport's lists, in the page's order; `per=game` has no appearances."
    )
    decades: list[int] = Field(description="The sport's decades (`when`), newest first.")


class PlayerLeadersFull(Model):
    """One list, everyone in it."""

    people: list[PersonRef] = Field(description="Each person of the rows, once.")
    kind: LeaderKindName
    stat: LeaderStatName
    count: int
    rows: list[PlayerLeaderRow] = Field(description="Everyone above 0, best first.")


class TitledPlayer(Model):
    id: int
    name: str
    first_year: int = Field(description="The year of his first official game.")
    last_year: int = Field(description="The year of his last one.")
    current: bool = Field(description="He played in the sport's newest known season.")
    titles: int = Field(
        description="Every official title of a season he took part in, as on his player page; "
        "promotions are not counted, as in the trophy cabinet. With `cup`: of that cup alone."
    )
    cups: list[CupCount] = Field(description="All his titles by the cup drawn, in a fixed order.")


class PlayerTitles(Model):
    """The sport's most titled players: the first 5, or everyone."""

    sport: Sport
    count: int = Field(description="Everyone with a title, of those asked for.")
    cups: list[CupName] = Field(description="The kinds of cup anyone has, in a fixed order.")
    decades: list[int] = Field(description="The sport's decades (`when`), newest first.")
    players: list[TitledPlayer] = Field(
        description="Most titles first, a tie by more games, then name."
    )
