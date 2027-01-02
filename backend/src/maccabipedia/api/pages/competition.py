"""The competitions of a sport and a competition's page (T134): the rows of a group of names ->
`CompetitionList` and `CompetitionPage`.

Pure (D65, D134). One row and one page per group (D140), and one row per season, not per name: in
1946/47 the title stands under one league name and the games under another.
"""

from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass

from maccabipedia.api.parts import assemble, games_list
from maccabipedia.api.parts.facts import SportFacts
from maccabipedia.api.parts.record_view import (
    MEMORY_AFTER,
    full_list,
    latest,
    record_view,
)
from maccabipedia.api.schemas.common import GameList
from maccabipedia.api.schemas.competition import (
    CompetitionList,
    CompetitionPage,
    CompetitionRow,
    CompetitionSeason,
)
from maccabipedia.api.schemas.leaders import LeaderFull, LeaderKindName
from maccabipedia.api.schemas.titles import CupName
from maccabipedia.domain import rules, shelf, titles
from maccabipedia.domain.leaders import LeaderStatName
from maccabipedia.domain.models import Achievement, Competition, Game
from maccabipedia.domain.season_slug import season_years


@dataclass(frozen=True)
class CompetitionRows:
    """What one competition's row and page read."""

    facts: SportFacts
    group_id: int
    official_games: Sequence[Game]  # by (played_on, id), at least one
    entries: Sequence[Achievement]  # its official title entries with a result
    title_games: Mapping[tuple[int, int], Game]  # `domain/titles.title_games` of the sport


def _newest(rows: CompetitionRows) -> Competition:
    """The competition of its latest game: whose name and cup the group is shown by."""
    return rows.facts.refs.competitions[latest(rows.official_games).competition_id]


def _cup(competition: Competition) -> CupName:
    return titles.cup_of(competition).value


def _seasons(rows: CompetitionRows) -> list[CompetitionSeason]:
    """Every season with a game or a result, newest first."""
    facts = rows.facts
    refs, sport = facts.refs, facts.sport
    games: dict[int, list[Game]] = {}
    for game in rows.official_games:
        games.setdefault(game.season_id, []).append(game)
    entries: dict[int, list[Achievement]] = {}
    for entry in sorted(rows.entries, key=lambda row: row.edition or ""):
        entries.setdefault(entry.season_id, []).append(entry)
    found = []
    for season_id in sorted(
        games.keys() | entries.keys(),
        key=lambda each: season_years(refs.seasons[each].label),
        reverse=True,
    ):
        played = games.get(season_id, [])
        results = entries.get(season_id, [])
        named = results[-1].competition_id if results else played[-1].competition_id
        record = assemble.official_record(played, sport, refs)
        title_game = rows.title_games.get((season_id, rows.group_id))
        found.append(
            CompetitionSeason(
                season=assemble.season_ref(refs.seasons[season_id]),
                name=refs.competitions[named].name,
                achievements=[assemble.achievement(row, refs) for row in results],
                games=record.games,
                wins=record.wins,
                draws=record.draws,
                losses=record.losses,
                title_game=(
                    None if title_game is None else assemble.game_summary(title_game, sport, refs)
                ),
            )
        )
    return found


def _won(rows: CompetitionRows) -> int:
    return sum(shelf.is_won(entry.result) for entry in rows.entries)


def _runner_up(rows: CompetitionRows) -> int:
    return sum(shelf.is_runner_up(entry.result) for entry in rows.entries)


def _other_names(rows: CompetitionRows, shown: str) -> list[str]:
    refs = rows.facts.refs
    used: dict[str, tuple[int, int]] = {}
    played = ((game.competition_id, game.season_id) for game in rows.official_games)
    ended = ((entry.competition_id, entry.season_id) for entry in rows.entries)
    for competition_id, season_id in (*played, *ended):
        name = refs.competitions[competition_id].name
        years = season_years(refs.seasons[season_id].label)
        used[name] = max(years, used.get(name, years))
    return sorted((name for name in used if name != shown), key=used.__getitem__, reverse=True)


def _row(rows: CompetitionRows) -> CompetitionRow:
    newest = _newest(rows)
    seasons = _seasons(rows)
    titled = {entry.season_id for entry in rows.entries if shelf.is_won(entry.result)}
    return CompetitionRow(
        id=rows.group_id,
        name=newest.name,
        cup=_cup(newest),
        international=newest.is_international,
        kind=rules.competition_kind(newest).value,
        record=assemble.official_record(rows.official_games, rows.facts.sport, rows.facts.refs),
        seasons_count=len(seasons),
        won=_won(rows),
        runner_up=_runner_up(rows),
        first_season=seasons[-1].season,
        last_season=seasons[0].season,
        last_won=next((each.season for each in seasons if each.season.id in titled), None),
    )


def build_list(facts: SportFacts, competitions: Iterable[CompetitionRows]) -> CompetitionList:
    found = [_row(rows) for rows in competitions]
    return CompetitionList(
        sport=facts.sport,
        competitions=sorted(found, key=lambda row: (-row.record.games, row.name, row.id)),
    )


def build_competition(rows: CompetitionRows) -> CompetitionPage:
    """The page of one competition."""
    newest = _newest(rows)
    seasons = _seasons(rows)
    return CompetitionPage(
        sport=rows.facts.sport,
        id=rows.group_id,
        name=newest.name,
        names=_other_names(rows, newest.name),
        cup=_cup(newest),
        seasons_count=len(seasons),
        won=_won(rows),
        runner_up=_runner_up(rows),
        seasons=seasons,
        view=record_view(
            rows.facts, rows.official_games, leaders_after=MEMORY_AFTER, one_competition=True
        ),
        games=games_list.first_games(rows.facts, [rows.official_games]),
    )


def build_games(rows: CompetitionRows) -> GameList:
    """Every game of it, of which the page sends only the newest."""
    return GameList(games=games_list.listed(rows.facts, rows.official_games))


def build_leader_list(
    rows: CompetitionRows, kind: LeaderKindName, stat: LeaderStatName
) -> LeaderFull | None:
    """``None`` for a list the page does not have: a kind other than `all`, and every list of a
    competition of few games."""
    if kind != "all" or len(rows.official_games) <= MEMORY_AFTER:
        return None
    return full_list(rows.facts, rows.official_games, kind, stat)
