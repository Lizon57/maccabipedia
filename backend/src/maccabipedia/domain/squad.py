"""The squad rules (T30): his numbers, the captains, the top scorers, the coaches'
records. Pure, over the dataset's rows of **official** games (D82); the season page uses them
and the player page (T29) will again.
"""

from collections import defaultdict
from collections.abc import Collection, Iterable, Mapping
from dataclasses import dataclass
from datetime import date

from maccabipedia.domain import rules
from maccabipedia.domain.enums import Position, Result, Sport
from maccabipedia.domain.models import Game, Official

# The wiki's `MainPosition` codes, per sport (cargo-declarations: Volleyball_Players_Positions).
POSITION_OF_CODE: dict[Sport, dict[int, Position]] = {
    Sport.FOOTBALL: {
        1: Position.GOALKEEPER,
        2: Position.DEFENDER,
        3: Position.MIDFIELDER,
        4: Position.ATTACKER,
    },
    Sport.BASKETBALL: {1: Position.GUARD, 3: Position.FORWARD, 5: Position.CENTER},
    Sport.VOLLEYBALL: {
        1: Position.LIBERO,
        2: Position.OUTSIDE_HITTER,
        3: Position.SETTER,
        4: Position.MIDDLE_BLOCKER,
        5: Position.OPPOSITE,
    },
}

# Fewer Maccabi lines than this in a game that has a result: the lineup is known only in part.
MIN_LINEUP_LINES: dict[Sport, int] = {Sport.FOOTBALL: 11, Sport.BASKETBALL: 5, Sport.VOLLEYBALL: 6}
# The wiki's own rule (`שליפת קפטנים`): a lineup captain in more than this many games.
CAPTAIN_AFTER_GAMES = 5
# A season page's staff row with one of these roles is the head coach, who comes from the games.
HEAD_COACH_ROLES = frozenset({"מאמן", "מאמן ראשי"})
# A shirt number above this is a typo on the wiki (a card of 2011/12 says 113): the build drops it.
MAX_SHIRT_NUMBER = 99


def position_of_code(sport: Sport, code: int | None) -> Position | None:
    """The position a `MainPosition` code means in this sport; ``None`` for no code.

    Raises ``ValueError`` for a code the sport does not have (the caller warns and uses null).
    """
    if code is None:
        return None
    try:
        return POSITION_OF_CODE[sport][code]
    except KeyError:
        raise ValueError(f"{sport.value}: unknown MainPosition {code}") from None


def worn_numbers(sport: Sport, worn: Iterable[tuple[date, int, int | None]]) -> list[int]:
    """The shirt numbers worn, most games first; a tie goes to the one worn earliest.

    ``worn`` is (played on, game id, number) for each of his lines. 0 is a real number in
    basketball; in football it means unknown (D95). A number above ``MAX_SHIRT_NUMBER`` never
    gets here: the build drops it (T32).
    """
    games: dict[int, set[int]] = defaultdict(set)
    first: dict[int, tuple[date, int]] = {}
    for played_on, game_id, number in worn:
        if number is None or (sport is Sport.FOOTBALL and number == 0):
            continue
        games[number].add(game_id)
        first[number] = min(first.get(number, (played_on, game_id)), (played_on, game_id))
    return sorted(games, key=lambda number: (-len(games[number]), first[number], number))


def main_number(sport: Sport, worn: Iterable[tuple[date, int, int | None]]) -> int | None:
    """The number worn in most games (`worn_numbers`' first); ``None`` when there is none."""
    return next(iter(worn_numbers(sport, worn)), None)


def season_captains(stored: Collection[int], captain_games: Mapping[int, int]) -> set[int]:
    """The stored captains (the season page's text) plus any lineup captain in more than
    ``CAPTAIN_AFTER_GAMES`` games. ``captain_games``: person -> games he captained."""
    return set(stored) | {
        person for person, games in captain_games.items() if games > CAPTAIN_AFTER_GAMES
    }


def top_scorers(scored: Mapping[int, int | None], named: bool) -> set[int]:
    """Everyone with the most goals / points of the season, when it is above 0 (a tie marks
    all). Unknown (null) counts for nothing. ``named``: the season's goals / points are recorded
    in enough games (`leaders.is_named`); when not, nobody is marked."""
    if not named:
        return set()
    known = [value for value in scored.values() if value is not None]
    best = max(known, default=0)
    if best <= 0:
        return set()
    return {person for person, value in scored.items() if value == best}


def maccabi_head_coaches(officials: Iterable[Official]) -> list[int]:
    """The person IDs of Maccabi's head coaches among one game's officials."""
    return [o.person_id for o in officials if o.side == "maccabi" and o.role == "head_coach"]


def needs_lineup(game: Game) -> bool:
    """A game that was played and has a score (not awarded): its lineup should be known."""
    return (
        game.awarded is None and game.score_maccabi is not None and game.score_opponent is not None
    )


def lineup_is_partial(sport: Sport, maccabi_lines: int) -> bool:
    """No lineup, or fewer Maccabi lines than a team fields."""
    return maccabi_lines < MIN_LINEUP_LINES[sport]


def player_sort_key(
    position: Position | None, games: int, scored: int | None, name: str
) -> tuple[int, int, int, str]:
    """The owner's order: position (none last), most games, most goals / points, then name."""
    return (
        position if position is not None else len(Position) + 1,
        -games,
        -(scored if scored is not None else -1),
        name,
    )


@dataclass
class CoachTally:
    """A head coach's games of the season, counted with the site's result rule (a shoot-out
    decides, so these add up to the season record)."""

    first_game: date
    last_game: date
    games: int = 0
    wins: int = 0
    draws: int = 0
    losses: int = 0


def tally_coaches(coached: Iterable[tuple[Game, int]]) -> dict[int, CoachTally]:
    """Per coach (person ID): his first and last game and his record. ``coached`` is each
    official game with its Maccabi head coach; a game with no result counts in ``games`` only."""
    tallies: dict[int, CoachTally] = {}
    for game, person_id in coached:
        tally = tallies.setdefault(person_id, CoachTally(game.played_on, game.played_on))
        tally.first_game = min(tally.first_game, game.played_on)
        tally.last_game = max(tally.last_game, game.played_on)
        tally.games += 1
        result = rules.derive_result(game)
        if result is Result.WIN:
            tally.wins += 1
        elif result is Result.DRAW:
            tally.draws += 1
        elif result is Result.LOSS:
            tally.losses += 1
    return tallies
