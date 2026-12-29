"""The titles pages' answer (T75): what each sport won, shelf by shelf, and the newest titles.

Pure (D65). Only official competitions count; a second-tier league won is a promotion, listed
apart and in no count (D174). A title's game is the one the wiki marks as the title game of
the same season and competition; with two such games the later, and none when two editions of the
competition were won in one season, since nothing says which game is whose.
"""

from collections import defaultdict
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date

from maccabipedia.api.parts import assemble
from maccabipedia.api.parts.facts import SportFacts
from maccabipedia.api.schemas.titles import (
    CupName,
    LatestTitle,
    SportTitles,
    TitleShelf,
    TitlesPage,
    TitleWin,
)
from maccabipedia.domain import rules, shelf, titles
from maccabipedia.domain.models import Competition, Game
from maccabipedia.domain.season_slug import season_slug, season_years

LATEST = 5  # the titles listed under "התואר האחרון"


@dataclass(frozen=True)
class _Win:
    sport_order: int
    facts: SportFacts
    competition: Competition
    label: str
    slug: str
    game: Game | None

    def placed(self) -> date:
        """Where the title stands in time (never shown): its game's date, else its season's end."""
        return self.game.played_on if self.game is not None else titles.season_end(self.label)


def wins_of(order: int, facts: SportFacts) -> list[_Win]:
    """Every official title of the sport, each with its game."""
    refs = facts.refs
    won = [
        entry
        for entry in rules.official_only(facts.achievements, refs.competitions)
        if shelf.is_won(entry.result)
    ]
    editions: dict[tuple[int, int], int] = defaultdict(int)
    for entry in won:
        editions[(entry.season_id, refs.competitions[entry.competition_id].group_id)] += 1
    marked: dict[tuple[int, int], Game] = {}
    for game in facts.games:  # by (played_on, id): the later marked game replaces the earlier
        if game.won_title:
            competition = refs.competitions[game.competition_id]
            marked[(game.season_id, competition.group_id)] = game
    wins = []
    for entry in won:
        competition = refs.competitions[entry.competition_id]
        season = refs.seasons[entry.season_id]
        key = (entry.season_id, competition.group_id)
        wins.append(
            _Win(
                sport_order=order,
                facts=facts,
                competition=competition,
                label=entry.edition or season.label,
                slug=season_slug(season.label),
                game=None if editions[key] > 1 else marked.get(key),
            )
        )
    return wins


def _newest_first(label: str) -> tuple[tuple[int, int], str]:
    return season_years(label), label


def _sport(order: int, facts: SportFacts) -> tuple[SportTitles, list[_Win]]:
    wins = wins_of(order, facts)
    counted: list[_Win] = []
    promoted: list[_Win] = []
    for win in wins:
        promotion = shelf.won_kind(win.competition) is shelf.TitleKind.PROMOTION
        (promoted if promotion else counted).append(win)
    by_group: dict[titles.GroupKey, list[_Win]] = defaultdict(list)
    place: dict[titles.GroupKey, titles.GroupSort] = {}
    for win in counted:
        key = titles.group_key(win.competition, titles.CHAMPIONSHIP_NAME)
        by_group[key].append(win)
        here = titles.group_sort(win.competition, key)
        place[key] = min(place.get(key, here), here)
    groups = []
    for key in sorted(by_group, key=lambda key: (-len(by_group[key]), place[key])):
        members = sorted(by_group[key], key=lambda win: _newest_first(win.label), reverse=True)
        cup: CupName = titles.cup_of(members[0].competition).value
        groups.append(
            TitleShelf(
                title=key[0].value,
                name=key[1],
                cup=cup,
                wins=[TitleWin(label=win.label, slug=win.slug) for win in members],
            )
        )
    promotions = sorted(promoted, key=lambda win: _newest_first(win.label), reverse=True)
    return (
        SportTitles(
            sport=facts.sport,
            count=len(counted),
            groups=groups,
            promotions=[TitleWin(label=win.label, slug=win.slug) for win in promotions],
        ),
        counted,
    )


def _latest(win: _Win) -> LatestTitle:
    competition = win.competition
    is_championship = shelf.won_kind(competition) is shelf.TitleKind.CHAMPIONSHIP
    cup: CupName = titles.cup_of(competition).value
    return LatestTitle(
        sport=win.facts.sport,
        name=titles.CHAMPIONSHIP_NAME
        if is_championship
        else competition.current_name or competition.name,
        cup=cup,
        label=win.label,
        slug=win.slug,
        game=None
        if win.game is None
        else assemble.game_summary(win.game, win.facts.sport, win.facts.refs),
    )


def build_titles(sports_facts: Sequence[SportFacts]) -> TitlesPage:
    sports: list[SportTitles] = []
    every: list[_Win] = []
    for order, sport_facts in enumerate(sports_facts):
        built, counted = _sport(order, sport_facts)
        sports.append(built)
        every.extend(counted)
    newest = sorted(
        every,
        key=lambda win: (win.placed(), _newest_first(win.label), -win.sport_order),
        reverse=True,
    )
    return TitlesPage(sports=sports, latest=[_latest(win) for win in newest[:LATEST]])
