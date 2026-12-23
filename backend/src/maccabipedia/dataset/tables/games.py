"""The ``<sport>/games/<season>.json`` tables."""

from collections import defaultdict
from collections.abc import Collection, Sequence
from dataclasses import dataclass, field

from maccabipedia.dataset.ids import (
    IdRegistry,
    competition_key,
    game_key,
    season_key,
    team_key,
    venue_key,
)
from maccabipedia.dataset.tables.common import SPORT_ORDER, RawFile
from maccabipedia.dataset.tables.game_rows import DecodedGame, decode_games
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Game
from maccabipedia.domain.rules import derive_result
from maccabipedia.domain.season_slug import date_allowed, date_in_label
from maccabipedia.text.names import match_key

# The seasonal games table per sport.
GAMES_TABLES: dict[Sport, str] = {
    Sport.FOOTBALL: "Football_Games",
    Sport.BASKETBALL: "Basketball_Games",
    Sport.VOLLEYBALL: "Volleyball_Games",
}


# Games where the wiki's ``ResultOpt`` differs from the result the played score gives, known and
# kept (T12, Q3): volleyball 37467 lost the sets 1:3 and won the golden set; the golden set is
# a tie-breaker outside the game (D96), so the game is a loss here and a win on the wiki.
RESULT_OPT_DIFFERS: frozenset[tuple[Sport, int]] = frozenset({(Sport.VOLLEYBALL, 37467)})


def season_filename(label: str) -> str:
    return label.replace("/", "-")


@dataclass
class GamesResult:
    """The games that passed every row check, and what was left out."""

    decoded: dict[Sport, list[DecodedGame]]
    result_checks_skipped: int = 0
    refused_rows: dict[Sport, int] = field(default_factory=lambda: dict.fromkeys(Sport, 0))
    refused_pages: set[int] = field(default_factory=set)
    warnings: list[str] = field(default_factory=list)  # read with a guess (hour typos)


def by_sport(raw_files: Sequence[RawFile], problems: list[str]) -> GamesResult:
    """Decode every game and check its ResultOpt.

    A game with any problem is left out and its problems are appended, so one bad row never
    hides the others, and nothing that hangs on it is checked again (the caller decides
    whether the problems stop the build).
    """
    result = GamesResult({sport: [] for sport in SPORT_ORDER})
    for raw_file in raw_files:
        if raw_file.season is None or raw_file.table != GAMES_TABLES[raw_file.sport]:
            continue
        games, found, refused_ids = decode_games(raw_file.rows, raw_file.sport)
        problems.extend(found)
        result.refused_pages.update(refused_ids)
        refused = len(raw_file.rows) - len(games)
        for game in games:
            wrong, guessed = _check_game(game, raw_file.season, raw_file.sport)
            problems.extend(wrong)
            if wrong:
                refused += 1
                result.refused_pages.add(game.page_id)
                continue
            result.decoded[raw_file.sport].append(game)
            result.warnings.extend(game.warnings)
            result.warnings.extend(guessed)
            if game.result_opt is None or derive_result(game) is None:
                result.result_checks_skipped += 1
        result.refused_rows[raw_file.sport] += refused
    return result


def _check_game(game: DecodedGame, file_season: str, sport: Sport) -> tuple[list[str], list[str]]:
    """What is wrong with a decoded game against its file, its date and its ResultOpt, and what
    is only worth a warning (a date inside the allowed window but outside the label itself)."""
    found: list[str] = []
    warnings: list[str] = []
    if game.season_label != file_season:
        found.append(f"{game.page_id}: Season {game.season_label!r} is in the {file_season!r} file")
    try:
        if not date_allowed(game.season_label, game.played_on):
            found.append(
                f"{game.page_id}: Date {game.played_on} is more than a year outside the season "
                f"{game.season_label!r}"
            )
        elif not date_in_label(game.season_label, game.played_on):
            warnings.append(
                f"{sport.value} {game.page_id}: Date {game.played_on} is outside the season "
                f"{game.season_label!r} (within a year of it), kept"
            )
    except ValueError as error:
        found.append(f"{game.page_id}: {error}")
    expected = game.result_opt
    derived = derive_result(game)
    known = (sport, game.page_id) in RESULT_OPT_DIFFERS
    if expected is not None and derived is not None and int(derived) != expected and not known:
        found.append(
            f"{game.page_id}: derived result {derived.name} disagrees with ResultOpt={expected}"
        )
    return found, warnings


def count_rows(raw_files: Sequence[RawFile], sport: Sport) -> int:
    return sum(
        len(f.rows)
        for f in raw_files
        if f.sport == sport and f.season is not None and f.table == GAMES_TABLES[sport]
    )


def rows_by_season(
    sport: Sport,
    games: Sequence[DecodedGame],
    registry: IdRegistry,
    title_pages: Collection[int],
) -> dict[str, list[Game]]:
    """The sport's games as model rows, per season label (unsorted); ``title_pages`` are the
    pages the wiki marks as title games."""
    per_season: dict[str, list[Game]] = defaultdict(list)
    for game in games:
        per_season[game.season_label].append(
            Game(
                id=registry.id_of(game_key(game.page_id)),
                season_id=registry.id_of(season_key(game.season_label)),
                played_on=game.played_on,
                kickoff=game.kickoff,
                competition_id=registry.id_of(
                    competition_key(sport, match_key(game.competition_name))
                ),
                fixture=game.fixture,
                opponent_id=registry.id_of(team_key(sport, match_key(game.opponent_name))),
                home_away=game.home_away,
                venue_id=(
                    registry.id_of(venue_key(match_key(game.venue_name)))
                    if game.venue_name is not None
                    else None
                ),
                crowd=game.crowd,
                score_maccabi=game.score_maccabi,
                score_opponent=game.score_opponent,
                penalties=game.penalties,
                awarded=game.awarded,
                awarded_maccabi=game.awarded_maccabi,
                awarded_opponent=game.awarded_opponent,
                won_title=game.page_id in title_pages,
                wiki_page_id=game.page_id,
                wiki_page_name=game.page_name,
            )
        )
    return per_season
