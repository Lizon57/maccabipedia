"""The site-wide answers (T41): the sports, a sport's seasons, the menu and the list of pages.

Pure (D65): it takes one `SportFacts` per sport. How many seasons the menu shows is decided here,
what counts in a record in `assemble.py`.
"""

from collections import defaultdict
from collections.abc import Iterable, Sequence

from maccabipedia.api.parts import assemble
from maccabipedia.api.parts.facts import SportFacts
from maccabipedia.api.schemas.season import SeasonSummary
from maccabipedia.api.schemas.site import Menu, MenuSport, PageList, SportPages, SportSummary
from maccabipedia.domain.models import Game
from maccabipedia.domain.season_slug import season_slug

MENU_SEASONS = 4  # the newest seasons the menu lists per sport


def build_sports(sports: Sequence[SportFacts]) -> list[SportSummary]:
    return [
        SportSummary(
            sport=sport.sport,
            season_count=len(sport.seasons),
            game_count=len(sport.games),
        )
        for sport in sports
    ]


def build_menu(sports: Sequence[SportFacts]) -> Menu:
    return Menu(
        sports=[
            MenuSport(
                sport=sport.sport,
                seasons=[assemble.season_ref(s) for s in reversed(sport.seasons[-MENU_SEASONS:])],
            )
            for sport in sports
        ]
    )


def build_pages(sports: Sequence[SportFacts], songs: Iterable[int]) -> PageList:
    return PageList(
        sports=[
            SportPages(
                sport=sport.sport,
                seasons=[season_slug(season.label) for season in sport.seasons],
                games=[game.id for game in sport.games],
                opponents=sorted(sport.clubs),
            )
            for sport in sports
        ],
        players=sorted({person for sport in sports for person in sport.pages}),
        songs=list(songs),
    )


def build_seasons(facts: SportFacts) -> list[SeasonSummary]:
    """Every listed season with its record, one pass over the sport's games."""
    games: dict[int, list[Game]] = defaultdict(list)
    for game in facts.games:
        games[game.season_id].append(game)
    return [
        SeasonSummary(
            season=assemble.season_ref(season),
            record=assemble.official_record(games.get(season.id, []), facts.sport, facts.refs),
        )
        for season in facts.seasons
    ]
