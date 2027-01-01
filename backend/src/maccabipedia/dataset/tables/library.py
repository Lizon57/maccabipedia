"""The library's pages (T194): each page's `פריט ספריה` template -> ``<sport>/library.json``.

Cargo's table only lists the pages (the export asks it): the description is in the text alone, so
the text is the one source. An item stands on exactly one shelf; anything else is refused.
"""

import re
from collections.abc import Sequence
from dataclasses import dataclass, field

from maccabipedia.cargo.config import LIBRARY_TABLE
from maccabipedia.corrections.library import LIBRARY_TYPOS
from maccabipedia.dataset.ids import IdRegistry, library_key
from maccabipedia.dataset.tables.common import Row, page_id_of
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import (
    LibraryBlock,
    LibraryItem,
    LibraryKind,
    LibraryShelf,
    SongRun,
)
from maccabipedia.domain.season_slug import is_season_label
from maccabipedia.tables import LIBRARY, file_name
from maccabipedia.text import wikitext
from maccabipedia.text.names import canonical_text

TABLE = LIBRARY_TABLE
TEMPLATE = "פריט ספריה"
CHAPTER, QUOTE = "פרק", "ציטוט"

KINDS: dict[str, LibraryKind] = {"ספר": "book", "סרט": "film"}
SPORTS = {"כדורגל": Sport.FOOTBALL, "כדורסל": Sport.BASKETBALL, "כדורעף": Sport.VOLLEYBALL}
# The parameter that puts an item on each shelf.
SHELVES: dict[LibraryShelf, str] = {
    "biography": "אוטוביוגרפיה",
    "club": "סקירת מועדון",
    "season": "סקירת עונה",
}
PARAMETERS = frozenset(
    {
        "סוג",
        "שם",
        "תמונה",
        "ענף",
        "כותבים",
        "במאים",
        "שנת הפצה",
        "אורך",
        "מפיצים",
        "מידע",
        "תוכן",
        *SHELVES.values(),
    }
)


@dataclass
class ParsedItem:
    """A page's content: the fields of `LibraryItem` without our ID."""

    sport: Sport
    wiki_page_id: int
    wiki_page_name: str
    kind: LibraryKind
    shelf: LibraryShelf
    name: str
    writers: str | None
    directors: str | None
    publisher: str | None
    year: int | None
    length: int | None
    image: str | None
    about: str | None
    season: str | None
    description: list[LibraryBlock]


@dataclass
class LibraryParts:
    items: list[ParsedItem] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)


def _runs(text: str, warn: wikitext.Warn) -> list[SongRun]:
    return [
        SongRun(text=run.text, bold=run.bold, url=run.url, link=run.link, source=None, chord=None)
        for run in wikitext.parse_inline(text, warn)
    ]


def _paragraphs(text: str, warn: wikitext.Warn) -> list[LibraryBlock]:
    return [
        LibraryBlock(kind="paragraph", runs=runs, speaker=None)
        for part in wikitext.split_paragraphs(text)
        if (runs := _runs(part, warn))
    ]


def _blocks(text: str, warn: wikitext.Warn) -> list[LibraryBlock]:
    """The text as paragraphs and quotes, in order. A chapter (`פרק`) gives its own text; its
    title is the page's heading for it, so only another title is told."""
    blocks: list[LibraryBlock] = []
    position = 0
    for template in wikitext.templates(text, warn):
        if template.name not in (CHAPTER, QUOTE):
            continue  # stays in the text, where the reader of runs warns of it
        blocks += _paragraphs(text[position : template.start], warn)
        position = template.end
        if template.name == CHAPTER:
            if wikitext.plain_text(template.named.get("כותרת", "")) != "על הספר":
                warn("a chapter with a title of its own, the title is not shown")
            blocks += _blocks(template.named.get("טקסט", ""), warn)
            continue
        quoted = " ".join(template.named.get(QUOTE, "").split())
        if runs := _runs(quoted, warn):
            speaker = wikitext.plain_text(template.named.get("מצוטט", ""))
            blocks.append(
                LibraryBlock(kind="quote", runs=runs, speaker=canonical_text(speaker) or None)
            )
    return blocks + _paragraphs(text[position:], warn)


def _number(value: str, what: str, warn: wikitext.Warn) -> int | None:
    if not value:
        return None
    if re.fullmatch(r"[1-9][0-9]*", value) is None:
        warn(f"the {what} is not a number, left out")
        return None
    return int(value)


def _values(page_id: int, template: wikitext.Template, warn: wikitext.Warn) -> dict[str, str]:
    values: dict[str, str] = {}
    for key, value in template.named.items():
        if key not in PARAMETERS:
            warn(f"a parameter the build does not know ({key}), ignored")
            continue
        values[key] = value
        if correction := LIBRARY_TYPOS.get((page_id, key)):
            if value == correction[0]:
                values[key] = correction[1]
            else:
                warn(f"{key} is no longer the typo we correct, the wiki's value is kept")
    return values


def parse_item(
    page_id: int, page_name: str, source: str, problems: list[str], warn: wikitext.Warn
) -> ParsedItem | None:
    """One item, or ``None`` after a problem (appended to ``problems``)."""
    text = wikitext.strip_comments(source)
    found = [t for t in wikitext.templates(text, warn) if t.name == TEMPLATE]
    if len(found) != 1:
        problems.append(f"{page_id}: {len(found)} {{{{{TEMPLATE}}}}} templates in the page")
        return None
    values = _values(page_id, found[0], warn)

    def line(key: str) -> str | None:
        return canonical_text(wikitext.plain_text(values.get(key, ""))) or None

    kind = KINDS.get(values.get("סוג", ""))
    sport = SPORTS.get(values.get("ענף", ""))
    name = line("שם")
    shelves = [shelf for shelf, key in SHELVES.items() if line(key)]
    if values.get(SHELVES["club"], "") not in ("", "כן"):
        warn(f"{SHELVES['club']} is not `כן`")
    if kind is None or sport is None or name is None or len(shelves) != 1:
        problems.append(
            f"{page_id}: needs a known kind and branch, a name and exactly one shelf "
            f"(kind {kind}, branch {sport}, shelves {shelves})"
        )
        return None
    season = line(SHELVES["season"])
    if season is not None and not is_season_label(season):
        warn(f"the reviewed season {season!r} is not a season label, left out")
        season = None
    image = " ".join(values.get("תמונה", "").replace("_", " ").split())
    return ParsedItem(
        sport=sport,
        wiki_page_id=page_id,
        wiki_page_name=page_name,
        kind=kind,
        shelf=shelves[0],
        name=name,
        writers=line("כותבים"),
        directors=line("במאים"),
        publisher=line("מפיצים"),
        year=_number(values.get("שנת הפצה", ""), "year", warn),
        length=_number(values.get("אורך", ""), "length", warn),
        image=image or None,
        about=line(SHELVES["biography"]),
        season=season,
        description=_blocks(values.get("מידע", ""), warn) + _blocks(values.get("תוכן", ""), warn),
    )


def collect(rows: Sequence[Row], problems: list[str]) -> LibraryParts:
    parts = LibraryParts()
    seen: set[int] = set()
    for row in rows:
        page_id = page_id_of(row)
        page_name, text = row.get("_pageName"), row.get("wikitext")
        if page_id is None or not isinstance(page_name, str) or not isinstance(text, str):
            problems.append(f"{TABLE} row without an ID, a name or a text")
            continue
        if page_id in seen:
            problems.append(f"{page_id}: _pageID appears twice")
            continue
        seen.add(page_id)

        def warn(message: str, page_id: int = page_id) -> None:
            if f"{page_id}: {message}" not in parts.warnings:
                parts.warnings.append(f"{page_id}: {message}")

        item = parse_item(page_id, page_name, text, problems, warn)
        if item is not None:
            parts.items.append(item)
    return parts


def keys(parts: LibraryParts) -> list[str]:
    return [library_key(item.wiki_page_id) for item in parts.items]


def rows(parts: LibraryParts, registry: IdRegistry) -> dict[str, list[LibraryItem]]:
    """``{sport}/library.json`` for every sport (an empty list when it has none), by ID."""
    built: dict[str, list[LibraryItem]] = {file_name(LIBRARY, sport): [] for sport in Sport}
    for item in parts.items:
        fields = vars(item).copy()
        sport = fields.pop("sport")
        built[file_name(LIBRARY, sport)].append(
            LibraryItem(id=registry.id_of(library_key(item.wiki_page_id)), **fields)
        )
    return {name: sorted(found, key=lambda row: row.id) for name, found in built.items()}
