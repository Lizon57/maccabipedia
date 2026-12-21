"""The game rules, in one place: the build checks with them and the API reads with them (D61).

Everything here is the same for every sport; the only per-sport input is ``AWARDED_DEFAULT``.
"""

from typing import Protocol

from maccabipedia.dataset.enums import Awarded, Penalties, Result, Sport

# The score of an awarded game as (winner, loser): football 3:0, basketball 20:0 (FIBA
# forfeit), volleyball 3:0 in sets. Older eras are handled by per-game overrides.
AWARDED_DEFAULT: dict[Sport, tuple[int, int]] = {
    Sport.FOOTBALL: (3, 0),
    Sport.BASKETBALL: (20, 0),
    Sport.VOLLEYBALL: (3, 0),
}


class _Scored(Protocol):
    @property
    def score_maccabi(self) -> int | None: ...
    @property
    def score_opponent(self) -> int | None: ...
    @property
    def penalties(self) -> Penalties | None: ...
    @property
    def awarded(self) -> Awarded | None: ...
    @property
    def awarded_maccabi(self) -> int | None: ...
    @property
    def awarded_opponent(self) -> int | None: ...


def default_awarded_score(sport: Sport, awarded: Awarded) -> tuple[int, int]:
    """The sport's default awarded score as (Maccabi, opponent)."""
    winner, loser = AWARDED_DEFAULT[sport]
    return (winner, loser) if awarded is Awarded.WIN else (loser, winner)


def awarded_winner_agrees(awarded: Awarded, maccabi: int, opponent: int) -> bool:
    """True when the score's winner is the side ``awarded`` says (a tie never agrees)."""
    return maccabi > opponent if awarded is Awarded.WIN else opponent > maccabi


def awarded_score(game: _Scored, sport: Sport) -> tuple[int, int] | None:
    """(Maccabi, opponent): null when not awarded, the override when set, else the default."""
    if game.awarded is None:
        return None
    if game.awarded_maccabi is not None and game.awarded_opponent is not None:
        return game.awarded_maccabi, game.awarded_opponent
    return default_awarded_score(sport, game.awarded)


def shown_score(game: _Scored, sport: Sport) -> tuple[int, int] | None:
    """The score to show: the awarded score when awarded, otherwise the played score."""
    if game.awarded is not None:
        return awarded_score(game, sport)
    if game.score_maccabi is None or game.score_opponent is None:
        return None
    return game.score_maccabi, game.score_opponent


def is_clean_sheet(game: _Scored, sport: Sport) -> bool:
    """True when the shown score exists and the opponent's part is 0 (the wiki's
    `ResultOpponent = 0`): an awarded win counts, an awarded loss or a game with no score not."""
    shown = shown_score(game, sport)
    return shown is not None and shown[1] == 0


def derive_result(game: _Scored) -> Result | None:
    """Awarded decides; else the higher score; on a tie penalties decide, else a draw."""
    if game.awarded is not None:
        return Result.WIN if game.awarded is Awarded.WIN else Result.LOSS
    if game.score_maccabi is None or game.score_opponent is None:
        return None
    if game.score_maccabi != game.score_opponent:
        return Result.WIN if game.score_maccabi > game.score_opponent else Result.LOSS
    if game.penalties is Penalties.WON:
        return Result.WIN
    if game.penalties is Penalties.LOST:
        return Result.LOSS
    return Result.DRAW
