"""The career rules of the player page (T29): periods, titles and the order of rows.

Pure. A season is a key ``season_years(label)``, so seasons sort by time.
"""

from collections import defaultdict
from collections.abc import Collection, Iterable, Mapping
from dataclasses import dataclass

from maccabipedia.domain import rules, shelf
from maccabipedia.domain.enums import CompetitionKind
from maccabipedia.domain.models import Competition

SeasonKey = tuple[int, int]
# The kinds in the order the career table and the titles list them.
KIND_ORDER = (
    CompetitionKind.LEAGUE,
    CompetitionKind.CUP,
    CompetitionKind.INTERNATIONAL,
    CompetitionKind.OTHER,
)
CHAMPIONSHIP_NAME = "אליפות"  # every league won is one row, whatever the league is called
OPPONENT_ROWS = 15  # the table lists this many opponents, the ones with the most games


def split_periods(played: Iterable[SeasonKey], known: Iterable[SeasonKey]) -> list[list[SeasonKey]]:
    """His seasons in periods. A period ends only when he missed a *known* season: one the
    sport has (``known``: seasons with at least one official game of a full Maccabi lineup). A
    year with no season, or a season whose lineups are not known, never splits it."""
    ordered = sorted(set(played))
    known_seasons = sorted(set(known))
    periods: list[list[SeasonKey]] = []
    for season in ordered:
        if periods and not any(periods[-1][-1] < other < season for other in known_seasons):
            periods[-1].append(season)
        else:
            periods.append([season])
    return periods


def is_current(last_played: SeasonKey, known: Iterable[SeasonKey]) -> bool:
    """He played in the sport's latest known season: no known season comes after his last."""
    return not any(other > last_played for other in known)


@dataclass(frozen=True)
class TitleRow:
    title: shelf.TitleKind
    name: str
    seasons: tuple[str, ...]  # season labels, oldest first (a competition won twice in a season
    # by two editions shows twice)


def title_group_name(competition: Competition) -> str:
    """The name of a competition's row: its current name, then the shelf's own wording."""
    name = competition.current_name or competition.name
    return shelf.TITLE_GROUP_NAMES.get(name, name)


def title_rows(
    won: Iterable[tuple[str, Competition]],
    season_key: Mapping[str, SeasonKey],
) -> list[TitleRow]:
    """The titles list. ``won`` is (season label, competition) of every won official entry of a
    season he took part in. Every league is one `אליפות` row; any other competition is a
    `trophy` row by its current name. Order: the championship, then cup, international, other,
    each by the shelf's rank."""
    seasons: dict[tuple[bool, str], list[str]] = defaultdict(list)
    sort: dict[tuple[bool, str], tuple[int, int, str]] = {}
    for label, competition in won:
        is_league = competition.is_league
        name = CHAMPIONSHIP_NAME if is_league else title_group_name(competition)
        key = (is_league, name)
        seasons[key].append(label)
        kind_rank = 0 if is_league else KIND_ORDER.index(rules.competition_kind(competition))
        rank = competition.shelf_rank if competition.shelf_rank is not None else 10**6
        sort[key] = min(sort.get(key, (kind_rank, rank, name)), (kind_rank, rank, name))
    return [
        TitleRow(
            title=shelf.won_kind(key[0]),
            name=key[1],
            seasons=tuple(sorted(seasons[key], key=lambda label: season_key[label])),
        )
        for key in sorted(seasons, key=lambda key: sort[key])
    ]


def top_opponents(games: Mapping[int, int], names: Mapping[int, str]) -> list[int]:
    """The opponents with the most games, then by name: the first ``OPPONENT_ROWS``."""
    return sorted(games, key=lambda opponent: (-games[opponent], names[opponent]))[:OPPONENT_ROWS]


def known_seasons_of(partial: Mapping[SeasonKey, Collection[bool]]) -> set[SeasonKey]:
    """Seasons with at least one official game whose Maccabi lineup is full. ``partial`` maps a
    season to the ``lineup_is_partial`` answer of each of its official games."""
    return {season for season, flags in partial.items() if not all(flags)}
