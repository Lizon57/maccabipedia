"""The game search (T13): a sport's games and a query -> `GameSearch` or a filter's choices.

A small row per game is made once at the load, with the values of every filter it matches. An
answer is one pass over the rows. A list of choices is counted with its own filter put aside, and
the two filters of a pair (`kind` and `competition`, `season` and `decade`) with both, as choosing
one lets go of the other. So a game that fails no chosen filter is found and counts in every list;
one whose failed filters are all of one group counts in that group's lists only; any other counts
nowhere. What is found applies every value asked for.
"""

from collections import defaultdict
from collections.abc import Hashable, Mapping, Sequence
from dataclasses import dataclass

from maccabipedia.api.parts import assemble, games_list
from maccabipedia.api.parts.facts import SportFacts
from maccabipedia.api.schemas.common import ListedGame
from maccabipedia.api.schemas.search import (
    Choice,
    ChosenNames,
    FoundRecord,
    GameChoices,
    GameSearch,
    LongFilterName,
    NamedChoice,
    SearchQuery,
    ShortChoices,
)
from maccabipedia.domain import rules, squad
from maccabipedia.domain.enums import CompetitionKind
from maccabipedia.domain.models import Game
from maccabipedia.domain.search import margins_of, sport_margins, stage_of
from maccabipedia.domain.season_slug import season_slug
from maccabipedia.text.names import is_placeholder_name, search_text

# The filters, each a field of `SearchQuery`; a row has its values in this order.
FILTERS = (
    "opponent",
    "competition",
    "kind",
    "stage",
    "place",
    "result",
    "season",
    "decade",
    "venue",
    "coach",
    "margin",
)
_AT = {name: index for index, name in enumerate(FILTERS)}
# Per filter of `FILTERS`, its group: a pair has one, every other filter its own.
_PAIRED = {"kind": "competition", "decade": "season"}
_GROUP = tuple(_AT[_PAIRED.get(name, name)] for name in FILTERS)
LONG_FILTERS: tuple[LongFilterName, ...] = (
    "opponent",
    "competition",
    "season",
    "venue",
    "coach",
)
SHORT_FILTERS = ("kind", "stage", "place", "result", "decade", "margin")


@dataclass(frozen=True, slots=True)
class _Row:
    game: Game
    official: bool
    values: tuple[tuple[Hashable, ...], ...]  # per filter of `FILTERS`; none known: empty
    outcome: assemble.Outcome
    win_rank: tuple[int, int] | None
    loss_rank: tuple[int, int] | None


@dataclass(frozen=True, slots=True)
class _Named:
    name: str
    search: str


@dataclass(frozen=True)
class SearchIndex:
    """One sport's search, built once."""

    facts: SportFacts
    rows: Sequence[_Row]  # by (played_on, id)
    # Per long filter: every value the sport's games have, in the order that breaks a tie of
    # counts (seasons: the order of the list itself).
    names: Mapping[str, Mapping[Hashable, _Named]]
    short: Mapping[str, Sequence[Hashable]]  # per short filter: its values, in their order


def _one(value: Hashable | None) -> tuple[Hashable, ...]:
    return () if value is None else (value,)


def _coaches(facts: SportFacts, game: Game) -> tuple[int, ...]:
    """Maccabi's head coaches of the game; the wiki's stand-in for an unknown one is nobody."""
    return tuple(
        person_id
        for person_id in squad.maccabi_head_coaches(facts.officials.get(game.id, ()))
        if not is_placeholder_name(facts.people[person_id].name)
    )


def _row(facts: SportFacts, game: Game) -> _Row:
    refs, sport = facts.refs, facts.sport
    competition = refs.competitions[game.competition_id]
    season = refs.seasons[game.season_id]
    result = rules.derive_result(game)
    return _Row(
        game=game,
        official=competition.is_official,
        values=(
            (refs.teams[game.opponent_id].group_id,),
            (competition.group_id,),
            (rules.competition_kind(competition).value,),
            _one(stage_of(game.fixture)),
            _one(None if game.home_away is None else assemble.HOME_AWAY_NAMES[game.home_away]),
            _one(None if result is None else assemble.RESULT_NAMES[result]),
            (season_slug(season.label),),
            (season.start_year // 10 * 10,),
            _one(None if game.venue_id is None else refs.venues[game.venue_id].group_id),
            _coaches(facts, game),
            margins_of(game, sport),
        ),
        outcome=assemble.outcome(game, sport),
        win_rank=rules.win_rank(game, sport),
        loss_rank=rules.loss_rank(game, sport),
    )


def _names(facts: SportFacts) -> dict[str, dict[Hashable, _Named]]:
    """A club, a competition and a place are their group, found by every name of it (D140)."""
    refs, games = facts.refs, facts.games
    # each name once: a club's thousand games would otherwise make a thousand keys of it
    keys: dict[str, dict[Hashable, dict[str, None]]] = {name: {} for name in LONG_FILTERS}
    shown: dict[str, dict[Hashable, str]] = {name: {} for name in LONG_FILTERS}

    def add(filter_name: str, value: Hashable, name: str, *others: str | None) -> None:
        shown[filter_name][value] = name  # games come oldest first: the latest game's name stays
        keys[filter_name].setdefault(value, {}).update(
            dict.fromkeys(each for each in (name, *others) if each)
        )

    for game in games:
        team = refs.teams[game.opponent_id]
        add("opponent", team.group_id, team.group_name, team.name)
        competition = refs.competitions[game.competition_id]
        current = competition.current_name or competition.name
        add("competition", competition.group_id, current, competition.name)
        season = refs.seasons[game.season_id]
        add("season", season_slug(season.label), season.label)
        if game.venue_id is not None:
            venue = refs.venues[game.venue_id]
            add("venue", venue.group_id, venue.group_name, venue.name)
        for person_id in _coaches(facts, game):
            add("coach", person_id, facts.people[person_id].name)

    def order(filter_name: str) -> list[Hashable]:
        found = shown[filter_name]
        if filter_name == "season":
            return list(reversed(found))  # first met oldest first
        return sorted(found, key=lambda value: (found[value], str(value)))

    return {
        filter_name: {
            value: _Named(
                shown[filter_name][value],
                search_text(shown[filter_name][value], *keys[filter_name][value]),
            )
            for value in order(filter_name)
        }
        for filter_name in LONG_FILTERS
    }


def build_index(facts: SportFacts) -> SearchIndex:
    rows = [_row(facts, game) for game in facts.games]
    decades = {value for row in rows for value in row.values[_AT["decade"]]}
    return SearchIndex(
        facts=facts,
        rows=rows,
        names=_names(facts),
        short={
            "kind": [kind.value for kind in CompetitionKind],
            "stage": ["final", "semi", "quarter", "last16"],
            "place": list(assemble.HOME_AWAY_NAMES.values()),
            "result": list(assemble.RESULT_NAMES.values()),
            "decade": sorted(decades, key=str, reverse=True),
            "margin": list(sport_margins(facts.sport)),
        },
    )


def _known(index: SearchIndex, query: SearchQuery) -> bool:
    """Whether the sport's games have every named thing the query asks for."""
    if query.margin is not None and query.margin not in index.short["margin"]:
        return False
    return all(
        (value := getattr(query, name)) is None or value in index.names[name]
        for name in LONG_FILTERS
    )


def _pass(
    index: SearchIndex, query: SearchQuery, counted: Sequence[str]
) -> tuple[list[_Row], dict[str, dict[Hashable, int]]]:
    """The rows found, oldest first, and the games of each value of the ``counted`` filters."""
    chosen = [
        (at, value)
        for at, name in enumerate(FILTERS)
        if (value := getattr(query, name)) is not None
    ]
    every = query.official == "all"
    tallies: dict[str, defaultdict[Hashable, int]] = {name: defaultdict(int) for name in counted}
    wanted = [(_AT[name], tally) for name, tally in tallies.items()]
    of_group = [[(at, t) for at, t in wanted if _GROUP[at] == group] for group in _GROUP]
    found: list[_Row] = []
    for row in index.rows:
        if not (every or row.official):
            continue
        values = row.values
        failed = -1  # the group of the filters it fails
        for at, value in chosen:
            if value not in values[at]:
                if failed >= 0 and failed != _GROUP[at]:
                    break  # fails two groups: counts nowhere
                failed = _GROUP[at]
        else:
            if failed < 0:
                found.append(row)
                lists = wanted
            else:
                lists = of_group[failed]
            for at, tally in lists:
                for each in values[at]:
                    tally[each] += 1
    return found, {name: dict(tally) for name, tally in tallies.items()}


def _ordered(found: Sequence[_Row], sort: str | None, limit: int) -> list[_Row]:
    """The first ``limit`` of the found rows (oldest first) in the order of ``sort``."""
    if sort == "old":
        return list(found[:limit])
    newest = found[::-1]
    if sort is None:
        return list(newest[:limit])
    ranks = [(row.win_rank if sort == "win" else row.loss_rank, row) for row in newest]
    # A stable sort of the newest first: the latest of equal games leads.
    ranked = sorted(
        ((rank, row) for rank, row in ranks if rank is not None),
        key=lambda item: item[0],
        reverse=True,
    )
    rest = [row for rank, row in ranks if rank is None]
    return [*(row for _, row in ranked), *rest][:limit]


def _listed(index: SearchIndex, rows: Sequence[_Row]) -> list[ListedGame]:
    """These rows as the page's cards, in their order."""
    return games_list.listed(index.facts, [row.game for row in reversed(rows)])


def build_search(index: SearchIndex, query: SearchQuery) -> GameSearch | None:
    """``None``: the query names a thing the sport's games do not have."""
    if not _known(index, query):
        return None
    found, counts = _pass(index, query, SHORT_FILTERS)
    biggest: _Row | None = None
    best: tuple[int, int] | None = None
    for row in found:  # oldest first, so `>=` keeps the latest of equal wins
        if row.win_rank is not None and (best is None or row.win_rank >= best):
            biggest, best = row, row.win_rank
    first = _listed(index, found[:1])
    last = _listed(index, found[-1:])
    return GameSearch(
        chosen=ChosenNames(
            **{
                name: None
                if (value := getattr(query, name)) is None
                else index.names[name][value].name
                for name in LONG_FILTERS
            }
        ),
        total=len(found),
        record=FoundRecord(**assemble.tally(row.outcome for row in found)),
        first=first[0] if first else None,
        last=last[0] if last else None,
        biggest_win=None if biggest is None else _listed(index, [biggest])[0],
        games=_listed(index, _ordered(found, query.sort, query.limit)),
        choices=ShortChoices(
            **{
                name: [
                    Choice(value=str(value), games=counts[name].get(value, 0))
                    for value in index.short[name]
                ]
                for name in SHORT_FILTERS
            }
        ),
    )


def build_choices(
    index: SearchIndex, name: LongFilterName, query: SearchQuery
) -> GameChoices | None:
    if not _known(index, query):
        return None
    counts = _pass(index, query, (name,))[1][name]
    values = list(index.names[name])
    if name != "season":
        values.sort(key=lambda value: -counts.get(value, 0))  # stable: then by name
    return GameChoices(
        choices=[
            NamedChoice(
                value=str(value),
                name=index.names[name][value].name,
                search=index.names[name][value].search,
                games=counts.get(value, 0),
            )
            for value in values
        ]
    )
