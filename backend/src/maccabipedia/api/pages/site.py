"""The site-wide answers (T41): the sports, a sport's seasons, the menu and the list of pages.

Pure (D65): it takes one `SportFacts` per sport. How many seasons the menu shows is decided here,
what counts in a record in `assemble.py`.
"""

from collections import defaultdict
from collections.abc import Iterable, Sequence

from maccabipedia.api.parts import assemble
from maccabipedia.api.parts.facts import SportFacts
from maccabipedia.api.schemas.season import SeasonSummary, SeasonTitle
from maccabipedia.api.schemas.site import Menu, MenuSport, PageList, SportPages, SportSummary
from maccabipedia.domain import shelf, titles
from maccabipedia.domain.models import Achievement, Game, Season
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


def build_pages(
    sports: Sequence[SportFacts], songs: Iterable[int], library: Iterable[int]
) -> PageList:
    return PageList(
        sports=[
            SportPages(
                sport=sport.sport,
                seasons=[season_slug(season.label) for season in sport.seasons],
                games=[game.id for game in sport.games],
                opponents=sorted(sport.pages.clubs),
                venues=sorted(sport.pages.venues),
                competitions=sorted(sport.pages.competitions),
            )
            for sport in sports
        ],
        players=sorted({person for sport in sports for person in sport.pages.players}),
        coaches=sorted({person for sport in sports for person in sport.pages.coaches}),
        songs=list(songs),
        library=list(library),
    )


def _season_titles(facts: SportFacts, entries: Sequence[Achievement]) -> list[SeasonTitle]:
    """The season's titles in the order of the titles pages, named and drawn as there."""
    won = []
    for competition in shelf.won_competitions(entries, facts.refs.competitions):
        if shelf.won_kind(competition) is shelf.TitleKind.PROMOTION:
            continue
        key = titles.group_key(competition, titles.CHAMPIONSHIP_NAME)
        title = SeasonTitle(name=key[1], cup=titles.cup_of(competition).value)
        won.append((titles.group_sort(competition, key), title))
    return [title for _, title in sorted(won, key=lambda pair: pair[0])]


def _season(
    facts: SportFacts, season: Season, games: Sequence[Game], entries: Sequence[Achievement]
) -> SeasonSummary:
    competitions = facts.refs.competitions
    league = [
        row
        for row in shelf.season_shelf(entries, competitions)
        if competitions[row.competition_id].is_league
    ]
    return SeasonSummary(
        season=assemble.season_ref(season),
        record=assemble.official_record(games, facts.sport, facts.refs),
        titles=_season_titles(facts, entries),
        league_stage=next((row.result for row in league if not shelf.is_won(row.result)), None),
        promoted=any(
            shelf.title_kind(row.result, competitions[row.competition_id])
            is shelf.TitleKind.PROMOTION
            for row in league
        ),
    )


def season_summary(facts: SportFacts, label: str) -> SeasonSummary:
    """One listed season, as `build_seasons` gives it."""
    season = next(season for season in facts.seasons if season.label == label)
    return _season(
        facts,
        season,
        [game for game in facts.games if game.season_id == season.id],
        [entry for entry in facts.achievements if entry.season_id == season.id],
    )


def build_seasons(facts: SportFacts) -> list[SeasonSummary]:
    """Every listed season with its record and titles, one pass over the sport's rows."""
    games: dict[int, list[Game]] = defaultdict(list)
    for game in facts.games:
        games[game.season_id].append(game)
    entries: dict[int, list[Achievement]] = defaultdict(list)
    for entry in facts.achievements:
        entries[entry.season_id].append(entry)
    return [
        _season(facts, season, games.get(season.id, []), entries.get(season.id, []))
        for season in facts.seasons
    ]
