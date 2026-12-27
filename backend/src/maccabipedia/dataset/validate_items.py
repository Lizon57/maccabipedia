"""The rules every items file obeys (T57), for any data: references resolve, a file is in one item,
and the seasons of an item hold the seasons of its games."""

from collections import Counter
from collections.abc import Collection, Mapping, Sequence

from maccabipedia.domain.models import ITEM_KINDS, Item


def check(
    name: str,
    items: Sequence[Item],
    season_ids: Collection[int],
    game_seasons: Mapping[int, int],
    problems: list[str],
) -> None:
    """``name`` is the file's; ``game_seasons`` maps each game of the sport to its season."""
    pages = Counter(file.wiki_page_id for item in items for file in item.files)
    problems += [f"{name}: file page {page} is in {n} items" for page, n in pages.items() if n > 1]
    order = [
        (ITEM_KINDS.index(item.kind), item.files[0].wiki_page_id) for item in items if item.files
    ]
    if order != sorted(order):
        problems.append(f"{name}: items are not sorted by kind and first file")
    for item in items:
        where = f"{name} {item.kind} {item.files[0].wiki_page_id if item.files else '?'}"
        if not item.files:
            problems.append(f"{where}: no file")
        if not item.season_ids:
            problems.append(f"{where}: no season")
        if item.season_ids != sorted(set(item.season_ids)) or item.game_ids != sorted(
            set(item.game_ids)
        ):
            problems.append(f"{where}: season or game IDs are not sorted and distinct")
        problems += [
            f"{where}: season {season} does not exist"
            for season in item.season_ids
            if season not in season_ids
        ]
        for game in item.game_ids:
            if game not in game_seasons:
                problems.append(f"{where}: game {game} does not exist in this sport")
            elif game_seasons[game] not in item.season_ids:
                problems.append(f"{where}: the season of game {game} is not among its seasons")
