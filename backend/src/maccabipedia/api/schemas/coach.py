"""Response models of the coach page (T135): one head coach's official games in one sport, one
request per page (D65). Seasons and periods come oldest first; the page turns them round."""

from datetime import date
from typing import Literal

from pydantic import Field

from maccabipedia.api.schemas.common import (
    CompetitionKindName,
    CompetitionRef,
    GameSummary,
    LibraryRow,
    ListedGame,
    Model,
    PersonRef,
    Record,
    SeasonRef,
    TeamRef,
)
from maccabipedia.api.schemas.player import (
    CareerSummary,
    PlayerAlbumCounts,
    PlayerSong,
    TitleGroup,
)
from maccabipedia.domain.enums import Sport

CoachMomentKind = Literal["debut", "title", "biggest_win", "first_win", "last"]
BestStatName = Literal["scored", "conceded", "assists", "rebounds", "blocks", "steals", "turnovers"]


class TeamSum(Model):
    """A stat of Maccabi's players, summed over the games of a row."""

    value: int | None = Field(
        description="Basketball: every stored value, null when recorded in under half of the "
        "games. Football: of the games that record it, null only when none does."
    )
    partial: bool = Field(description="Some of the games do not record it.")


class CoachFootball(Model):
    assists: TeamSum
    yellow: TeamSum = Field(description="A second yellow is not counted here.")
    red: TeamSum = Field(description="A second yellow included.")


class CoachBasketball(Model):
    assists: TeamSum
    rebounds: TeamSum
    blocks: TeamSum
    steals: TeamSum
    turnovers: TeamSum
    fouls: TeamSum


class CoachTotals(Model):
    """What a row of the career table says. The sport's own part is set, else both are null."""

    record: Record
    football: CoachFootball | None
    basketball: CoachBasketball | None


class CoachCompetition(Model):
    competition: CompetitionRef
    total: CoachTotals


class CoachSeason(Model):
    season: SeasonRef
    titles: int = Field(description="Titles of this season, official.")
    total: CoachTotals
    competitions: list[CoachCompetition] = Field(description="By the date of the first game.")


class CoachPeriod(Model):
    first_game: date
    last_game: date
    current: bool = Field(
        description="He coached the sport's latest official game with a known coach."
    )
    total: CoachTotals
    seasons: list[CoachSeason] = Field(description="Oldest first.")


class CoachKind(Model):
    kind: CompetitionKindName
    total: CoachTotals
    competitions: list[CoachCompetition] = Field(description="Most games first.")


class CoachOpponent(Model):
    opponent: TeamRef
    total: CoachTotals


class CoachMoment(Model):
    """One stop of the high points: a game and why it is there."""

    game: GameSummary
    events: list[CoachMomentKind] = Field(
        description="One or more of the same game, in the order of the names."
    )


class BestGame(Model):
    """The game with the most of one stat; the earliest of equals."""

    stat: BestStatName
    value: int
    partial: bool = Field(
        description="Some of the games do not record the stat (never for points)."
    )
    game: GameSummary


class CoachPage(Model):
    sport: Sport
    person: PersonRef
    birth_date: str | None = Field(
        description="As stored: `1987-07-25`, or only the year (`1909`) when that is all known."
    )
    death_date: str | None = Field(description="As `birth_date`.")
    birth_city: str | None
    birth_country: str | None
    total: CoachTotals
    periods: list[CoachPeriod] = Field(
        description="Oldest first; one unless he left and came back."
    )
    titles: list[TitleGroup] = Field(description="Of the seasons he coached a game in.")
    kinds: list[CoachKind] = Field(description="Only the kinds he coached in.")
    opponents: list[CoachOpponent] = Field(
        description="The 15 opponents with the most games (then by name)."
    )
    opponent_count: int = Field(description="All his opponents.")
    song: PlayerSong | None
    album: PlayerAlbumCounts
    as_player: CareerSummary | None = Field(description="Set when he has a player page too.")
    library: list[LibraryRow] = Field(
        description="The library's items about him, newest first (T196)."
    )
    moments: list[CoachMoment] = Field(description="By date; empty under 6 games.")
    best_games: list[BestGame] = Field(
        description="Basketball, 6 games or more; no stat recorded in under half of them."
    )
    games: list[ListedGame] = Field(description="His newest official games.")
