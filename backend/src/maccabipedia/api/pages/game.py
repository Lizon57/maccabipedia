"""A game's page (T41): the rows of one game -> the `GameDetail` answer.

Pure (D65): the `ReadModel` passes a `GameRows`. The played score, the neighbours and the
boxscore are decided in the files this one calls.
"""

from dataclasses import dataclass

from maccabipedia.api.parts import assemble, boxscore
from maccabipedia.api.parts.facts import SportFacts
from maccabipedia.api.schemas.game import GameDetail, GameItem
from maccabipedia.domain.known import BoxscoreRows
from maccabipedia.domain.models import Game


@dataclass(frozen=True)
class GameRows:
    """What one game's page reads."""

    facts: SportFacts
    game: Game
    previous: Game | None  # the sport's game before it, by (played_on, id)
    following: Game | None  # and after it
    box: BoxscoreRows  # its rows; no lineup rows when the game has none
    items: list[GameItem]  # its collectibles


def build_game(rows: GameRows) -> GameDetail:
    box = boxscore.boxscore(rows.facts, rows.game, rows.box)
    return assemble.game_detail(
        rows.facts, rows.game, rows.previous, rows.following, box, rows.items
    )
