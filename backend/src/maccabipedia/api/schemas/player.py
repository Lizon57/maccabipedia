"""Response models of the player page: one career, official games only (D82), one request per
page (D65)."""

from datetime import date
from typing import Literal

from pydantic import Field

from maccabipedia.api.schemas.common import (
    CompetitionKindName,
    CompetitionRef,
    GameSummary,
    LibraryRow,
    Model,
    PersonRef,
    PositionName,
    SeasonRef,
    TeamRef,
    TitleName,
)
from maccabipedia.domain.enums import Sport

FootName = Literal["right", "left", "both"]
MomentKindName = Literal[
    "debut",
    "first_goal",
    "first_clean_sheet",
    "best",
    "last",
    "title",
    "derby",
    "international",
    "biggest_win",
    "game_number",
]


# Seasons, periods and title years come oldest first; the page turns them round.
class FootballTotals(Model):
    starts: int | None = Field(
        description="Official games he started; null when no game of his says who started "
        "(then 0 would be a guess)."
    )
    penalties: int | None = Field(
        description="Goals from a penalty (own goals never count); null when `scored` is."
    )
    assists: int | None = Field(
        description="Of the games from the season assists were written down; null when none of "
        "his games is."
    )
    yellow: int | None = Field(
        description="Yellow cards (a second yellow is not counted here); null as `assists`, by "
        "the season cards were written down."
    )
    red: int | None = Field(description="Red cards, a second yellow included; null as `yellow`.")
    assist_games: int = Field(
        description="His games in which assists are known (below `CareerTotals.games`: the "
        "sum is a floor, shown with `*`)."
    )
    card_games: int = Field(description="The same for cards.")
    clean_sheets: int | None = Field(
        description="Games he started as the goalkeeper with a clean sheet; null as `starts`."
    )


class BasketballTotals(Model):
    """Stored sums over all his games; a sum is null when the stat is recorded in under half of
    them (a stat is recorded in a game when at least two Maccabi players have a value in it; shot
    counts by their attempts). Points are `CareerTotals.scored`."""

    two_made: int | None
    two_att: int | None
    three_made: int | None
    three_att: int | None
    ft_made: int | None
    ft_att: int | None
    rebounds: int | None
    assists: int | None
    steals: int | None
    partial: bool = Field(
        description="Some of these stats are recorded in fewer games than he played, so their "
        "sums miss games (or are null)."
    )


class VolleyballTotals(Model):
    best: int | None = Field(description="Most points in one game; null when none is known.")
    ten_plus: int | None = Field(
        description="Games with 10 or more points; null when no game's points are known."
    )


class CareerTotals(Model):
    """What a row of the career table says. The sport's own part is set, the other two are null."""

    games: int = Field(description="Official games he took part in.")
    wins: int = Field(description="By the site's result rule: a shoot-out decides.")
    draws: int
    losses: int
    scored: int | None = Field(
        description="Goals (football) or points (basketball, volleyball) over the games where "
        "it is known; null when no game has it (football: when under half of his games do)."
    )
    scored_games: int = Field(
        description="Games where `scored` is known (below `games`: some are missing)."
    )
    football: FootballTotals | None
    basketball: BasketballTotals | None
    volleyball: VolleyballTotals | None


class CompetitionTotals(Model):
    competition: CompetitionRef
    total: CareerTotals


class PlayerSeason(Model):
    season: SeasonRef
    captain: bool = Field(description="Captain in this season (the squad's rule).")
    titles: int = Field(description="Titles of this season, official, that he took part in.")
    total: CareerTotals
    competitions: list[CompetitionTotals] = Field(description="By the date of the first game.")


class PlayerPeriod(Model):
    first_game: date
    last_game: date
    current: bool = Field(
        description="No known season of the sport comes after his last one (still at Maccabi)."
    )
    total: CareerTotals
    seasons: list[PlayerSeason] = Field(description="Oldest first.")


class KindTotals(Model):
    kind: CompetitionKindName
    total: CareerTotals
    competitions: list[CompetitionTotals] = Field(description="Most games first.")


class TitleGroup(Model):
    title: TitleName
    name: str = Field(
        description="`אליפות` for every top-tier league, `עליית ליגה` for every second-tier "
        "one, else the competition's name."
    )
    seasons: list[str] = Field(description="Season labels, oldest first.")


class OpponentTotals(Model):
    opponent: TeamRef
    total: CareerTotals


class PlayerSong(Model):
    """The song of a player (T51): one, when the wiki has several, with how many there are."""

    id: int
    name: str = Field(description="The song page's name without `שיר:`.")
    season: str | None = Field(description="The premiere season's label.")
    original_name: str | None = Field(description="The song it is sung to.")
    original_performer: str | None
    youtube_id: str | None = Field(description="The first video's ID, when it is a YouTube one.")
    count: int = Field(
        description="His songs in all (1 or more); the one given is the song named as he is, "
        "else the one with the lowest wiki page ID."
    )


class PlayerAlbumCounts(Model):
    """The files of the wiki's sticker and photo categories of this person (T51); 0 is none."""

    stickers: int
    photos: int


class MomentEvent(Model):
    kind: MomentKindName
    number: int | None = Field(
        description="`best`: his goals (football) or points in the game; `game_number`: the "
        "game's number (100, 50, ...); null for the others."
    )


class PlayerMoment(Model):
    """One stop of the player's high points (T92): a game and why it is there."""

    game: GameSummary
    events: list[MomentEvent] = Field(
        description="One, or `debut`, `first_goal` / `first_clean_sheet`, `best` and `last` "
        "of the same game, in that order."
    )
    game_number: int = Field(description="Which of his games it was, from 1.")
    scored: int | None = Field(
        description="His goals (football) or points in the game; null when not known."
    )
    more_like_best: int = Field(
        description="On the `best` stop: his other games with the same number; else 0."
    )
    best_partial: bool = Field(
        description="On the `best` stop: the number is unknown in some of his games, so "
        "the record is of the others."
    )


class CareerSpan(Model):
    first_game: date
    last_game: date
    current: bool


class CareerSummary(Model):
    """The other page of one who played and coached (T171), in short: that page's own numbers."""

    games: int
    titles: int
    periods: list[CareerSpan] = Field(description="Oldest first.")


class PlayerPage(Model):
    sport: Sport
    person: PersonRef
    foreign_name: str | None
    position: PositionName | None
    birth_date: str | None = Field(
        description="As stored: `1987-07-25`, or only the year (`1909`) when that is all known."
    )
    death_date: str | None = Field(description="As `birth_date`.")
    birth_city: str | None
    birth_country: str | None
    height_cm: int | None
    foot: FootName | None = Field(description="Football only.")
    numbers: list[int] = Field(description="Shirt numbers, most worn first; none over 99.")
    captain: bool = Field(description="Captain in at least one season.")
    home_player: bool
    naturalized: bool
    foreign: bool
    total: CareerTotals
    periods: list[PlayerPeriod] = Field(
        description="Oldest first; one unless he left and came back."
    )
    titles: list[TitleGroup] = Field(
        description="Leagues as one `אליפות` row, then cup, international, other, then the "
        "`עליית ליגה` row."
    )
    kinds: list[KindTotals] = Field(description="Only the kinds he played in.")
    opponents: list[OpponentTotals] = Field(
        description="The 15 opponents with the most games (then by name)."
    )
    opponent_count: int = Field(description="All his opponents.")
    song: PlayerSong | None = Field(
        description="His song; null when there is none, or when his name is also another "
        "player's (the song could be the other's)."
    )
    album: PlayerAlbumCounts
    as_coach: CareerSummary | None = Field(description="Set when he has a coach page too.")
    library: list[LibraryRow] = Field(
        description="The library's items about him, newest first (T196)."
    )
    moments: list[PlayerMoment] = Field(
        description="Up to four of his games, one for each high point, by date: as many as "
        "his games when he has under four."
    )
