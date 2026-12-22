"""The ``<sport>/games/<season>.json`` tables."""

from collections import defaultdict
from collections.abc import Sequence

from maccabipedia.dataset.decode import DecodedGame, DecodeError, decode_games
from maccabipedia.dataset.ids import (
    IdRegistry,
    competition_key,
    game_key,
    season_key,
    team_key,
    venue_key,
)
from maccabipedia.dataset.tables.common import SPORT_ORDER, RawFile
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Game
from maccabipedia.domain.rules import derive_result
from maccabipedia.text.names import match_key

# The seasonal games table per sport.
GAMES_TABLES: dict[Sport, str] = {
    Sport.FOOTBALL: "Football_Games",
    Sport.BASKETBALL: "Basketball_Games",
    Sport.VOLLEYBALL: "Volleyball_Games",
}


def season_filename(label: str) -> str:
    return label.replace("/", "-")


def by_sport(
    raw_files: Sequence[RawFile], problems: list[str]
) -> tuple[dict[Sport, list[DecodedGame]], int]:
    """Decode every game and check its ResultOpt; returns the games and the checks skipped."""
    decoded: dict[Sport, list[DecodedGame]] = {sport: [] for sport in SPORT_ORDER}
    skipped = 0
    for raw_file in raw_files:
        if raw_file.season is None or raw_file.table != GAMES_TABLES[raw_file.sport]:
            continue
        try:
            games = decode_games(raw_file.rows, raw_file.sport)
        except DecodeError as error:
            problems.extend(error.problems)
            continue
        for game in games:
            if game.season_label != raw_file.season:
                problems.append(
                    f"{game.page_id}: Season {game.season_label!r} is in the "
                    f"{raw_file.season!r} file"
                )
            expected = game.result_opt
            derived = derive_result(game)
            if expected is None or derived is None:
                skipped += 1
            elif int(derived) != expected:
                problems.append(
                    f"{game.page_id}: derived result {derived.name} disagrees with "
                    f"ResultOpt={expected}"
                )
        decoded[raw_file.sport].extend(games)
    return decoded, skipped


def count_rows(raw_files: Sequence[RawFile], sport: Sport) -> int:
    return sum(
        len(f.rows)
        for f in raw_files
        if f.sport == sport and f.season is not None and f.table == GAMES_TABLES[sport]
    )


def rows_by_season(
    sport: Sport, games: Sequence[DecodedGame], registry: IdRegistry
) -> dict[str, list[Game]]:
    """The sport's games as model rows, per season label (unsorted)."""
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
                wiki_page_id=game.page_id,
                wiki_page_name=game.page_name,
            )
        )
    return per_season
