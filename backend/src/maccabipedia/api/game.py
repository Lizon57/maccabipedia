"""A game's page (T41): the rows of one game -> the `GameDetail` answer.

Pure (D65): a store passes a `GameRows`. The played score, the neighbours and the boxscore are
decided here and in the files this one calls.
"""

from collections.abc import Container, Mapping
from dataclasses import dataclass

from maccabipedia.api import assemble, boxscore
from maccabipedia.api.assemble import Refs
from maccabipedia.api.schemas.game import GameDetail
from maccabipedia.domain.appearances import BoxscoreRows
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Game, Person


@dataclass(frozen=True)
class GameRows:
    """What one game's page reads."""

    sport: Sport
    refs: Refs
    game: Game
    previous: Game | None  # the sport's game before it, by (played_on, id)
    following: Game | None  # and after it
    box: BoxscoreRows | None  # its player rows; none when it has no lineup rows
    people: Mapping[int, Person]
    pages: Container[int]  # the people who have a player page
    opponents: Container[int]  # the clubs that have a page (group IDs)


def build_game(rows: GameRows) -> GameDetail:
    game = rows.game
    played = (
        None
        if game.score_maccabi is None or game.score_opponent is None
        else (game.score_maccabi, game.score_opponent)
    )
    box = (
        None
        if rows.box is None
        else boxscore.boxscore(
            rows.sport,
            rows.box,
            rows.refs.teams[game.opponent_id].name,
            played,
            rows.people,
            rows.pages,
        )
    )
    return assemble.game_detail(
        game,
        rows.sport,
        rows.refs,
        rows.previous,
        rows.following,
        box,
        opponent_has_page=rows.refs.teams[game.opponent_id].group_id in rows.opponents,
    )
