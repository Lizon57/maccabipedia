"""Response models of the game page: the boxscore, one contract for every sport (T15, D60)."""

from datetime import date

from pydantic import Field

from maccabipedia.api.schemas.common import GameSummary, Model, PersonRef, Score, SeasonRef, TeamRef
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import EventHow, EventName, ItemKind, PeriodKind, SideName


class GameLink(Model):
    id: int
    played_on: date
    season: SeasonRef
    opponent: TeamRef


# A part a sport lacks is `[]` or null.
class BasketballLine(Model):
    """A player's stat line, as the wiki stores it (2-pointers apart from 3-pointers). A stat
    is null when the game did not record it (`known.recorded_stats`)."""

    minutes: int | None
    points: int | None
    two_made: int | None
    two_att: int | None
    three_made: int | None
    three_att: int | None
    ft_made: int | None
    ft_att: int | None
    rebounds: int | None
    assists: int | None
    steals: int | None
    blocks: int | None
    turnovers: int | None
    fouls: int | None


class PlayerLine(Model):
    line: int = Field(
        description="Unique within the game, across both sides (two people can share a name)."
    )
    person: PersonRef
    number: int | None = Field(description="Shirt number; null when unknown.")
    starter: bool | None = Field(
        description="Null when the wiki does not flag starters, and for a football player who has "
        "only event rows (no lineup or bench row)."
    )
    captain: bool
    goalkeeper: bool | None = Field(description="Football only; null in the other sports.")
    played: bool | None = Field(
        description="Basketball and volleyball: whether the player took part (the `לא שיחקו` "
        "line); null in football."
    )
    basketball: BasketballLine | None = Field(description="Basketball only.")
    points: int | None = Field(
        description="Volleyball only: the player's points; null for a side with no recorded points."
    )


class Side(Model):
    side: SideName
    team_name: str
    coach: PersonRef | None
    total_points: int | None = Field(
        description="Volleyball: the sum of the side's set points; null in the other sports."
    )
    players: list[PlayerLine] = Field(description="In the wiki's order.")


class Period(Model):
    kind: PeriodKind
    number: int = Field(
        description="Counts within its kind: quarters 1-4, overtimes 1-4, sets 1-5, golden set 1."
    )
    maccabi: int
    opponent: int


class FootballEvent(Model):
    line: int = Field(description="The `PlayerLine.line` of the player, on `side`.")
    side: SideName = Field(description="The side of the player's line.")
    event: EventName
    how: EventHow | None = Field(description="Goals only.")
    minute: int | None = Field(description="Null when unknown.")
    counts_for: SideName | None = Field(
        description="Goals only: the side the goal counts for (an own goal counts for the other)."
    )
    score_after: Score | None = Field(
        description="Goals only: the running score, Maccabi first. Null on every goal unless "
        "every goal has a minute and the goals add up to the played score."
    )


class Boxscore(Model):
    sides: list[Side] = Field(description="Two: Maccabi first, then the opponent.")
    periods: list[Period] = Field(
        description="Basketball and volleyball; empty when a period is unknown."
    )
    events: list[FootballEvent] = Field(description="Football only, in the wiki's order.")
    extra_time: bool | None = Field(
        description="Football only: a minute above 100 occurs; null with no player rows."
    )


class GameItem(Model):
    """A collectible of this game (T182)."""

    kind: ItemKind
    wiki_page_id: int = Field(
        description="The wiki's file page of its picture, a programme's first page: the key of the "
        "stored pictures."
    )


class GameDetail(GameSummary):
    sport: Sport
    season: SeasonRef
    crowd: int | None
    played_score: Score | None
    wiki_page_id: int
    wiki_page_name: str
    opponent_has_page: bool = Field(
        description="`GET /api/sports/{sport}/opponents/{id}` answers for the opponent's `id` "
        "(T19): false for a club met only in friendlies."
    )
    venue_page_id: int | None = Field(
        description="`GET /api/sports/{sport}/venues/{id}` answers for it (T148): the place's "
        "group ID, not `venue.id`; null when the place has no page or is unknown."
    )
    competition_page_id: int | None = Field(
        description="`GET /api/sports/{sport}/competitions/{id}` answers for it (T134): the "
        "competition's group ID, not `competition.id`; null when it has no page (unofficial)."
    )
    previous: GameLink | None
    next: GameLink | None
    items: list[GameItem] = Field(
        description="The collectibles tagged with this game: tickets, posters, programmes, scarves."
    )
    boxscore: Boxscore | None = Field(
        description=(
            "Lineups, events and period scores. Sides may have no players: a known coach or "
            "period scores still show. Null when the game has nothing at all, or is awarded "
            "with no player rows."
        )
    )
