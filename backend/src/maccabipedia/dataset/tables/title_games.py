"""The games that won a title (T35): the wiki's ``משחקי זכייה בתואר`` categories, by page ID.

A game is marked or not as the wiki says, never worked out from a final, a table or a result
(D106). The raw file of a sport lists the category's pages; a game is a title game when its
page is in it. Besides the marks, ``collect`` gives the owner a gaps list as warnings: a title
the season pages record with no marked game, and a marked game with no such title.
"""

from collections import defaultdict
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field

from maccabipedia.cargo import config
from maccabipedia.dataset.tables.achievements import AchievementDraft
from maccabipedia.dataset.tables.common import SPORT_ORDER, RawFile, page_id_of
from maccabipedia.dataset.tables.game_rows import DecodedGame
from maccabipedia.domain import shelf
from maccabipedia.domain.enums import Sport
from maccabipedia.text.names import match_key

TITLE_GAMES_TABLE = config.TITLE_GAMES_TABLE


@dataclass
class TitleGames:
    page_ids: dict[Sport, frozenset[int]] = field(
        default_factory=lambda: {sport: frozenset() for sport in SPORT_ORDER}
    )
    warnings: list[str] = field(default_factory=list)


def collect(
    raw_files: Sequence[RawFile],
    decoded: Mapping[Sport, Sequence[DecodedGame]],
    entries: Mapping[Sport, Sequence[AchievementDraft]],
    problems: list[str],
) -> TitleGames:
    """The marked page IDs per sport, and the warnings (members outside our games, the gaps).

    A sport with no title-games file, or an empty one, is a problem: the badge would vanish
    quietly. A member that is not one of our games is one warning per sport, with the count.
    """
    parts = TitleGames()
    for sport in SPORT_ORDER:
        files = [f for f in raw_files if f.sport == sport and f.table == TITLE_GAMES_TABLE]
        marked = {page_id for f in files for row in f.rows if (page_id := page_id_of(row))}
        if not marked:
            problems.append(f"{sport.value}: title games are missing or empty in the raw manifest")
            continue
        games = decoded[sport]
        ours = {game.page_id for game in games}
        parts.page_ids[sport] = frozenset(marked & ours)
        if outside := len(marked - ours):
            parts.warnings.append(
                f"{sport.value}: {outside} of {len(marked)} title games are not among our games"
            )
        parts.warnings.extend(_gaps(sport, games, entries[sport], marked))
    return parts


def _gaps(
    sport: Sport,
    games: Sequence[DecodedGame],
    entries: Sequence[AchievementDraft],
    marked: set[int],
) -> list[str]:
    """Won titles with no marked game, and marked games with no won title, per season and
    competition (``match_key``), both ways; a won entry counts whether official or not."""
    won = {
        (e.season_label, match_key(e.competition_name)): e
        for e in entries
        if shelf.is_won(e.result)
    }
    played: dict[tuple[str, str], list[DecodedGame]] = defaultdict(list)
    for game in games:
        if game.page_id in marked:
            played[game.season_label, match_key(game.competition_name)].append(game)
    found = [
        f"{sport.value} {entry.season_label} {entry.competition_name!r}: title won, "
        "no game is marked as the title game"
        for key, entry in sorted(won.items())
        if key not in played
    ]
    found += [
        f"{sport.value} {game.page_id}: marked as a title game, but no title of "
        f"{game.competition_name!r} is won in {game.season_label}"
        for key, group in sorted(played.items())
        if key not in won
        for game in group
    ]
    return found
