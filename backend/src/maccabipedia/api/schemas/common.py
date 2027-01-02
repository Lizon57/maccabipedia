"""Response models two or more pages use: the references, a score and a game's summary.

The API contract is these files together (OpenAPI, and the TS types T05 generates from it). A model
used by one page lives in that page's file; every class name is unique across the package, because
FastAPI prefixes both of two that share a name.
"""

from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import LibraryKind, LibraryShelf

# A season slug: "1976-77" for a two-year season, "1937" for a single-year one (Q1).
SEASON_SLUG_PATTERN = r"^\d{4}(-\d{2})?$"

HomeAwayName = Literal["home", "away", "neutral", "radius"]
PlaceName = Literal["home", "away", "neutral"]
BigMomentName = Literal["final", "title"]
ResultName = Literal["win", "draw", "loss"]
AwardedName = Literal["win", "loss"]
PenaltiesName = Literal["won", "lost"]
TitleName = Literal["championship", "promotion", "trophy"]
CompetitionKindName = Literal["league", "cup", "international", "other"]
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
# A player marked twice counts once: home, else naturalized, else foreign (the squad's icon).
OriginName = Literal["home", "naturalized", "foreign"]


class Model(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class Collectibles(Model):
    """How many collectibles (T57), per kind: a ticket, poster or scarf is one file, a programme is
    one booklet, and a season card counts in each of its seasons. 0 means none known: the page
    shows "(בקרוב)", never 0."""

    poster: int
    ticket: int
    program: int
    scarf: int
    season_card: int


class SeasonRef(Model):
    id: int
    label: str
    slug: str
    start_year: int


class TeamRef(Model):
    id: int
    name: str


class CompetitionRef(Model):
    id: int
    name: str
    official: bool = Field(description="The wiki's `Competitions.Official` flag.")
    kind: CompetitionKindName = Field(
        description="From the competition's flags; `other` when it has none."
    )


class VenueRef(Model):
    id: int
    name: str


class PersonRef(Model):
    id: int
    name: str
    placeholder: bool = Field(
        description="The wiki's stand-in for an unknown player (`לא-ידוע-…`): show `לא ידוע`."
    )
    has_page: bool = Field(
        description="A Maccabi player who took part in at least one official game: "
        "`GET /api/players/{id}` answers for him (T29). False for everyone else. Where the "
        "person is shown as a coach it says the same of `GET /api/coaches/{id}` (T135): a "
        "Maccabi head coach of at least one official game."
    )


class Score(Model):
    maccabi: int
    opponent: int


class GameSummary(Model):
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


class ListedGame(GameSummary):
    """A game of a page's list of games (a club's, a ground's): what its rows show and are
    filtered by."""

    season: SeasonRef
    competition_group_id: int
    venue_page_id: int | None = Field(
        description="`GET /api/sports/{sport}/venues/{id}` answers for it (T148): the place's "
        "group ID, not `venue.id`; null when the place has no page or is unknown."
    )


class GameList(Model):
    """Every game of such a list, asked for when the page's first games are not enough (T116)."""

    games: list[ListedGame] = Field(description="Official games, newest first.")


class Record(Model):
    """A record over **official** games only, as the wiki counts it (D82): a season's, or Maccabi's
    against one club."""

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


class BiggestWin(Model):
    """The biggest win of a set of games, by the club page's rule (`view.memory.biggest_win`)."""

    score: Score
    played_on: date


class GamesRow(Model):
    """A thing with games in a portal's list (a club, a venue): its official games and what the
    list is filtered by."""

    id: int
    name: str
    search: str = Field(
        description="Every name it had as keys for matching, joined by a space, the shown first."
    )
    country: str | None
    record: Record
    kinds: list[CompetitionKindName] = Field(
        description="The kinds of competition of its games, in a fixed order."
    )
    places: list[PlaceName] = Field(
        description="What Maccabi played: home, away, neutral games, in this order; empty when no "
        "game says."
    )
    big_moments: list[BigMomentName] = Field(
        description="final: one of its games was a final; title: one is marked by the wiki as "
        "having won a title. In this order."
    )
    decades: list[int] = Field(
        description="The decades (`1990`) in which a season of its games began, oldest first."
    )
    first_year: int = Field(description="The year of the first game.")
    last_game: date
    this_season: bool = Field(description="A game in the sport's newest listed season.")
    biggest_win: BiggestWin | None = Field(
        description="By margin, then Maccabi's score, then the latest. Null with no win on a "
        "played score: none at all, or technical results only."
    )


class LibraryRow(Model):
    """A book or a film of the library (T194), in a list."""

    id: int
    wiki_page_id: int = Field(description="The key of the item's cover in our storage.")
    sport: Sport
    kind: LibraryKind
    shelf: LibraryShelf
    name: str
    writers: str | None = Field(description="As the wiki writes them, one text.")
    year: int | None
