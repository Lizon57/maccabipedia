"""The site-wide answers (T41): the sports, a sport's seasons, the menu and the list of pages.

Pure (D65): a store passes one `SportRows` per sport. Which seasons are listed, how many the menu
shows and what counts in a record are decided here and in `assemble.py`, once, for every store.
"""

from collections import defaultdict
from collections.abc import Collection, Iterable, Mapping, Sequence
from dataclasses import dataclass

from maccabipedia.api import assemble
from maccabipedia.api.assemble import Refs
from maccabipedia.api.schemas.season import SeasonSummary
from maccabipedia.api.schemas.site import Menu, MenuSport, PageList, SportPages, SportSummary
from maccabipedia.domain import shelf
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Achievement, Competition, Game, Season
from maccabipedia.domain.season_slug import season_slug, season_years

MENU_SEASONS = 4  # the newest seasons the menu lists per sport


@dataclass(frozen=True)
class SportRows:
    """What the site-wide answers read from one sport."""

    sport: Sport
    refs: Refs
    seasons: Sequence[Season]  # the listed seasons (`listed_seasons`), oldest first
    games: Sequence[Game]  # the whole sport, by (played_on, id)
    pages: Collection[int]  # the people who have a player page
    opponents: Collection[int]  # the clubs that have a page (`opponent.club_index`), group IDs
    achievements: Sequence[Achievement]  # every title entry of the sport (T75)


def listed_seasons(
    seasons: Iterable[Season],
    games: Iterable[Game],
    achievements: Iterable[Achievement],
    competitions: Mapping[int, Competition],
) -> list[Season]:
    """The seasons that have a page: one with a game or a shown title (a season with no games
    but a shown title is kept, D100: zero record, no games), by their years."""
    shown = {row.season_id for row in shelf.season_shelf(achievements, competitions)}
    played = {game.season_id for game in games}
    return sorted(
        (season for season in seasons if season.id in played or season.id in shown),
        key=lambda season: season_years(season.label),
    )


def build_sports(rows: Sequence[SportRows]) -> list[SportSummary]:
    return [
        SportSummary(
            sport=sport.sport, season_count=len(sport.seasons), game_count=len(sport.games)
        )
        for sport in rows
    ]


def build_menu(rows: Sequence[SportRows]) -> Menu:
    return Menu(
        sports=[
            MenuSport(
                sport=sport.sport,
                seasons=[assemble.season_ref(s) for s in reversed(sport.seasons[-MENU_SEASONS:])],
            )
            for sport in rows
        ]
    )


def build_pages(rows: Sequence[SportRows], songs: Iterable[int]) -> PageList:
    return PageList(
        sports=[
            SportPages(
                sport=sport.sport,
                seasons=[season_slug(season.label) for season in sport.seasons],
                games=[game.id for game in sport.games],
                opponents=sorted(sport.opponents),
            )
            for sport in rows
        ],
        players=sorted({person for sport in rows for person in sport.pages}),
        songs=list(songs),
    )


def build_seasons(rows: SportRows) -> list[SeasonSummary]:
    """Every listed season with its record, one pass over the sport's games."""
    games: dict[int, list[Game]] = defaultdict(list)
    for game in rows.games:
        games[game.season_id].append(game)
    return [
        SeasonSummary(
            season=assemble.season_ref(season),
            record=assemble.official_record(games.get(season.id, []), rows.sport, rows.refs),
        )
        for season in rows.seasons
    ]
