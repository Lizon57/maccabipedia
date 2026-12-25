"""Small enums shared by every sport (D58, D60). ``None`` always means "none"."""

from enum import Enum, IntEnum, StrEnum
from typing import cast


class Sport(StrEnum):
    """The sport is a folder in the static data, never a field of a row (D62)."""

    FOOTBALL = "football"
    BASKETBALL = "basketball"
    VOLLEYBALL = "volleyball"


# The sports whose season page has a captain and staff text (football's is prose only).
HAS_SEASON_TEXT = (Sport.BASKETBALL, Sport.VOLLEYBALL)


class HomeAway(IntEnum):
    HOME = 1
    AWAY = 2
    NEUTRAL = 3
    # Our home game moved elsewhere as a punishment; the opponent's punishments are not marked.
    RADIUS = 4


class Awarded(IntEnum):
    """A technical result: the game was decided at the table, not on the field."""

    WIN = 1
    LOSS = 2


class Penalties(IntEnum):
    """A penalty shoot-out, from Maccabi's side."""

    WON = 1
    LOST = 2


class Result(IntEnum):
    """The derived result of a game. Same numbers as Cargo's ``ResultOpt``."""

    WIN = 1
    DRAW = 2
    LOSS = 3


class CompetitionKind(StrEnum):
    """What sort of competition it is (T31): derived from its flags, never stored (D58)."""

    LEAGUE = "league"
    CUP = "cup"
    INTERNATIONAL = "international"
    OTHER = "other"


class Foot(IntEnum):
    """A footballer's stronger foot, the wiki's own `PreferFoot` codes (T29)."""

    RIGHT = 1
    LEFT = 2
    BOTH = 3


class Position(IntEnum):
    """A player's main position (the wiki's `MainPosition`, T30). Each sport has its own codes
    on the wiki, so the values here are unique across sports and `domain/squad.py` maps them."""

    GOALKEEPER = 1
    DEFENDER = 2
    MIDFIELDER = 3
    ATTACKER = 4
    GUARD = 5
    FORWARD = 6
    CENTER = 7
    LIBERO = 8
    OUTSIDE_HITTER = 9
    SETTER = 10
    MIDDLE_BLOCKER = 11
    OPPOSITE = 12


class SongKind(IntEnum):
    """The wiki's song category (`קטגוריה`): stands, player, studio or title song (T49)."""

    STANDS = 1
    PLAYER = 2
    STUDIO = 3
    CHAMPIONSHIP = 4


def names[E: Enum, N: str](members: type[E]) -> dict[E, N]:
    """What the API calls each member: its lowercase name. The caller's annotation names the
    `Literal` the answers use, and a test checks the two agree (`test_assemble.py`)."""
    return cast(dict[E, N], {member: member.name.lower() for member in members})
