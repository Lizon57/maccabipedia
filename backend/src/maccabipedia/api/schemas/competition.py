"""Response models of the list of a sport's competitions and of a competition's page (T134). A
competition is one group of names (D140): a league renamed over the years is one."""

from pydantic import Field

from maccabipedia.api.schemas.common import (
    CompetitionKindName,
    GameSummary,
    ListedGame,
    Model,
    Record,
    SeasonRef,
)
from maccabipedia.api.schemas.record import RecordView
from maccabipedia.api.schemas.season import Achievement
from maccabipedia.api.schemas.titles import CupName
from maccabipedia.domain.enums import Sport


class CompetitionRow(Model):
    """A competition in the list. Official games only."""

    id: int = Field(description="The competition's group ID.")
    name: str = Field(description="Its name in its latest game.")
    cup: CupName = Field(description="How a title of it is drawn.")
    international: bool
    kind: CompetitionKindName
    record: Record
    seasons_count: int = Field(description="Seasons with a game or a result of it.")
    won: int = Field(description="Titles won; a second-tier league's are promotions.")
    runner_up: int = Field(description="Finals lost and second places.")
    first_season: SeasonRef
    last_season: SeasonRef
    last_won: SeasonRef | None = Field(
        description="The newest season with a title; null when none."
    )


class CompetitionList(Model):
    sport: Sport
    competitions: list[CompetitionRow] = Field(description="Most games first, then by name.")


class CompetitionSeason(Model):
    """One season of a competition, under all its names."""

    season: SeasonRef
    name: str = Field(
        description="The competition's name that season: the result's, else the latest game's."
    )
    achievements: list[Achievement] = Field(
        description="The season page's entries with a result: two for a competition played twice "
        "in the season; empty when the result is unknown."
    )
    games: int = Field(description="Official games; 0 when only the result is known.")
    wins: int
    draws: int
    losses: int
    title_game: GameSummary | None = Field(
        description="The game the wiki marks as having won the season's title; null when the "
        "season was not won, no game is marked, or two editions were won."
    )


class CompetitionPage(Model):
    """A competition under its latest name. Official games only."""

    sport: Sport
    id: int = Field(description="The competition's group ID.")
    name: str
    names: list[str] = Field(
        description="The other names it was played under, the latest first; empty when it had one."
    )
    cup: CupName
    seasons_count: int = Field(description="The length of `seasons`.")
    won: int = Field(description="Titles won; a second-tier league's are promotions.")
    runner_up: int = Field(
        description="Results that are exactly `גמר` or `מקום 2`: finals lost and second places."
    )
    seasons: list[CompetitionSeason] = Field(description="Every season of it, newest first.")
    view: RecordView = Field(
        description="`competitions` is empty, `leaders` has `all` only; `memory` and `leaders` "
        "are null with 5 games or fewer."
    )
    games: list[ListedGame] = Field(
        description="The 10 newest official games, newest first; `view.record.games` is the "
        "total, and `GET /api/sports/{sport}/competitions/{id}/games` answers with all of them."
    )
