"""Response models of the season page: its record, shelf, squad and games."""

from datetime import date
from typing import Literal

from pydantic import Field

from maccabipedia.api.schemas.common import (
    Collectibles,
    CompetitionRef,
    GameSummary,
    LibraryRow,
    Model,
    OriginName,
    PersonRef,
    PositionName,
    Record,
    SeasonRef,
    TitleName,
)
from maccabipedia.api.schemas.leaders import Leaders
from maccabipedia.api.schemas.numbers import SeasonNumbers
from maccabipedia.api.schemas.titles import CupName
from maccabipedia.domain.enums import Sport


class SeasonTitle(Model):
    """One official title of a season, as the titles pages name and draw it."""

    name: str = Field(description="A league is `אליפות המדינה`.")
    cup: CupName
    edition: str | None = Field(
        description="The year of a competition played twice in a season (`1966/67`); else null."
    )


class SeasonSummary(Model):
    """A season in the seasons portal (T09)."""

    season: SeasonRef
    record: Record
    titles: list[SeasonTitle] = Field(
        description="Won official competitions, the championship first; a promotion is not one."
    )
    league_stage: str | None = Field(
        description="Where the league ended, as the wiki writes it (`מקום 3`, `גמר`); null when "
        "it was won, or unknown."
    )
    promoted: bool = Field(description="Won a second-tier league.")


class Achievement(Model):
    """One entry of the season's shelf (the wiki's `הישגים`), official competitions only."""

    competition: CompetitionRef
    edition: str | None = Field(
        description="The year of a competition played twice in a season (`1966/67`); else null."
    )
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
        description="Goals (football), points (basketball, volleyball) of the games he played "
        "whose goals or points are known; null when none is, and, in football, when his goals "
        "are known in under half of his games. The player page's own number."
    )
    clean_sheets: int = Field(description="Football goalkeepers who started; else 0.")
    captain: bool
    home_player: bool
    naturalized: bool
    foreign: bool
    origin: OriginName | None = Field(description="The one of the three flags that counts.")
    scored_partial: bool = Field(
        description="Some game he played has its goals or points not known, so `scored` covers "
        "fewer games (shown with `*`)."
    )
    top_scorer: bool = Field(description="Most goals / points of the season (above 0; ties all).")
    height_cm: int | None = Field(description="From the player's profile; null when unknown.")


class Squad(Model):
    coaches: list[SquadCoach] = Field(description="Head coaches in date order.")
    staff: list[SquadStaff] = Field(description="Other roles; empty in football and basketball.")
    players: list[SquadPlayer] = Field(
        description="In the owner's order: by position, then games, goals / points, name."
    )
    scorers_ranked: bool = Field(
        description="Goals (football) or points are recorded in enough of the season's official "
        "games (80%) to mark a top scorer; false: not enough data, nobody is marked."
    )
    lineups_partial: bool = Field(
        description="Some official game with a result has no lineup or a short one."
    )


# The season's league tables (T78, T96): whole, with the window of seven rows shown closed.
TableColumnName = Literal[
    "played", "won", "drawn", "lost", "sets", "scored", "difference", "points"
]
TableGroupKind = Literal["playoff", "play_in", "advanced", "not_advanced", "relegated", "test"]


class TableRow(Model):
    place: int = Field(description="The row's place in the whole table (the wiki's order).")
    name: str = Field(description="The team's name as the table writes it.")
    opponent_id: int | None = Field(
        description="The club's opponent page, when we have one; null: plain text."
    )
    maccabi: bool
    played: int | None
    won: int | None
    drawn: int | None = Field(description="Football only.")
    lost: int | None
    scored: int | None = Field(description="Goals, baskets or small points scored.")
    conceded: int | None
    sets_won: int | None = Field(description="Volleyball only.")
    sets_lost: int | None
    difference: int | None = Field(
        description="`scored` minus `conceded`, null when either is unknown; never points. "
        "Volleyball has none."
    )
    points: int | None = Field(
        description="The wiki's table points; null when unknown (never worked out)."
    )


class TableGroup(Model):
    row: int = Field(description="Index in `rows` of the first row of the group it stands above.")
    kind: TableGroupKind = Field(
        description="`playoff` and `play_in`: the wiki's own `name`; `relegated` (a league) and "
        "`not_advanced` (elsewhere): the last teams; `advanced`: the rest, above them; `test`: "
        "the teams that play the test games."
    )
    name: str | None = Field(description="Only a playoff or the play-in has one.")


class TableWindow(Model):
    """The rows shown while the table is closed: `rows[start:stop]`, seven at most (owner), Maccabi
    among them."""

    start: int
    stop: int


class SeasonTable(Model):
    """One whole league table of the season."""

    competition: CompetitionRef
    stage: str | None = Field(
        description="The title without the competition's name: `טופ 16`, `בית ד'`, `שלב הבתים`; "
        "null for the plain table of the competition."
    )
    place: int = Field(description="Maccabi's place.")
    total: int | None = Field(
        description="The teams in the table; null when the wiki holds only the last rows of a "
        "bigger table (the first place is above 1)."
    )
    finished: bool = Field(
        description="False only in the sport's newest season while our titles hold no result of "
        "the competition: the page then says where the line is, nobody went down yet."
    )
    columns: list[TableColumnName] = Field(
        description="The columns some team of the whole table has a number for, in order."
    )
    rows: list[TableRow] = Field(description="The whole table.")
    groups: list[TableGroup]
    window: TableWindow
    notes: list[str] = Field(description="All the table's notes.")


class Article(Model):
    """An article on another site (T80)."""

    title: str
    source: str | None = Field(description="The site's name; null when the title names none.")
    url: str


class SeasonGames(Model):
    sport: Sport
    season: SeasonRef
    record: Record
    achievements: list[Achievement] = Field(
        description="Official competitions only, in the agreed importance order."
    )
    games: list[GameSummary] = Field(description="All games, official or not.")
    competition_pages: dict[int, int] = Field(
        description="`competition.id` of `games` -> the ID of the competition's page (T134); an "
        "unofficial competition is left out."
    )
    squad: Squad
    tables: list[SeasonTable] = Field(
        description="The season's league tables, the league first (T78); empty when the wiki has "
        "none for this season."
    )
    leaders: Leaders | None = Field(
        description="Who led the season, per kind of competition (T42); null when no list of "
        "any game is recorded."
    )
    numbers: SeasonNumbers | None = Field(
        description="What kind of season it was, per kind of competition (T79); null when the "
        "season has no official game."
    )
    collectibles: Collectibles = Field(
        description="The season's tickets, posters, programmes and scarves (T57): the items whose "
        "game is of this season, else whose file name has a date in it; 0 when none."
    )
    song_count: int = Field(
        description="Songs of this sport and season label: what the songs page lists for this "
        "season (T68)."
    )
    library: list[LibraryRow] = Field(
        description="The library's items about this season, newest first (T196)."
    )
    articles: list[Article] = Field(
        description="The outside articles the season's wiki page links to, in its order (T80); "
        "basketball only for now."
    )
    previous: SeasonRef | None = Field(
        description="The sport's season before this one in the list of seasons; null at the start."
    )
    next: SeasonRef | None = Field(
        description="The sport's season after this one in the list of seasons; null at the end."
    )
