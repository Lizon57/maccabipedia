"""A season's page (T41): the rows of one season -> the `SeasonGames` answer.

Pure (D65): the `ReadModel` passes a `SeasonRows`. The shelf of official titles, the record, the
squad and the neighbours in the list of seasons are decided here and in the files this one calls.
"""

from collections.abc import Collection, Sequence
from dataclasses import dataclass

from maccabipedia.api.parts import assemble, leaders, numbers, squad
from maccabipedia.api.parts.facts import SportFacts
from maccabipedia.api.schemas.common import Collectibles, LibraryRow
from maccabipedia.api.schemas.season import Article, SeasonGames, TableGroup, TableRow, TableWindow
from maccabipedia.api.schemas.season import SeasonTable as SeasonTableAnswer
from maccabipedia.domain import league_table, rules, shelf
from maccabipedia.domain.models import (
    Achievement,
    Game,
    Season,
    SeasonArticle,
    SeasonStaff,
    SeasonTable,
)


@dataclass(frozen=True)
class SeasonRows:
    """What one season's page reads."""

    facts: SportFacts
    season: Season  # a listed one
    games: Sequence[Game]  # the season's, in date order
    achievements: Sequence[Achievement]  # the season's rows of the wiki's `הישגים`, all of them
    captains: Collection[int]  # the season page's captains (person ids)
    staff: Sequence[SeasonStaff]  # the season page's staff
    articles: Sequence[SeasonArticle]  # the season page's outside articles, in its order
    collectibles: Collectibles  # the season's tickets, posters, programmes and scarves
    song_count: int  # the songs of this sport and season label
    library: Sequence[LibraryRow]  # the library's reviews of the season
    tables: Sequence[SeasonTable]  # the season's league tables, in the table `order`


def _table(rows: SeasonRows, table: SeasonTable) -> SeasonTableAnswer:
    """One whole table: its rows, their headings, the columns and the window shown closed."""
    refs = rows.facts.refs
    competition = refs.competitions[table.competition_id]
    kind = assemble.competition_ref(competition).kind
    finished = league_table.is_finished(
        rows.season.id, rows.facts.seasons[-1].id, competition, rows.achievements, refs.competitions
    )
    maccabi = league_table.maccabi_index(table)
    start, stop = league_table.window(len(table.rows), maccabi)
    columns = league_table.columns(table, rows.facts.sport)
    answers: list[TableRow] = []
    for index, row in enumerate(table.rows):
        club = None if row.team_id is None else refs.teams[row.team_id].group_id
        answers.append(
            TableRow(
                place=table.first_place + index,
                name=row.name,
                opponent_id=club if club in rows.facts.pages.clubs else None,
                maccabi=index == maccabi,
                played=row.played,
                won=row.won,
                drawn=row.drawn,
                lost=row.lost,
                scored=row.scored,
                conceded=row.conceded,
                sets_won=row.sets_won,
                sets_lost=row.sets_lost,
                difference=(
                    row.scored - row.conceded
                    if row.scored is not None
                    and row.conceded is not None
                    and "difference" in columns
                    else None
                ),
                points=row.points,
            )
        )
    return SeasonTableAnswer(
        competition=assemble.competition_ref(competition),
        stage=table.stage,
        place=table.first_place + maccabi,
        total=len(table.rows) if table.first_place == 1 else None,
        finished=finished,
        columns=columns,
        rows=answers,
        groups=[
            TableGroup(row=h.row, kind=h.kind, name=h.name)
            for h in league_table.headings(table, kind == "league", finished)
        ],
        window=TableWindow(start=start, stop=stop),
        notes=list(table.notes),
    )


def build_season(rows: SeasonRows) -> SeasonGames:
    """The page of one season."""
    facts = rows.facts
    refs, sport, listed = facts.refs, facts.sport, facts.seasons
    index = [season.id for season in listed].index(rows.season.id)
    official = rules.official_games(rows.games, refs.competitions)
    competition_pages = {
        game.competition_id: page
        for game in rows.games
        if (page := assemble.competition_page_id(refs.competitions[game.competition_id], facts))
        is not None
    }
    return SeasonGames(
        sport=sport,
        season=assemble.season_ref(rows.season),
        record=assemble.official_record(rows.games, sport, refs),
        achievements=[
            assemble.achievement(row, refs)
            for row in shelf.season_shelf(rows.achievements, refs.competitions)
        ],
        games=[assemble.game_summary(game, sport, refs) for game in rows.games],
        competition_pages=competition_pages,
        squad=squad.build_squad(facts, official, rows.captains, rows.staff),
        tables=[_table(rows, table) for table in rows.tables],
        leaders=leaders.build_leaders(facts, official, named_only=True),
        numbers=numbers.build_numbers(facts, official),
        collectibles=rows.collectibles,
        song_count=rows.song_count,
        library=list(rows.library),
        articles=[Article(title=a.title, source=a.source, url=a.url) for a in rows.articles],
        previous=assemble.season_ref(listed[index - 1]) if index > 0 else None,
        next=assemble.season_ref(listed[index + 1]) if index + 1 < len(listed) else None,
    )
