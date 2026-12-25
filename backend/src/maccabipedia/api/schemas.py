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
FootName = Literal["right", "left", "both"]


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


class MenuSport(_Model):
    sport: Sport
    seasons: list[SeasonRef] = Field(description="The 4 newest seasons, newest first.")


class Menu(_Model):
    """What the site's menu needs: one small answer instead of the three season lists."""

    sports: list[MenuSport] = Field(description="Every sport, in the order of `/api/sports`.")


class SportPages(_Model):
    sport: Sport
    seasons: list[str] = Field(description="Slugs of the seasons that have a page, oldest first.")
    games: list[int] = Field(description="IDs of the sport's games, in date order.")


class PageList(_Model):
    """Every page that exists (T18): the site answers 404 for any other address without asking
    the page. Game IDs are global, so `games` of another sport never answers for this one."""

    sports: list[SportPages]
    players: list[int] = Field(description="IDs of the people who have a player page.")
    songs: list[int] = Field(description="IDs of the songs.")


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
    has_page: bool = Field(
        description="A Maccabi player who took part in at least one official game: "
        "`GET /api/players/{id}` answers for him (T29). False for everyone else."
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
    previous: SeasonRef | None = Field(
        description="The sport's season before this one in the list of seasons; null at the start."
    )
    next: SeasonRef | None = Field(
        description="The sport's season after this one in the list of seasons; null at the end."
    )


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


# The player page (T29): one career, official games only (D82), one request per page (D65).
# Seasons, periods and title years come oldest first; the page turns them round.
class FootballTotals(_Model):
    starts: int = Field(description="Official games he started.")
    penalties: int = Field(description="Goals from a penalty (own goals never count).")
    assists: int
    yellow: int = Field(description="Yellow cards (a second yellow is not counted here).")
    red: int = Field(description="Red cards, a second yellow included.")
    clean_sheets: int = Field(description="Games he started as the goalkeeper with a clean sheet.")


class BasketballTotals(_Model):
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


class VolleyballTotals(_Model):
    best: int | None = Field(description="Most points in one game; null when none is known.")
    ten_plus: int | None = Field(
        description="Games with 10 or more points; null when no game's points are known."
    )


class CareerTotals(_Model):
    """What a row of the career table says. The sport's own part is set, the other two are null."""

    games: int = Field(description="Official games he took part in.")
    wins: int = Field(description="By the site's result rule: a shoot-out decides.")
    draws: int
    losses: int
    scored: int | None = Field(
        description="Goals (football) or points (basketball, volleyball) over the games where "
        "it is known; null when no game has it."
    )
    scored_games: int = Field(
        description="Games where `scored` is known (below `games`: some are missing)."
    )
    football: FootballTotals | None
    basketball: BasketballTotals | None
    volleyball: VolleyballTotals | None


class CompetitionTotals(_Model):
    competition: CompetitionRef
    total: CareerTotals


class PlayerSeason(_Model):
    season: SeasonRef
    captain: bool = Field(description="Captain in this season (the squad's rule).")
    titles: int = Field(description="Titles of this season, official, that he took part in.")
    total: CareerTotals
    competitions: list[CompetitionTotals] = Field(description="By the date of the first game.")


class PlayerPeriod(_Model):
    first_game: date
    last_game: date
    current: bool = Field(
        description="No known season of the sport comes after his last one (still at Maccabi)."
    )
    total: CareerTotals
    seasons: list[PlayerSeason] = Field(description="Oldest first.")


class KindTotals(_Model):
    kind: CompetitionKindName
    total: CareerTotals
    competitions: list[CompetitionTotals] = Field(description="Most games first.")


class TitleGroup(_Model):
    title: TitleName
    name: str = Field(description="`אליפות` for every league, else the competition's name.")
    seasons: list[str] = Field(description="Season labels, oldest first.")


class OpponentTotals(_Model):
    opponent: TeamRef
    total: CareerTotals


class PlayerPage(_Model):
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
        description="Leagues as one `אליפות` row, then league, cup, international, other."
    )
    kinds: list[KindTotals] = Field(description="Only the kinds he played in.")
    opponents: list[OpponentTotals] = Field(
        description="The 15 opponents with the most games (then by name)."
    )
    opponent_count: int = Field(description="All his opponents.")


# --- Song page (T49) ---

SongKindName = Literal["stands", "player", "studio", "championship"]
SongSiteName = Literal["youtube", "facebook", "soundcloud"]
PageLinkKind = Literal["player", "season", "game", "song"]


class SongRef(_Model):
    id: int
    name: str


class SongSeason(_Model):
    label: str
    slug: str | None = Field(description="Null when we hold no page of that season.")


class SongPremiereGame(_Model):
    opponent: str
    played_on: str = Field(description="`YYYY-MM-DD`.")
    competition: str
    id: int | None = Field(description="Null when we hold no page of that game.")


class SongOrganisation(_Model):
    name: str
    other_songs: int = Field(description="Songs of the same organisation besides this one.")


class SongOriginal(_Model):
    name: str | None
    performer: str | None
    url: str | None


class SongPlayer(_Model):
    name: str
    id: int | None = Field(description="Null when he has no player page.")
    sport: Sport | None = Field(description="His sport; null when we do not hold him.")
    other_songs: list[SongRef]


class SongChordShape(_Model):
    name: str
    frets: str = Field(description="Six of `x` and `0`-`9`, low E string first.")


class SongChords(_Model):
    shapes: list[SongChordShape]
    tabs: list[str] = Field(description="Tab lines, as written.")


class SongVideo(_Model):
    site: SongSiteName
    youtube_id: str | None = Field(description="The 11-character ID, YouTube only.")
    url: str


class PageLink(_Model):
    """A link to a page of ours. Season: sport and slug; game: sport and id; player, song: id."""

    kind: PageLinkKind
    sport: Sport | None
    id: int | None
    slug: str | None


class LyricRun(_Model):
    text: str
    bold: bool
    link: PageLink | None
    chord: str | None = Field(description="Stands over the first word of the run.")


class LyricLine(_Model):
    runs: list[LyricRun]
    notes: list[int] = Field(description="`number`s of the line notes starting here, in order.")


class TextRun(_Model):
    text: str
    bold: bool
    url: str | None = Field(description="An outside link (http or https).")
    link: PageLink | None
    source: int | None = Field(
        description="A footnote: its 1-based place in `sources`; `text` is then empty."
    )


class SongLineNote(_Model):
    number: int
    runs: list[TextRun]


class SongExtra(_Model):
    title: str
    paragraphs: list[list[TextRun]]
    videos: list[SongVideo]
    image: str | None = Field(description="A wiki file name.")


class SongPage(_Model):
    id: int
    name: str = Field(description="The wiki page's name without `שיר:`.")
    other_name: str | None
    sport: Sport
    kind: SongKindName
    wiki_page_id: int
    wiki_page_name: str
    season: SongSeason | None
    win_season: SongSeason | None
    premiere_game: SongPremiereGame | None
    organisation: SongOrganisation | None
    performer: list[TextRun]
    original: SongOriginal | None
    player: SongPlayer | None
    same_tune: list[SongRef]
    stanzas: list[list[LyricLine]]
    chords: SongChords | None
    videos: list[SongVideo] = Field(description="The first is the main one.")
    about: list[list[TextRun]] = Field(description="Paragraphs.")
    line_notes: list[SongLineNote]
    sources: list[list[TextRun]]
    source_link: list[TextRun]
    extras: list[SongExtra]
