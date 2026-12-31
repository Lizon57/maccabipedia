"""The numbers of one set of official games, for the pages of a thing's games: a club's (T19)
and a place's (T148). Counted here, once, in Python (D134)."""

from collections import defaultdict
from collections.abc import Callable, Sequence

from maccabipedia.api.parts import assemble, leaders
from maccabipedia.api.parts.assemble import PLACE_ORDER, PLACES
from maccabipedia.api.parts.facts import SportFacts
from maccabipedia.api.schemas.common import GameSummary, PlaceName
from maccabipedia.api.schemas.leaders import LeaderFull, LeaderKindName, Leaders
from maccabipedia.api.schemas.record import (
    CompetitionRecord,
    MemoryGames,
    PlaceRecord,
    RecordView,
)
from maccabipedia.domain import rules
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.leaders import LeaderStatName
from maccabipedia.domain.models import Game

MEMORY_AFTER = 5  # this many games or fewer have no memory games
LEADER_ROWS = 30  # rows a leaders list sends: the lists run to hundreds of players (T60)


def latest(games: Sequence[Game]) -> Game:
    return max(games, key=lambda game: (game.played_on, game.id))


def _best(
    games: Sequence[Game], sport: Sport, rank: Callable[[Game, Sport], tuple[int, int] | None]
) -> Game | None:
    ranked = [
        ((found, game.played_on, game.id), game)
        for game in games
        if (found := rank(game, sport)) is not None
    ]
    return max(ranked, key=lambda item: item[0])[1] if ranked else None


def record_view(
    facts: SportFacts,
    official_games: Sequence[Game],
    *,
    leaders_after: int = 0,
    one_competition: bool = False,
) -> RecordView:
    """``official_games``: oldest first, at least one. ``leaders_after``: no leaders with this many
    games or fewer. ``one_competition``: the games are of one competition, so there are no records
    by competition and the leaders are of `all` only."""
    refs, sport = facts.refs, facts.sport
    by_competition: dict[int, list[Game]] = defaultdict(list)
    by_place: dict[PlaceName, list[Game]] = defaultdict(list)
    for game in official_games:
        by_competition[refs.competitions[game.competition_id].group_id].append(game)
        if game.home_away is not None:
            by_place[PLACES[game.home_away]].append(game)
    ordered = sorted(
        by_competition.items(),
        key=lambda item: (len(item[1]), latest(item[1]).played_on),
        reverse=True,
    )
    memory = None
    if len(official_games) > MEMORY_AFTER:

        def shown(game: Game | None) -> GameSummary | None:
            return None if game is None else assemble.game_summary(game, sport, refs)

        memory = MemoryGames(
            biggest_win=shown(_best(official_games, sport, rules.win_rank)),
            biggest_loss=shown(_best(official_games, sport, rules.loss_rank)),
            first=assemble.game_summary(official_games[0], sport, refs),
            last=assemble.game_summary(official_games[-1], sport, refs),
        )
    return RecordView(
        record=assemble.official_record(official_games, sport, refs),
        competitions=[
            CompetitionRecord(
                id=group_id,
                name=refs.competitions[latest(group).competition_id].name,
                record=assemble.official_record(group, sport, refs),
            )
            for group_id, group in ([] if one_competition else ordered)
        ],
        places=[
            PlaceRecord(place=place, record=assemble.official_record(by_place[place], sport, refs))
            for place in PLACE_ORDER
            if place in by_place
        ],
        memory=memory,
        leaders=(
            _leaders(facts, official_games, one_competition)
            if len(official_games) > leaders_after
            else None
        ),
    )


def _leaders(facts: SportFacts, games: Sequence[Game], one_competition: bool) -> Leaders | None:
    found = leaders.build_leaders(facts, games, named_only=False, top=LEADER_ROWS)
    if found is None or not one_competition:
        return found
    kinds = [of_kind for of_kind in found.kinds if of_kind.kind == "all"]
    listed = {row.person_id for of_kind in kinds for each in of_kind.lists for row in each.rows}
    return Leaders(people=[each for each in found.people if each.id in listed], kinds=kinds)


def full_list(
    facts: SportFacts, games: Sequence[Game], kind: LeaderKindName, stat: LeaderStatName
) -> LeaderFull | None:
    """One list of these games' leaders with everyone in it (T97): the page's own numbers,
    uncut. ``None`` when there is no such list."""
    if not games:
        return None
    found = leaders.build_leaders(facts, games, named_only=False)
    if found is None:
        return None
    wanted = next(
        (
            item
            for of_kind in found.kinds
            if of_kind.kind == kind
            for item in of_kind.lists
            if item.stat == stat
        ),
        None,
    )
    if wanted is None:
        return None
    listed = {row.person_id for row in wanted.rows}
    return LeaderFull(
        people=[person for person in found.people if person.id in listed], list=wanted
    )
