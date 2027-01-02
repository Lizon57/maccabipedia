"""A thing with games in a portal's list (T58, T146): a club or a venue, and what the list is
filtered by."""

from collections.abc import Iterable, Sequence

from maccabipedia.api.parts import assemble
from maccabipedia.api.parts.facts import SportFacts
from maccabipedia.api.parts.record_view import best
from maccabipedia.api.schemas.common import BiggestWin, BigMomentName, GamesRow
from maccabipedia.domain import rules
from maccabipedia.domain.enums import CompetitionKind
from maccabipedia.domain.models import Game
from maccabipedia.domain.search import stage_of
from maccabipedia.text.names import search_text


def games_row(
    facts: SportFacts,
    games: Sequence[Game],
    *,
    row_id: int,
    name: str,
    names: Iterable[str],
    country: str | None,
) -> GamesRow:
    """``games``: its official games, oldest first; ``names``: every name it had."""
    refs = facts.refs
    kinds = {rules.competition_kind(refs.competitions[game.competition_id]) for game in games}
    seasons = {game.season_id for game in games}
    places = {assemble.PLACES[game.home_away] for game in games if game.home_away is not None}
    won = best(games, facts.sport, rules.win_rank)
    return GamesRow(
        id=row_id,
        name=name,
        search=search_text(name, *names),
        country=country,
        record=assemble.official_record(games, facts.sport, refs),
        kinds=[kind.value for kind in CompetitionKind if kind in kinds],
        places=[place for place in assemble.PLACE_ORDER if place in places],
        big_moments=_big_moments(games),
        decades=sorted({refs.seasons[each].start_year // 10 * 10 for each in seasons}),
        first_year=games[0].played_on.year,
        last_game=games[-1].played_on,
        this_season=bool(facts.seasons) and facts.seasons[-1].id in seasons,
        biggest_win=None if won is None else _biggest(won, facts),
    )


def _big_moments(games: Sequence[Game]) -> list[BigMomentName]:
    moments: list[BigMomentName] = []
    if any(stage_of(game.fixture) == "final" for game in games):
        moments.append("final")
    if any(game.won_title for game in games):
        moments.append("title")
    return moments


def _biggest(game: Game, facts: SportFacts) -> BiggestWin:
    summary = assemble.game_summary(game, facts.sport, facts.refs)
    assert summary.score is not None  # a ranked win has a shown score
    return BiggestWin(score=summary.score, played_on=game.played_on)
