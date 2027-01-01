"""One who played and coached (T171): each of his two pages says the other one in short."""

from collections.abc import Sequence

from maccabipedia.api.schemas.coach import CoachPeriod
from maccabipedia.api.schemas.player import CareerSpan, CareerSummary, PlayerPeriod, TitleGroup


def career_summary(
    games: int, titles: Sequence[TitleGroup], periods: Sequence[PlayerPeriod | CoachPeriod]
) -> CareerSummary:
    return CareerSummary(
        games=games,
        titles=sum(len(group.seasons) for group in titles),
        periods=[
            CareerSpan(first_game=p.first_game, last_game=p.last_game, current=p.current)
            for p in periods
        ],
    )
