"""The rules every albums file obeys (T51), for any data: a known Maccabi person once, a number
that is a number (never negative, never both 0), in the order of the person IDs."""

from collections import Counter
from collections.abc import Collection, Sequence

from maccabipedia.domain.models import PlayerAlbum


def check(
    name: str,
    albums: Sequence[PlayerAlbum],
    person_ids: Collection[int],
    problems: list[str],
) -> None:
    """``name`` is the file's; ``person_ids`` are the people that are no opponent's stub."""
    once = Counter(album.person_id for album in albums)
    problems += [
        f"{name}: person {person} is listed {n} times" for person, n in once.items() if n > 1
    ]
    if [album.person_id for album in albums] != sorted(once):
        problems.append(f"{name}: rows are not sorted by person ID")
    for album in albums:
        where = f"{name} person {album.person_id}"
        if album.person_id not in person_ids:
            problems.append(f"{where}: not a Maccabi person we know")
        if album.stickers < 0 or album.photos < 0:
            problems.append(f"{where}: a negative number")
        if album.stickers == 0 and album.photos == 0:
            problems.append(f"{where}: both numbers are 0 (such a person has no row)")
