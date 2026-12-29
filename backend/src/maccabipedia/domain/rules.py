"""The game rules, in one place: the build checks with them and the API reads with them (D61).

Everything here is the same for every sport; the only per-sport input is ``AWARDED_DEFAULT``.
"""

from collections.abc import Iterable, Mapping, Sequence
from typing import Protocol

from maccabipedia.domain.enums import Awarded, CompetitionKind, Penalties, Result, Sport
from maccabipedia.domain.models import Competition, EventHow, Game, SideName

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


def played_score(game: _Scored) -> tuple[int, int] | None:
    """(Maccabi, opponent) as played, whatever was awarded; null unless both are known."""
    if game.score_maccabi is None or game.score_opponent is None:
        return None
    return game.score_maccabi, game.score_opponent


def shown_score(game: _Scored, sport: Sport) -> tuple[int, int] | None:
    """The score to show: the awarded score when awarded, otherwise the played score."""
    if game.awarded is not None:
        return awarded_score(game, sport)
    return played_score(game)


def is_clean_sheet(game: _Scored, sport: Sport) -> bool:
    """True when the shown score exists and the opponent's part is 0 (the wiki's
    `ResultOpponent = 0`): an awarded win counts, an awarded loss or a game with no score not."""
    shown = shown_score(game, sport)
    return shown is not None and shown[1] == 0


def derive_result(game: _Scored) -> Result | None:
    """Awarded decides, then a shoot-out, then the higher score, else a draw.

    A shoot-out decides even when the played score is not a tie (the second leg of a tie that
    was level on aggregate: the wiki counts it "ניצחון בפנדלים", T12 Q3).
    """
    if game.awarded is not None:
        return Result.WIN if game.awarded is Awarded.WIN else Result.LOSS
    if game.score_maccabi is None or game.score_opponent is None:
        return None
    if game.penalties is Penalties.WON:
        return Result.WIN
    if game.penalties is Penalties.LOST:
        return Result.LOSS
    if game.score_maccabi != game.score_opponent:
        return Result.WIN if game.score_maccabi > game.score_opponent else Result.LOSS
    return Result.DRAW


def win_rank(game: _Scored, sport: Sport) -> tuple[int, int] | None:
    """How big a win is, for the biggest win of a club: (margin, Maccabi's score), higher is
    bigger; ties are the caller's (the latest game). ``None`` for a game that is no win on the
    played score: awarded (a technical result), unknown score, a draw or a loss, and a win only
    on penalties."""
    shown = None if game.awarded is not None else shown_score(game, sport)
    if shown is None or shown[0] <= shown[1] or derive_result(game) is not Result.WIN:
        return None
    return shown[0] - shown[1], shown[0]


def loss_rank(game: _Scored, sport: Sport) -> tuple[int, int] | None:
    """The same for a loss: (margin, the opponent's score); ``None`` unless a played-score loss."""
    shown = None if game.awarded is not None else shown_score(game, sport)
    if shown is None or shown[1] <= shown[0] or derive_result(game) is not Result.LOSS:
        return None
    return shown[1] - shown[0], shown[1]


class _Flagged(Protocol):
    @property
    def is_league(self) -> bool: ...
    @property
    def is_cup(self) -> bool: ...
    @property
    def is_international(self) -> bool: ...


def competition_kind(competition: _Flagged) -> CompetitionKind:
    """The kind of a competition, from its flags; with none it is ``OTHER``.

    No competition on the wiki has two flags today (measured, T31). Should one ever have them,
    this order decides: international, then league, then cup.
    """
    if competition.is_international:
        return CompetitionKind.INTERNATIONAL
    if competition.is_league:
        return CompetitionKind.LEAGUE
    if competition.is_cup:
        return CompetitionKind.CUP
    return CompetitionKind.OTHER


class _InCompetition(Protocol):
    @property
    def competition_id(self) -> int: ...


def official_only[R: _InCompetition](
    rows: Iterable[R], competitions: Mapping[int, Competition]
) -> list[R]:
    """The rows of official competitions (D82), in their order: games, or title entries."""
    return [row for row in rows if competitions[row.competition_id].is_official]


def official_games(games: Iterable[Game], competitions: Mapping[int, Competition]) -> list[Game]:
    """The games every number counts (D82)."""
    return official_only(games, competitions)


# --- Boxscore rules (T15) ---------------------------------------------------------------


def other_side(side: SideName) -> SideName:
    return "opponent" if side == "maccabi" else "maccabi"


def goal_counts_for(side: SideName, how: EventHow | None) -> SideName:
    """The side a goal counts for: an own goal counts for the other side."""
    return other_side(side) if how == "own_goal" else side


def running_scores(
    goals: Sequence[tuple[SideName, int | None]], played: tuple[int, int] | None
) -> list[tuple[int, int]] | None:
    """The score after each goal, as (Maccabi, opponent), in the order of ``goals``.

    ``goals`` is (side the goal counts for, minute) in the wiki's order. The scores are known
    only when every goal has a minute and the goals add up to the played score; otherwise
    ``None`` (the running score cannot be trusted). Ties in the minute keep the wiki's order.
    """
    if played is None or any(minute is None for _, minute in goals):
        return None
    order = sorted(range(len(goals)), key=lambda i: (goals[i][1] or 0, i))
    scores: list[tuple[int, int]] = [(0, 0)] * len(goals)
    maccabi = opponent = 0
    for index in order:
        if goals[index][0] == "maccabi":
            maccabi += 1
        else:
            opponent += 1
        scores[index] = (maccabi, opponent)
    if (maccabi, opponent) != played:
        return None
    return scores


EXTRA_TIME_AFTER = 100


def has_extra_time(minutes: Iterable[int | None]) -> bool:
    """Football: extra time happened iff a minute is above 100 (the wiki has no flag)."""
    return any(minute is not None and minute > EXTRA_TIME_AFTER for minute in minutes)


def volleyball_total_points(periods: Iterable[tuple[int, int]]) -> tuple[int, int]:
    """Volleyball points of a game as (Maccabi, opponent): the sum of its set points (D58)."""
    pairs = list(periods)
    return sum(m for m, _ in pairs), sum(o for _, o in pairs)
