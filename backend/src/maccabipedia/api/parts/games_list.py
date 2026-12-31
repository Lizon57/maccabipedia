"""The games of a page's list of games (T116): a club's, later a ground's, a competition's, a
coach's. The page sends the newest games of each of its views; the whole list is asked for."""

from collections.abc import Iterable, Sequence

from maccabipedia.api.parts import assemble
from maccabipedia.api.parts.facts import SportFacts
from maccabipedia.api.schemas.common import ListedGame
from maccabipedia.domain.models import Game

FIRST_GAMES = 10  # the rows a closed list shows; the web app's `FIRST_GAMES` says the same


def listed(facts: SportFacts, games: Sequence[Game]) -> list[ListedGame]:
    """``games``: oldest first, by (played_on, id). The answer is newest first."""
    refs, sport = facts.refs, facts.sport
    return [
        ListedGame(
            **assemble.summary_fields(game, sport, refs),
            season=assemble.season_ref(refs.seasons[game.season_id]),
            competition_group_id=refs.competitions[game.competition_id].group_id,
            venue_page_id=assemble.venue_page_id(game, facts),
        )
        for game in reversed(games)
    ]


def first_games(facts: SportFacts, views: Iterable[Sequence[Game]]) -> list[ListedGame]:
    """The newest games of each view, joined, each once. ``views``: each oldest first."""
    found = {game.id: game for games in views for game in games[-FIRST_GAMES:]}
    return listed(facts, sorted(found.values(), key=lambda game: (game.played_on, game.id)))
