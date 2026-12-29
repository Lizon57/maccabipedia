"""What the route, log and kept-answer tests ask the sample for."""

from dataclasses import dataclass

import pytest

from maccabipedia.api.store.store import Store
from maccabipedia.domain.enums import Sport


@dataclass(frozen=True)
class SampleIds:
    football_game: int  # the sport's latest: a cup tie won on penalties
    previous_game: int
    basketball_game: int
    club: int  # a football club of two names, with scorers
    club_name: str
    song: int  # a stands song


@pytest.fixture(scope="session")
def sample_ids(sample_store: Store) -> SampleIds:
    football, basketball, _ = sample_store.pages().sports
    game = sample_store.game(Sport.FOOTBALL, football.games[-1])
    assert game is not None and game.previous is not None
    club, name = next(
        (group, page.views[1].name)
        for group in football.opponents
        if (page := sample_store.opponent(Sport.FOOTBALL, group)) is not None
        and len(page.views) > 1
    )
    assert name is not None
    song = next(row.id for row in sample_store.songs().songs if row.kind == "stands")
    return SampleIds(game.id, game.previous.id, basketball.games[-1], club, name, song)
