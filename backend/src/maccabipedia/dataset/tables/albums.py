"""The album counts of a person (T51): the files in his sticker and photo categories.

The raw file (`lookups/albums.json`, the three sports together) lists every category of the wiki
whose title starts with `מדבקות וקלפים של ` or ends with `/תמונות`, with the number of files in it.
A category can list no page of its own, so its title is the only key.

One rule: **a number is given only to a person we are sure of.**

- The name is the title without the prefix or suffix, then a last bracket that is only a sport word
  (`(כדורגל)`, `(כדורסל)`, `(כדורעף)`) cut off. Any other bracket is part of the name:
  `טל בן חיים (החלוץ)` is a person, `טל בן חיים` with no bracket names two, so it is nobody.
- With a sport the name is that sport's person. Without one, the name must belong to exactly one
  Maccabi person in all three sports (`אורי כהן/תמונות` fits a footballer and a basketball player,
  so it fits neither). Opponents' players are never matched.
- A category with no files gives no number. Two categories of one person and kind (`טל ברודי` with
  1 and `טל ברודי (כדורסל)` with 9: a file may be in both; `ג'ורדי` and `גורדי` are one key) give
  the larger one, with a warning.

The build warns with one line a kind: the categories that look like a person and matched nobody,
named. A title of a game, a season or one of our clubs is only counted.
"""

import re
from collections import Counter
from collections.abc import Collection, Iterable, Sequence
from dataclasses import dataclass, field
from typing import Literal

from maccabipedia.cargo.config import ALBUMS_TABLE, CATEGORY_PREFIX, PHOTOS_SUFFIX, STICKERS_PREFIX
from maccabipedia.dataset.ids import IdRegistry, person_key
from maccabipedia.dataset.tables.common import Row
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import PlayerAlbum
from maccabipedia.tables import ALBUMS, file_name
from maccabipedia.text.names import canonical_text, match_key

__all__ = ["ALBUMS_TABLE", "AlbumDraft", "AlbumParts", "collect", "rows"]

Kind = Literal["stickers", "photos"]
KINDS: tuple[Kind, ...] = ("stickers", "photos")
SPORT_WORDS = {
    "כדורגל": Sport.FOOTBALL,
    "כדורסל": Sport.BASKETBALL,
    "כדורעף": Sport.VOLLEYBALL,
}
_LAST_BRACKETS = re.compile(r"\s*\(([^()]*)\)\s*$")
# Titles that are no person: a game (`משחק:...`, a date, `X נגד Y`) or a season (`עונת ...`).
_NOT_A_PERSON = re.compile(r"^(משחק|עונת|עונה)\b|\d{1,2}[-./]\d{1,2}[-./]\d{2,4}| נגד ")
SHOWN = 400  # the most names one warning line lists


@dataclass(frozen=True)
class AlbumDraft:
    person_key: str
    stickers: int
    photos: int


@dataclass
class AlbumParts:
    drafts: dict[Sport, list[AlbumDraft]] = field(
        default_factory=lambda: {sport: [] for sport in Sport}
    )
    warnings: list[str] = field(default_factory=list)


def split_title(page_name: str) -> tuple[Kind, str, Sport | None] | None:
    """``(kind, name, sport)`` of a category title, ``None`` when it is neither kind. The name is
    canonical text (empty for a title with only the prefix or the suffix, which the wiki has); the
    sport is the one named in a last bracket that holds only a sport word."""
    title = canonical_text(page_name).removeprefix(CATEGORY_PREFIX)
    if title.startswith(STICKERS_PREFIX):
        kind: Kind = "stickers"
        name = title.removeprefix(STICKERS_PREFIX)
    elif title.endswith(PHOTOS_SUFFIX):
        kind = "photos"
        name = title.removesuffix(PHOTOS_SUFFIX)
    else:
        return None
    sport = None
    if found := _LAST_BRACKETS.search(name):
        sport = SPORT_WORDS.get(canonical_text(found[1]))
        if sport is not None:
            name = name[: found.start()]
    return kind, canonical_text(name), sport


def _owners(key: str, sport: Sport | None, known: Collection[str]) -> list[Sport]:
    """The sports in which the name is a Maccabi person: the named sport's, or every sport's."""
    sports = [sport] if sport is not None else list(Sport)
    return [s for s in sports if person_key(s, key) in known]


def collect(
    raw: Sequence[Row],
    people: Collection[str],
    other_names: Iterable[str],
    problems: list[str],
) -> AlbumParts:
    """The counts of every person who has a category. ``people``: the registry keys of every
    Maccabi person met (never an opponent's stub). ``other_names``: names that are no person but
    a club of ours (counted, not listed). A row that is no category of either kind is a problem."""
    parts = AlbumParts()
    known = set(people)
    clubs = {match_key(name) for name in other_names}
    counts: dict[tuple[Sport, str], dict[Kind, int]] = {}
    unmatched: dict[Kind, list[str]] = {kind: [] for kind in KINDS}
    skipped: Counter[Kind] = Counter()  # titles of games, seasons and our clubs
    for row in raw:
        title, files = row.get("_pageName"), row.get("files")
        split = split_title(title) if isinstance(title, str) else None
        if split is None or not isinstance(files, int) or isinstance(files, bool) or files < 0:
            problems.append(f"albums: not a category of either kind with a file count: {row}")
            continue
        kind, name, sport = split
        key = match_key(name)
        if not key:  # `קטגוריה:/תמונות`: no name, no person
            skipped[kind] += 1
            continue
        owners = _owners(key, sport, known)
        if len(owners) != 1:
            if _NOT_A_PERSON.search(name) or key in clubs:
                skipped[kind] += 1
            else:
                word = next((w for w, s in SPORT_WORDS.items() if s is sport), None)
                unmatched[kind].append(name if word is None else f"{name} ({word})")
            continue
        if files == 0:  # no number is no number: never shown as 0
            continue
        mine = counts.setdefault((owners[0], key), {})
        if kind in mine:  # a file may be in both categories: the larger, never the sum
            parts.warnings.append(
                f"albums: {kind} of {name}: two categories ({mine[kind]} and {files} files), "
                f"the larger counts"
            )
        mine[kind] = max(files, mine.get(kind, 0))
    for (sport, key), by_kind in sorted(
        counts.items(), key=lambda item: (item[0][0].value, item[0][1])
    ):
        parts.drafts[sport].append(
            AlbumDraft(person_key(sport, key), by_kind.get("stickers", 0), by_kind.get("photos", 0))
        )
    for kind in KINDS:
        names = sorted(set(unmatched[kind]))
        if not names and not skipped[kind]:
            continue
        listed = ", ".join(names[:SHOWN]) + (" ..." if len(names) > SHOWN else "")
        parts.warnings.append(
            f"albums: {kind}: {len(names)} categories look like a person and match nobody "
            f"({skipped[kind]} more are games, seasons or our clubs)"
            + (f": {listed}" if names else "")
        )
    parts.warnings.append(
        "albums: people with stickers "
        f"{sum(1 for d in _all(parts) if d.stickers)}, with photos "
        f"{sum(1 for d in _all(parts) if d.photos)}"
    )
    return parts


def _all(parts: AlbumParts) -> list[AlbumDraft]:
    return [draft for drafts in parts.drafts.values() for draft in drafts]


def rows(parts: AlbumParts, registry: IdRegistry) -> dict[str, Sequence[PlayerAlbum]]:
    """``<sport>/albums.json`` of every sport, by person ID; an empty list when it has none."""
    return {
        file_name(ALBUMS, sport): sorted(
            (
                PlayerAlbum(
                    person_id=registry.id_of(draft.person_key),
                    stickers=draft.stickers,
                    photos=draft.photos,
                )
                for draft in parts.drafts[sport]
            ),
            key=lambda album: album.person_id,
        )
        for sport in Sport
    }
