"""The game search's two rules (T13): the stage a fixture names, and how wide a game's margin is."""

import re
from typing import Literal, Protocol

from maccabipedia.domain.enums import Awarded, Penalties, Sport

StageName = Literal["final", "semi", "quarter", "last16"]
MarginName = Literal["close", "big", "huge"]

# A knockout round before the final; its `גמר` is written with or without the article. After `בית`
# it is a group of a round-robin (`בית חצי הגמר`), no round.
_ROUND = re.compile(r"(?<!\S)(?<!בית )(חצי|רבע|שמינית) ה?גמר(?!\S)")
_ROUNDS: dict[str, StageName] = {"חצי": "semi", "רבע": "quarter", "שמינית": "last16"}
# The whole word only, and not after `בית`: `בית הגמר` is a group.
_FINAL = re.compile(r"(?<!\S)(?<!בית )(?<!חצי )(?<!רבע )(?<!שמינית )גמר(?!\S)")


def stage_of(fixture: str | None) -> StageName | None:
    """The knockout stage a game's fixture names; ``None`` for any other game."""
    if fixture is None:
        return None
    found = _ROUND.search(fixture)
    if found is not None:
        return _ROUNDS[found.group(1)]
    return "final" if _FINAL.search(fixture) else None


class _Played(Protocol):
    @property
    def score_maccabi(self) -> int | None: ...
    @property
    def score_opponent(self) -> int | None: ...
    @property
    def penalties(self) -> Penalties | None: ...
    @property
    def awarded(self) -> Awarded | None: ...


# Per sport: the margin of a close game (from, to) and the least margin of a big and a huge one.
# Volleyball counts sets: 3:2 is close, 3:0 is big.
_CLOSE: dict[Sport, tuple[int, int]] = {
    Sport.FOOTBALL: (1, 1),
    Sport.BASKETBALL: (0, 5),
    Sport.VOLLEYBALL: (1, 1),
}
_AT_LEAST: dict[Sport, tuple[tuple[MarginName, int], ...]] = {
    Sport.FOOTBALL: (("big", 3), ("huge", 5)),
    Sport.BASKETBALL: (("big", 20), ("huge", 30)),
    Sport.VOLLEYBALL: (("big", 3),),
}


def sport_margins(sport: Sport) -> tuple[MarginName, ...]:
    """The margins the sport has, in their order."""
    return ("close", *(name for name, _ in _AT_LEAST[sport]))


def margin_of(game: _Played) -> int | None:
    """The points between the two, either way. ``None``: awarded (no game was played to it) or a
    score not known. A game a shoot-out decided is level: 0."""
    if game.awarded is not None or game.score_maccabi is None or game.score_opponent is None:
        return None
    return 0 if game.penalties is not None else abs(game.score_maccabi - game.score_opponent)


def margins_of(game: _Played, sport: Sport) -> tuple[MarginName, ...]:
    """Every margin the game is of: a huge one is also big."""
    margin = margin_of(game)
    if margin is None:
        return ()
    low, high = _CLOSE[sport]
    close: tuple[MarginName, ...] = ("close",) if low <= margin <= high else ()
    return (*close, *(name for name, least in _AT_LEAST[sport] if margin >= least))
