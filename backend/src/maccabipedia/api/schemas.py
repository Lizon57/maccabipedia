"""Response models: the API contract (OpenAPI, and the TS types T05 generates from it)."""

from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from maccabipedia.domain.enums import Sport

# A season slug: "1976-77" for a two-year season, "1937" for a single-year one (Q1).
SEASON_SLUG_PATTERN = r"^\d{4}(-\d{2})?$"

HomeAwayName = Literal["home", "away", "neutral", "radius"]
ResultName = Literal["win", "draw", "loss"]
AwardedName = Literal["win", "loss"]
PenaltiesName = Literal["won", "lost"]
TitleName = Literal["championship", "trophy"]
CompetitionKindName = Literal["league", "cup", "international", "other"]


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class Health(_Model):
    status: Literal["ok"]
    data_version: str  # opaque: compare for equality only (the static store: manifest hash)
    openapi_sha256: str  # SHA-256 of this app's spec, as `mp-api openapi` writes it


class ErrorResponse(_Model):
    detail: str


class SportSummary(_Model):
    sport: Sport
    season_count: int
    game_count: int


class SeasonRef(_Model):
    id: int
    label: str
    slug: str
    start_year: int


class TeamRef(_Model):
    id: int
    name: str


class CompetitionRef(_Model):
    id: int
    name: str
    official: bool = Field(description="The wiki's `Competitions.Official` flag.")
    kind: CompetitionKindName = Field(
        description="From the competition's flags; `other` when it has none."
    )


class VenueRef(_Model):
    id: int
    name: str


class Score(_Model):
    maccabi: int
    opponent: int


class Record(_Model):
    """A season's record over its **official** games only, as the wiki counts it (D82)."""

    games: int = Field(description="Official games.")
    wins: int
    draws: int
    losses: int
    no_result: int = Field(description="Official games with no shown score.")
    scored: int = Field(description="Goals / points / sets scored, official games.")
    conceded: int = Field(description="Goals / points / sets conceded, official games.")
    clean_sheets: int = Field(
        description="Official games whose shown score has 0 for the opponent (awarded wins count)."
    )


class SeasonSummary(_Model):
    season: SeasonRef
    record: Record


class GameSummary(_Model):
    id: int
    played_on: date
    kickoff: str | None
    competition: CompetitionRef
    fixture: str | None
    opponent: TeamRef
    home_away: HomeAwayName | None = Field(description="Null when the wiki leaves it blank.")
    venue: VenueRef | None
    score: Score | None
    result: ResultName | None
    awarded: AwardedName | None
    penalties: PenaltiesName | None
    title: TitleName | None = Field(
        description="The title this game won, as the wiki marks it (also when drawn or lost); "
        "null for any other game."
    )


class Achievement(_Model):
    """One entry of the season's shelf (the wiki's `הישגים`), official competitions only."""

    competition: CompetitionRef
    stage: str | None = Field(
        description="The stage reached, as the wiki writes it; null when a title was won "
        "or the stage is unknown."
    )
    title: TitleName | None = Field(description="Null when the competition was not won.")


class PersonRef(_Model):
    id: int
    name: str
    placeholder: bool = Field(
        description="The wiki's stand-in for an unknown player (`לא-ידוע-…`): show `לא ידוע`."
    )


# The season squad (T30): who played, who coached. Official games only (D82).
PositionName = Literal[
    "goalkeeper",
    "defender",
    "midfielder",
    "attacker",
    "guard",
    "forward",
    "center",
    "libero",
    "outside_hitter",
    "setter",
    "middle_blocker",
    "opposite",
]


class SquadCoach(_Model):
    person: PersonRef
    first_game: date = Field(description="The first official game of the season he coached.")
    last_game: date
    games: int
    wins: int = Field(description="By the site's result rule: a shoot-out decides.")
    draws: int = Field(description="Always 0 in basketball and volleyball.")
    losses: int


class SquadStaff(_Model):
    """A non-coach staff member, from the season page's text (volleyball only today)."""

    name: str
    role: str | None


class SquadPlayer(_Model):
    person: PersonRef
    number: int | None = Field(
        description="The number worn in most official games (a tie: the earliest); null when "
        "unknown. 0 is real in basketball; in football it means unknown, so it is null."
    )
    position: PositionName | None = Field(
        description="From the player's profile; null when none (shown as `ללא עמדה`)."
    )
    games: int = Field(
        description="Official games he took part in (0 = in a lineup, never played)."
    )
    scored: int | None = Field(
        description="Goals (football), points (basketball, volleyball); null when unknown "
        "for every line of his."
    )
    clean_sheets: int = Field(description="Football goalkeepers who started; else 0.")
    captain: bool
    home_player: bool
    naturalized: bool
    foreign: bool
    top_scorer: bool = Field(description="Most goals / points of the season (above 0; ties all).")


class Squad(_Model):
    coaches: list[SquadCoach] = Field(description="Head coaches in date order.")
    staff: list[SquadStaff] = Field(description="Other roles; empty in football and basketball.")
    players: list[SquadPlayer] = Field(
        description="In the owner's order: by position, then games, goals / points, name."
    )
    lineups_partial: bool = Field(
        description="Some official game with a result has no lineup or a short one."
    )


class SeasonGames(_Model):
    sport: Sport
    season: SeasonRef
    record: Record
    achievements: list[Achievement] = Field(
        description="Official competitions only, in the agreed importance order."
    )
    games: list[GameSummary] = Field(description="All games, official or not.")
    squad: Squad


class GameLink(_Model):
    id: int
    played_on: date
    season: SeasonRef
    opponent: TeamRef


# The boxscore (T15): one contract for every sport (D60). A part a sport lacks is `[]` or null.
SideName = Literal["maccabi", "opponent"]
PeriodKind = Literal["half", "quarter", "overtime", "set", "golden_set"]
FootballEventName = Literal["goal", "assist", "yellow", "second_yellow", "red", "sub_in", "sub_out"]
FootballEventHow = Literal["penalty", "own_goal", "header", "free_kick"]


class BasketballLine(_Model):
    """A player's stat line, as the wiki stores it (2-pointers apart from 3-pointers). A stat
    is null when it is unknown: 0 or null for every played line of both sides."""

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


class PlayerLine(_Model):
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


class Side(_Model):
    side: SideName
    team_name: str
    coach: PersonRef | None
    total_points: int | None = Field(
        description="Volleyball: the sum of the side's set points; null in the other sports."
    )
    players: list[PlayerLine] = Field(description="In the wiki's order.")


class Period(_Model):
    kind: PeriodKind
    number: int = Field(
        description="Counts within its kind: quarters 1-4, overtimes 1-4, sets 1-5, golden set 1."
    )
    maccabi: int
    opponent: int


class FootballEvent(_Model):
    line: int = Field(description="The `PlayerLine.line` of the player, on `side`.")
    side: SideName = Field(description="The side of the player's line.")
    event: FootballEventName
    how: FootballEventHow | None = Field(description="Goals only.")
    minute: int | None = Field(description="Null when unknown.")
    counts_for: SideName | None = Field(
        description="Goals only: the side the goal counts for (an own goal counts for the other)."
    )
    score_after: Score | None = Field(
        description="Goals only: the running score, Maccabi first. Null on every goal unless "
        "every goal has a minute and the goals add up to the played score."
    )


class Boxscore(_Model):
    sides: list[Side] = Field(description="Two: Maccabi first, then the opponent.")
    periods: list[Period] = Field(
        description="Basketball and volleyball; empty when a period is unknown."
    )
    events: list[FootballEvent] = Field(description="Football only, in the wiki's order.")
    extra_time: bool | None = Field(description="Football only: a minute above 100 occurs.")


class GameDetail(GameSummary):
    sport: Sport
    season: SeasonRef
    crowd: int | None
    played_score: Score | None
    wiki_page_id: int
    wiki_page_name: str
    previous: GameLink | None
    next: GameLink | None
    boxscore: Boxscore | None = Field(
        description="Lineups, events and period scores; null when the game has no player rows."
    )
