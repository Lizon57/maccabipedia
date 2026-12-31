"""The titles rules (T29, T75): which row a won competition belongs to and how rows are ordered,
the cup a title is drawn as, and where a title is placed in time. Pure.

The player page and the titles pages share the grouping (kind, name, order) and differ only in
the name of the championship row (`אליפות` on a player, `אליפות המדינה` on the titles pages).
"""

from collections import defaultdict
from collections.abc import Iterable, Mapping
from datetime import date
from enum import StrEnum

from maccabipedia.corrections.title_group_names import TITLE_GROUP_NAMES
from maccabipedia.domain import rules, shelf
from maccabipedia.domain.enums import CompetitionKind
from maccabipedia.domain.models import Achievement, Competition, Game
from maccabipedia.domain.season_slug import season_years
from maccabipedia.text.names import match_key

# The kinds in the order the career table and the titles list them.
KIND_ORDER = (
    CompetitionKind.LEAGUE,
    CompetitionKind.CUP,
    CompetitionKind.INTERNATIONAL,
    CompetitionKind.OTHER,
)
PROMOTION_NAME = "עליית ליגה"  # every second-tier league won is one row (T32)
PLAYER_CHAMPIONSHIP_NAME = "אליפות"  # the player page's row, whatever the league is called
CHAMPIONSHIP_NAME = "אליפות המדינה"  # the titles pages' row

_STATE_CUP = match_key("גביע המדינה")
_SUPER_CUPS = frozenset(match_key(name) for name in ("אלוף האלופים", "הסופרקאפ הישראלי"))
_UNRANKED = 10**6

GroupKey = tuple[shelf.TitleKind, str]
GroupSort = tuple[int, int, str]


class Cup(StrEnum):
    """How a title is drawn."""

    PLATE = "plate"  # a championship
    STATE_CUP = "state_cup"
    SUPER_CUP = "super_cup"
    INTERNATIONAL = "international"
    OTHER = "other"


def group_key(competition: Competition, championship_name: str) -> GroupKey:
    """The row a won competition belongs to: every top-tier league is one championship row, every
    second-tier league one promotion row, any other competition a trophy row by its current name
    (the shelf's own wording for two of them)."""
    kind = shelf.won_kind(competition)
    if kind is shelf.TitleKind.CHAMPIONSHIP:
        return kind, championship_name
    if kind is shelf.TitleKind.PROMOTION:
        return kind, PROMOTION_NAME
    name = competition.current_name or competition.name
    return kind, TITLE_GROUP_NAMES.get(name, name)


def group_sort(competition: Competition, key: GroupKey) -> GroupSort:
    """Where a row stands: the championship, then cup, international, other, each by the shelf's
    rank, the promotion last. A row has the least of its competitions' values."""
    kind, name = key
    if kind is shelf.TitleKind.CHAMPIONSHIP:
        kind_rank = 0
    elif kind is shelf.TitleKind.PROMOTION:
        kind_rank = len(KIND_ORDER) + 1
    else:
        kind_rank = KIND_ORDER.index(rules.competition_kind(competition))
    rank = competition.shelf_rank if competition.shelf_rank is not None else _UNRANKED
    return kind_rank, rank, name


def cup_of(competition: Competition) -> Cup:
    """The cup drawn for a title: a plate for a championship, the State Cup, a super cup, an
    international cup, else the small one."""
    if shelf.won_kind(competition) is shelf.TitleKind.CHAMPIONSHIP:
        return Cup.PLATE
    key = match_key(competition.current_name or competition.name)
    if key == _STATE_CUP:
        return Cup.STATE_CUP
    if key in _SUPER_CUPS:
        return Cup.SUPER_CUP
    if competition.is_international:
        return Cup.INTERNATIONAL
    return Cup.OTHER


def season_end(label: str) -> date:
    """Where a title with no game is placed: the end of its season, 30 June of the label's last
    year, 31 December for a single-year label."""
    first, last = season_years(label)
    return date(last, 12, 31) if first == last else date(last, 6, 30)


def title_games(
    games: Iterable[Game],
    entries: Iterable[Achievement],
    competitions: Mapping[int, Competition],
) -> dict[tuple[int, int], Game]:
    """The game that won each title, by (season ID, competition group ID), for the won official
    ``entries``: the game the wiki marks, the later of two (``games`` by date), and none when two
    editions were won in one season, since nothing says which game is whose."""
    editions: dict[tuple[int, int], int] = defaultdict(int)
    for entry in rules.official_only(entries, competitions):
        if shelf.is_won(entry.result):
            editions[(entry.season_id, competitions[entry.competition_id].group_id)] += 1
    marked: dict[tuple[int, int], Game] = {}
    for game in games:
        if game.won_title:
            marked[(game.season_id, competitions[game.competition_id].group_id)] = game
    return {key: marked[key] for key, count in editions.items() if count == 1 and key in marked}
