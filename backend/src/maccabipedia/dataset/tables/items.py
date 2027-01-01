"""The collectibles (T57): tickets, posters, programmes, scarves and season cards, from the wiki's
file pages.

The raw files (`items/<kind>.json`, one per kind, the three sports together) hold every file page
whose name starts with `כרטיס משחק`, `כרזת משחק`, `תוכניית משחק` / `תכניית משחק`, `צעיף משחק` or
`מנוי`: its text and the file's SHA-1. Cargo is not read: its ticket table keeps 6 old file
names and misses a file.

One rule for every kind and sport: **an item counts wherever we know it belongs.**

- The sport is in the file's name (`כדורסל`, `כדורעף`; none is football; `כדוריד` is left out).
- Its game: the `משחק=` of the tag on the file page, matched to a game's page name. A football
  ticket has no tag, so its game is the only game on the date in its name. A file with no known game
  is not matched by date to a game: a poster of 2-2-1929 shows another team than our game that day.
- Its season: the games' season; with no game, the season of the date in the name
  (`domain/item_season.py`); with neither, the item is not counted, with a warning.
- A programme is a booklet: its pages are grouped by the date in their name and the tags are
  joined. The same picture (the same SHA-1) in one sport and kind is one item.
- A season card (T180) is for a season, never for a game: the season is in its name (`1988-89`), and
  a season may have several. With no season there, or one the sport did not play, it is not counted,
  with a warning.

The build warns with one line a sport and kind for the files with no game, and one line per file it
cannot place.
"""

import re
from collections import Counter
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from datetime import date

from maccabipedia.cargo.config import ITEM_KINDS as RAW_KINDS
from maccabipedia.cargo.config import ITEMS_TABLE
from maccabipedia.dataset.ids import IdRegistry, game_key, season_key
from maccabipedia.dataset.tables.common import Row, page_id_of
from maccabipedia.dataset.tables.game_rows import DecodedGame
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.item_season import SeasonCalendar
from maccabipedia.domain.models import ITEM_KINDS, Item, ItemFile, ItemKind
from maccabipedia.tables import ITEMS, file_name
from maccabipedia.text.names import match_key
from maccabipedia.text.wikitext import Warn, strip_comments, templates

__all__ = ["ITEMS_TABLE", "ItemDraft", "ItemParts", "collect", "item_date", "rows"]

FILE_PREFIX = "קובץ:"
HANDBALL = "כדוריד"
SPORT_WORDS = {"כדורסל": Sport.BASKETBALL, "כדורעף": Sport.VOLLEYBALL}
MONTHS = {
    name: number
    for number, name in enumerate(
        [
            "ינואר",
            "פברואר",
            "מרץ",
            "אפריל",
            "מאי",
            "יוני",
            "יולי",
            "אוגוסט",
            "ספטמבר",
            "אוקטובר",
            "נובמבר",
            "דצמבר",
        ],
        1,
    )
}
_NUMERIC_DATE = re.compile(r"(\d{2})[-.](\d{2})[-.](\d{4})")
_WORD_DATE = re.compile(r"(\d{1,2}) ב(\S+) (\d{4})")
_SHORT_DATE = re.compile(r"(\d{2})\.(\d{2})\.(\d{2})\b")  # `01.03.98`: always the 1900s on the wiki
_SEASON = re.compile(r"(?<!\d)(\d{4})[-/](\d{2})(?![-\d])")  # `1988-89`, never `1988-09-01`
MEDIA_TAG = "תיוג מדיה ממשחק"
SEASON_CARD = "season_card"


@dataclass(frozen=True)
class ItemDraft:
    """An item as the build found it: season labels, the games' wiki page IDs and the files."""

    kind: ItemKind
    seasons: tuple[str, ...]
    game_pages: tuple[int, ...]
    day: date | None  # in the first file's name
    files: tuple[tuple[int, str], ...]  # (wiki page ID, wiki page name), by page ID


@dataclass
class ItemParts:
    items: dict[Sport, list[ItemDraft]] = field(default_factory=lambda: {s: [] for s in Sport})
    warnings: list[str] = field(default_factory=list)


@dataclass
class _File:
    page_id: int
    name: str
    sha1: str | None
    day: date | None
    tags: list[str]


@dataclass
class _Unit:
    """What becomes one item: one file, or the pages of one programme."""

    files: list[_File]
    games: dict[int, DecodedGame] = field(default_factory=dict)
    seasons: dict[str, None] = field(default_factory=dict)  # an ordered set of labels


def item_date(name: str) -> date | None:
    """The date in a file's name: `09-11-1936`, `01.03.2012`, `17 באפריל 2005`, `01.03.98`."""
    try:
        if found := _NUMERIC_DATE.search(name):
            return date(int(found[3]), int(found[2]), int(found[1]))
        if (found := _WORD_DATE.search(name)) and found[2] in MONTHS:
            return date(int(found[3]), MONTHS[found[2]], int(found[1]))
        if found := _SHORT_DATE.search(name):
            return date(1900 + int(found[3]), int(found[2]), int(found[1]))
    except ValueError:  # 31-02-2001
        return None
    return None


def season_in_name(name: str) -> str | None:
    """The season label in a season card's name: `מנוי 1988-89` is `1988/89`."""
    found = _SEASON.search(name)
    return None if found is None else f"{found[1]}/{found[2]}"


def _sport_of(name: str) -> Sport | None:
    """The sport named in a file's name; ``None`` for handball (no pages for it)."""
    if HANDBALL in name:
        return None
    return next((sport for word, sport in SPORT_WORDS.items() if word in name), Sport.FOOTBALL)


def tag_games(text: str, warn: Warn | None = None) -> list[str]:
    """The `משחק=` values of a file page's tags, in order, each once. The kind's own tag (any
    template but the media one) wins: a page that also carries the media tag of another game
    (a programme with a clip of a game years earlier) counts only its own; the media tag is the
    fallback for a page with no tag of its own."""
    own: dict[str, None] = {}
    media: dict[str, None] = {}
    for tag in templates(strip_comments(text), warn):
        if game := tag.named.get("משחק"):
            (media if tag.name == MEDIA_TAG else own).setdefault(game)
    return list(own or media)


def _read_files(
    kind: str, raw: Sequence[Row], problems: list[str], warnings: list[str]
) -> dict[Sport | None, list[_File]]:
    """Every row as a `_File` under its sport (``None``: handball); a row that is no file page of
    the wiki is a problem and left out."""
    by_sport: dict[Sport | None, list[_File]] = {}
    seen: set[int] = set()
    for row in raw:
        page_id, name, text, sha1 = (
            page_id_of(row),
            row.get("_pageName"),
            row.get("wikitext"),
            row.get("sha1"),
        )
        if (
            page_id is None
            or not isinstance(name, str)
            or not name.startswith(FILE_PREFIX)
            or not isinstance(text, str)
            or not (sha1 is None or isinstance(sha1, str))
        ):
            problems.append(f"{row.get('_pageID')}: {kind}: not a file page with text: {row}")
            continue
        if page_id in seen:
            problems.append(f"{page_id}: {kind}: _pageID appears twice")
            continue
        seen.add(page_id)
        short = name.removeprefix(FILE_PREFIX)
        unclosed: list[str] = []
        tags = tag_games(text, unclosed.append)
        warnings.extend(f"{page_id}: {name}: {why}" for why in unclosed)
        by_sport.setdefault(_sport_of(short), []).append(
            _File(page_id, name, sha1, item_date(short), tags)
        )
    return by_sport


@dataclass(frozen=True)
class _Games:
    """One sport's games, found by page name and by day."""

    by_key: dict[str, DecodedGame]
    by_day: dict[date, list[DecodedGame]]
    calendar: SeasonCalendar

    @classmethod
    def of(cls, games: Sequence[DecodedGame]) -> _Games:
        by_day: dict[date, list[DecodedGame]] = {}
        for game in games:
            by_day.setdefault(game.played_on, []).append(game)
        return cls(
            {match_key(game.page_name): game for game in games},
            by_day,
            SeasonCalendar((game.played_on, game.season_label) for game in games),
        )


def _units(kind: str, files: list[_File]) -> list[_Unit]:
    """A programme's pages are one booklet per date; any other file is its own item."""
    if kind != "program":
        return [_Unit([file]) for file in files]
    booklets: dict[date, _Unit] = {}
    units: list[_Unit] = []
    for file in files:
        if file.day is None:  # no date to group by: a page of its own
            units.append(_Unit([file]))
        elif file.day in booklets:
            booklets[file.day].files.append(file)
        else:
            booklets[file.day] = _Unit([file])
            units.append(booklets[file.day])
    return units


def _place(
    kind: str,
    sport: Sport,
    unit: _Unit,
    mine: _Games,
    elsewhere: Mapping[Sport, _Games],
    warnings: list[str],
) -> bool:
    """Find the games and the seasons of a unit; False when it has no season (not counted)."""
    told: set[str] = set()  # a programme's pages repeat their tag: one line for it
    for file in unit.files:
        for tag in file.tags:
            key = match_key(tag)
            if key in told:
                continue
            told.add(key)
            if key in mine.by_key:
                game = mine.by_key[key]
                unit.games[game.page_id] = game
                unit.seasons.setdefault(game.season_label)
                continue
            other = next((s for s, g in elsewhere.items() if key in g.by_key), None)
            why = (
                f"the tag names a {other.value} game" if other else "the tag names no game of ours"
            )
            warnings.append(f"{file.page_id}: {file.name}: {why}")
    day = unit.files[0].day
    if not unit.games and kind == "ticket" and sport is Sport.FOOTBALL and day is not None:
        on_day = mine.by_day.get(day, [])
        if len(on_day) == 1:  # a football ticket has no tag: the one game of its day
            unit.games[on_day[0].page_id] = on_day[0]
            unit.seasons.setdefault(on_day[0].season_label)
    if unit.seasons:
        return True
    names = ", ".join(f"{file.page_id}: {file.name}" for file in unit.files[:1])
    if day is None:
        warnings.append(f"{names}: no game, and no date in the name: not counted")
        return False
    season = mine.calendar.season_of(day)
    if season is None:
        warnings.append(f"{names}: no game, and no season has the date {day}: not counted")
        return False
    unit.seasons.setdefault(season)
    return True


def _place_card(unit: _Unit, mine: _Games, warnings: list[str]) -> bool:
    """A season card's season, from its name; False when it has none of ours (not counted)."""
    file = unit.files[0]
    season = season_in_name(file.name)
    if season is None:
        warnings.append(f"{file.page_id}: {file.name}: no season in the name: not counted")
        return False
    if not mine.calendar.has(season):
        warnings.append(f"{file.page_id}: {file.name}: no games in {season}: not counted")
        return False
    unit.seasons.setdefault(season)
    return True


def _merged(units: list[_Unit]) -> list[_Unit]:
    """Units that share a picture (the same SHA-1) are one item: the files, games and seasons are
    joined. The units come in page ID order; a merged item stands where its first unit stood."""
    owner: dict[str, int] = {}
    result: list[_Unit | None] = []
    for unit in units:
        target = next(
            (owner[file.sha1] for file in unit.files if file.sha1 and file.sha1 in owner), None
        )
        if target is None:
            target = len(result)
            result.append(unit)
        else:
            base = result[target]
            assert base is not None
            base.files.extend(file for file in unit.files if file not in base.files)
            base.games.update(unit.games)
            base.seasons.update(unit.seasons)
        for file in unit.files:
            if file.sha1:
                owner.setdefault(file.sha1, target)
    return [unit for unit in result if unit is not None]


def collect(
    raw: Mapping[str, Sequence[Row]],
    decoded: Mapping[Sport, Sequence[DecodedGame]],
    problems: list[str],
) -> ItemParts:
    """The items of every sport, from the raw rows of each kind (``kind`` -> its file's rows).
    A kind with no file gives no items. Malformed rows go to ``problems``, every file that cannot
    be placed to the warnings."""
    parts = ItemParts()
    games = {sport: _Games.of(decoded.get(sport, [])) for sport in Sport}
    handball: Counter[str] = Counter()
    for kind_info in RAW_KINDS:
        kind = kind_info.kind
        by_sport = _read_files(kind, raw.get(kind, []), problems, parts.warnings)
        handball[kind] += len(by_sport.pop(None, []))
        for sport in Sport:
            files = sorted(by_sport.get(sport, []), key=lambda file: file.page_id)
            elsewhere = {other: g for other, g in games.items() if other is not sport}
            counted: list[_Unit] = []
            no_game = 0
            for unit in _units(kind, files):
                if kind == SEASON_CARD:
                    if _place_card(unit, games[sport], parts.warnings):
                        counted.append(unit)
                elif _place(kind, sport, unit, games[sport], elsewhere, parts.warnings):
                    counted.append(unit)
                    if not unit.games:
                        no_game += len(unit.files)
            for unit in _merged(counted):
                parts.items[sport].append(_draft(kind, unit))
            if no_game:
                parts.warnings.append(
                    f"items: {sport.value} {kind}: {no_game} of {len(files)} files name no game, "
                    "counted for their season only"
                )
    for kind, number in handball.items():
        if number:
            parts.warnings.append(f"items: {number} handball {kind} file(s) left out")
    return parts


def _draft(kind: str, unit: _Unit) -> ItemDraft:
    first = min(unit.files, key=lambda file: file.page_id)
    return ItemDraft(
        kind=_kind(kind),
        seasons=tuple(unit.seasons),
        game_pages=tuple(sorted(unit.games)),
        day=first.day,
        files=tuple(sorted((file.page_id, file.name) for file in unit.files)),
    )


def _kind(kind: str) -> ItemKind:
    for known in ITEM_KINDS:
        if known == kind:
            return known
    raise ValueError(f"unknown item kind {kind!r}")


def rows(parts: ItemParts, registry: IdRegistry) -> dict[str, Sequence[Item]]:
    """``<sport>/items.json`` of every sport: by kind, then the first file's page ID."""
    outputs: dict[str, Sequence[Item]] = {}
    for sport in Sport:
        ordered = sorted(
            parts.items[sport], key=lambda item: (ITEM_KINDS.index(item.kind), item.files[0][0])
        )
        outputs[file_name(ITEMS, sport)] = [
            Item(
                kind=item.kind,
                season_ids=sorted(registry.id_of(season_key(label)) for label in item.seasons),
                game_ids=sorted(registry.id_of(game_key(page)) for page in item.game_pages),
                file_date=item.day,
                files=[ItemFile(wiki_page_id=i, wiki_page_name=name) for i, name in item.files],
            )
            for item in ordered
        ]
    return outputs
