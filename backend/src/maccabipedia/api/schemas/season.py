"""Response models of the season page: its record, shelf, squad and games."""

from datetime import date

from pydantic import Field

from maccabipedia.api.schemas.common import (
    CompetitionRef,
    GameSummary,
    Model,
    PersonRef,
    PositionName,
    SeasonRef,
    TitleName,
)
from maccabipedia.domain.enums import Sport


class Record(Model):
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


class SeasonSummary(Model):
    season: SeasonRef
    record: Record


class Achievement(Model):
    """One entry of the season's shelf (the wiki's `הישגים`), official competitions only."""

    competition: CompetitionRef
    stage: str | None = Field(
        description="The stage reached, as the wiki writes it; null when a title was won "
        "or the stage is unknown."
    )
    title: TitleName | None = Field(description="Null when the competition was not won.")


# The season squad (T30): who played, who coached. Official games only (D82).
class SquadCoach(Model):
    person: PersonRef
    first_game: date = Field(description="The first official game of the season he coached.")
    last_game: date
    games: int
    wins: int = Field(description="By the site's result rule: a shoot-out decides.")
    draws: int = Field(description="Always 0 in basketball and volleyball.")
    losses: int


class SquadStaff(Model):
    """A non-coach staff member, from the season page's text (volleyball only today)."""

    name: str
    role: str | None


class SquadPlayer(Model):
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


class Squad(Model):
    coaches: list[SquadCoach] = Field(description="Head coaches in date order.")
    staff: list[SquadStaff] = Field(description="Other roles; empty in football and basketball.")
    players: list[SquadPlayer] = Field(
        description="In the owner's order: by position, then games, goals / points, name."
    )
    lineups_partial: bool = Field(
        description="Some official game with a result has no lineup or a short one."
    )


class SeasonGames(Model):
    sport: Sport
    season: SeasonRef
    record: Record
    achievements: list[Achievement] = Field(
        description="Official competitions only, in the agreed importance order."
    )
    games: list[GameSummary] = Field(description="All games, official or not.")
    squad: Squad
    previous: SeasonRef | None = Field(
        description="The sport's season before this one in the list of seasons; null at the start."
    )
    next: SeasonRef | None = Field(
        description="The sport's season after this one in the list of seasons; null at the end."
    )
