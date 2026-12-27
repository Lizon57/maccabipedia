"""The career rules of the player page (T29): periods, titles and the order of rows.

Pure. A season is a key ``season_years(label)``, so seasons sort by time.
"""

from collections import defaultdict
from collections.abc import Collection, Iterable, Mapping
from dataclasses import dataclass

from maccabipedia.domain import shelf, titles
from maccabipedia.domain.models import Competition

SeasonKey = tuple[int, int]
KIND_ORDER = titles.KIND_ORDER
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


def title_rows(
    won: Iterable[tuple[str, Competition]],
    season_key: Mapping[str, SeasonKey],
) -> list[TitleRow]:
    """The titles list. ``won`` is (season label, competition) of every won official entry of a
    season he took part in. Every top-tier league is one `אליפות` row, every second-tier league
    one `עליית ליגה` row; any other competition is a `trophy` row by its current name. Order: the
    championship, then cup, international, other, each by the shelf's rank, the promotion last."""
    seasons: dict[titles.GroupKey, list[str]] = defaultdict(list)
    sort: dict[titles.GroupKey, titles.GroupSort] = {}
    for label, competition in won:
        key = titles.group_key(competition, titles.PLAYER_CHAMPIONSHIP_NAME)
        seasons[key].append(label)
        place = titles.group_sort(competition, key)
        sort[key] = min(sort.get(key, place), place)
    return [
        TitleRow(
            title=key[0],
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
