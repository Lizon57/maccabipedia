"""The boxscore tables of every sport (T15), put together: who played, what happened, how it swung.

``collect`` decodes the raw player tables and the periods and coaches of the raw games into
drafts (every problem collected, with the game's ``_pageID``); ``rows`` turns them into the
model rows of each output file, keyed by season. Nothing here reads or writes files.
"""

from collections import defaultdict
from collections.abc import Callable, Collection, Mapping, Sequence
from dataclasses import dataclass, field

from pydantic import BaseModel

from maccabipedia.dataset.ids import IdRegistry, game_key
from maccabipedia.dataset.tables import events, lineups, officials, periods, player_lines
from maccabipedia.dataset.tables.common import WIKI_TABLES, RawFile, Row, page_id_of
from maccabipedia.dataset.tables.game_rows import DecodedGame
from maccabipedia.dataset.tables.people import People, key_of
from maccabipedia.dataset.tables.player_rows import (
    Decoded,
    decode_basketball,
    decode_football,
    decode_volleyball,
)
from maccabipedia.domain import rules
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import SideName
from maccabipedia.domain.season_slug import season_slug
from maccabipedia.tables import (
    BASKETBALL_LINES,
    EVENTS,
    LINEUPS,
    OFFICIALS,
    PEOPLE,
    PERIODS,
    VOLLEYBALL_LINES,
    Table,
    file_name,
)

DECODERS = {
    Sport.FOOTBALL: decode_football,
    Sport.BASKETBALL: decode_basketball,
    Sport.VOLLEYBALL: decode_volleyball,
}


@dataclass
class SportParts:
    decoded: Decoded = field(default_factory=Decoded)
    periods: list[periods.PeriodDraft] = field(default_factory=list)
    coaches: list[officials.CoachDraft] = field(default_factory=list)


@dataclass
class Parts:
    sports: dict[Sport, SportParts]
    people: People
    warnings: list[str]


def _decode_pages(
    sport: Sport,
    player_rows: Sequence[Row],
    game_pages: set[int],
    refused_pages: Collection[int],
    problems: list[str],
) -> Decoded:
    """Decode the player rows one game at a time; a game with any problem adds nothing.

    The rows of a refused game go with it, silently: that game was already reported, and a
    second wave of problems about its players would only bury the cause.
    """
    by_page: dict[int | None, list[Row]] = defaultdict(list)
    for row in player_rows:
        by_page[page_id_of(row)].append(row)
    decoded = Decoded()
    for page_id in sorted(by_page, key=lambda p: (p is None, p or 0)):
        if page_id in refused_pages:
            continue
        found: list[str] = []
        page = DECODERS[sport](by_page[page_id], found)
        problems.extend(found)
        if found or page_id is None:
            continue
        if page_id not in game_pages:
            problems.append(f"{page_id}: player rows of a page that is not a {sport.value} game")
            continue
        decoded.players += page.players
        decoded.events += page.events
        decoded.stats += page.stats
        decoded.warnings += page.warnings
    return decoded


def collect(
    raw_files: Sequence[RawFile],
    games: dict[Sport, list[DecodedGame]],
    problems: list[str],
    refused_pages: Collection[int] = (),
) -> Parts:
    parts = Parts({sport: SportParts() for sport in Sport}, People(), [])
    for sport in Sport:
        mine = parts.sports[sport]
        page_ids = {game.page_id for game in games[sport]}
        player_rows = [
            row
            for raw_file in raw_files
            if raw_file.sport == sport
            and raw_file.season is not None
            and raw_file.table == WIKI_TABLES[sport].players_table
            for row in raw_file.rows
        ]
        mine.decoded = _decode_pages(sport, player_rows, page_ids, refused_pages, problems)
        parts.warnings += mine.decoded.warnings
        raw_games = {
            page_id: row
            for raw_file in raw_files
            if raw_file.sport == sport
            and raw_file.season is not None
            and raw_file.table == WIKI_TABLES[sport].games_table
            for row in raw_file.rows
            if (page_id := page_id_of(row)) in page_ids
        }
        for game in sorted(games[sport], key=lambda g: g.page_id):
            row = raw_games[game.page_id]
            mine.coaches += officials.coaches(game.page_id, row)
            if sport is Sport.FOOTBALL or game.awarded is not None:
                continue
            found, warning = (
                periods.basketball if sport is Sport.BASKETBALL else periods.volleyball
            )(game.page_id, row)
            if warning:
                parts.warnings.append(f"{sport.value} {warning}")
            if sport is Sport.VOLLEYBALL:
                problem = periods.points_problem(game.page_id, row, found)
                if problem:  # the sets and the stored points disagree: trust neither
                    parts.warnings.append(f"volleyball {problem}, periods not written")
                    found = []
            mine.periods += found
        for draft in mine.decoded.players:
            parts.people.note(sport, draft.side, draft.name)
        for coach in mine.coaches:
            parts.people.note(sport, coach.side, coach.name)
    parts.warnings += _goal_warnings(parts, games[Sport.FOOTBALL])
    return parts


def _goal_warnings(parts: Parts, games: Sequence[DecodedGame]) -> list[str]:
    """Football goals that do not add up to the played score: reported, never a failure."""
    side_of = {(p.page_id, p.line): p.side for p in parts.sports[Sport.FOOTBALL].decoded.players}
    goals: dict[int, list[str]] = defaultdict(list)
    for event in parts.sports[Sport.FOOTBALL].decoded.events:
        if event.event == "goal":
            goals[event.page_id].append(
                rules.goal_counts_for(side_of[(event.page_id, event.line)], event.how)
            )
    warnings = []
    for game in games:
        if game.score_maccabi is None or game.score_opponent is None:
            continue
        found = (goals[game.page_id].count("maccabi"), goals[game.page_id].count("opponent"))
        if found != (game.score_maccabi, game.score_opponent):
            warnings.append(
                f"football {game.page_id}: goals {found[0]}:{found[1]} do not add up to the "
                f"score {game.score_maccabi}:{game.score_opponent}"
            )
    return warnings


def keys(parts: Parts) -> list[str]:
    """The registry keys of every person met."""
    return parts.people.keys()


def _by_season[T](
    items: Sequence[T], page_id: Callable[[T], int], season_of: dict[int, str]
) -> dict[str, list[T]]:
    grouped: dict[str, list[T]] = defaultdict(list)
    for item in items:
        grouped[season_of[page_id(item)]].append(item)
    return grouped


def rows(
    parts: Parts, games: dict[Sport, list[DecodedGame]], registry: IdRegistry
) -> dict[str, Sequence[BaseModel]]:
    """Every output file of the boxscore tables: ``people.json`` and the per-season ones."""
    outputs: dict[str, Sequence[BaseModel]] = {file_name(PEOPLE): parts.people.rows(registry)}

    def game_id(page_id: int) -> int:
        return registry.id_of(game_key(page_id))

    for sport in Sport:
        mine = parts.sports[sport]
        season_of = {game.page_id: game.season_label for game in games[sport]}

        def person_id(side: SideName, name: str, sport: Sport = sport) -> int:
            return registry.id_of(key_of(sport, side, name))

        def put(
            table: Table[BaseModel],
            files: Mapping[str, Sequence[BaseModel]],
            sport: Sport = sport,
        ) -> None:
            for label, found in files.items():
                outputs[file_name(table, sport, season_slug(label))] = found

        players = _by_season(mine.decoded.players, lambda d: d.page_id, season_of)
        put(LINEUPS, {k: lineups.rows(v, game_id, person_id) for k, v in players.items()})
        coaches = _by_season(mine.coaches, lambda d: d.page_id, season_of)
        put(OFFICIALS, {k: officials.rows(v, game_id, person_id) for k, v in coaches.items()})
        if sport is Sport.FOOTBALL:
            found_events = _by_season(mine.decoded.events, lambda d: d.page_id, season_of)
            put(EVENTS, {k: events.rows(v, game_id) for k, v in found_events.items()})
            continue
        stats = _by_season(mine.decoded.stats, lambda d: d.page_id, season_of)
        make = (
            player_lines.basketball_rows
            if sport is Sport.BASKETBALL
            else player_lines.volleyball_rows
        )
        lines = BASKETBALL_LINES if sport is Sport.BASKETBALL else VOLLEYBALL_LINES
        put(lines, {k: make(v, game_id) for k, v in stats.items()})
        found_periods = _by_season(mine.periods, lambda d: d.page_id, season_of)
        put(PERIODS, {k: periods.rows(v, game_id) for k, v in found_periods.items()})
    return outputs
