"""A season's page (T41): the rows of one season -> the `SeasonGames` answer.

Pure (D65): a store passes a `SeasonRows`. The shelf of official titles, the record, the squad
and the neighbours in the list of seasons are decided here and in the files this one calls.
"""

from collections.abc import Collection, Container, Mapping, Sequence
from dataclasses import dataclass

from maccabipedia.api import assemble, leaders, numbers, squad
from maccabipedia.api.assemble import Refs
from maccabipedia.api.schemas.common import Collectibles
from maccabipedia.api.schemas.season import SeasonGames, TableGroup, TableRow, TableWindow
from maccabipedia.api.schemas.season import SeasonTable as SeasonTableAnswer
from maccabipedia.domain import appearances, league_table, shelf
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.known import BoxscoreRows
from maccabipedia.domain.models import (
    Achievement,
    Game,
    Official,
    Period,
    Person,
    Profile,
    Season,
    SeasonStaff,
    SeasonTable,
)


@dataclass(frozen=True)
class SeasonRows:
    """What one season's page reads."""

    sport: Sport
    refs: Refs
    season: Season
    listed: Sequence[Season]  # the sport's listed seasons, oldest first (`site.listed_seasons`)
    games: Sequence[Game]  # the season's, in date order
    achievements: Sequence[Achievement]  # the season's rows of the wiki's `הישגים`, all of them
    boxes: Mapping[int, BoxscoreRows]  # game id -> player rows (at least this season's games)
    officials: Mapping[int, Sequence[Official]]  # game id -> head coaches
    periods: Mapping[int, Sequence[Period]]  # game id -> stored quarters or sets (no lineup needed)
    profiles: Mapping[int, Profile]  # person id -> profile
    captains: Collection[int]  # the season page's captains (person ids)
    staff: Sequence[SeasonStaff]  # the season page's staff
    people: Mapping[int, Person]
    pages: Container[int]  # the people who have a player page
    collectibles: Collectibles  # the season's tickets, posters, programmes and scarves (T57)
    song_count: int  # the songs of this sport and season label (`SongIndex.season_count`)
    tables: Sequence[SeasonTable]  # the season's league tables, in the table `order`
    clubs: Container[int]  # the clubs that have an opponent page (group IDs)


def _table(rows: SeasonRows, table: SeasonTable) -> SeasonTableAnswer:
    """One whole table: its rows, their headings, the columns and the window shown closed."""
    refs = rows.refs
    competition = refs.competitions[table.competition_id]
    kind = assemble.competition_ref(competition).kind
    finished = league_table.is_finished(
        rows.season.id, rows.listed[-1].id, competition, rows.achievements, refs.competitions
    )
    maccabi = league_table.maccabi_index(table)
    start, stop = league_table.window(len(table.rows), maccabi)
    columns = league_table.columns(table, rows.sport)
    answers: list[TableRow] = []
    for index, row in enumerate(table.rows):
        club = None if row.team_id is None else refs.teams[row.team_id].group_id
        answers.append(
            TableRow(
                place=table.first_place + index,
                name=row.name,
                opponent_id=club if club in rows.clubs else None,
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


def build_season(rows: SeasonRows) -> SeasonGames | None:
    """The page of one season; ``None`` when the season is not listed (it has no page)."""
    ids = [season.id for season in rows.listed]
    if rows.season.id not in ids:
        return None
    index = ids.index(rows.season.id)
    refs = rows.refs
    official = [game for game in rows.games if refs.competitions[game.competition_id].is_official]
    # The squad and the leaders both read the appearances of the official games: worked out once.
    found = {
        game.id: appearances.appearances(rows.sport, game, rows.boxes[game.id])
        for game in official
        if game.id in rows.boxes
    }
    return SeasonGames(
        sport=rows.sport,
        season=assemble.season_ref(rows.season),
        record=assemble.official_record(rows.games, rows.sport, refs),
        achievements=[
            assemble.achievement(row, refs)
            for row in shelf.season_shelf(rows.achievements, refs.competitions)
        ],
        games=[assemble.game_summary(game, rows.sport, refs) for game in rows.games],
        squad=squad.build_squad(
            rows.sport,
            official,
            rows.boxes,
            rows.officials,
            rows.profiles,
            rows.captains,
            rows.staff,
            rows.people,
            rows.pages,
            found,
        ),
        tables=[_table(rows, table) for table in rows.tables],
        leaders=leaders.build_leaders(
            rows.sport,
            official,
            refs.competitions,
            rows.boxes,
            rows.people,
            rows.pages,
            named_only=True,
            found_in=found,
        ),
        numbers=numbers.build_numbers(rows.sport, rows.games, refs, rows.boxes, rows.periods),
        collectibles=rows.collectibles,
        song_count=rows.song_count,
        previous=assemble.season_ref(rows.listed[index - 1]) if index > 0 else None,
        next=(
            assemble.season_ref(rows.listed[index + 1]) if index + 1 < len(rows.listed) else None
        ),
    )
