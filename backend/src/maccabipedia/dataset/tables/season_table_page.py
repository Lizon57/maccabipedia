"""One season table page read as text (T78): its wikitext in, a `ParsedPage` out, with no IDs
and nothing known about our games.

Each page calls one of three renderers (`RENDERERS`, one per sport) with the table as text: rows
split by `,`, fields by `^`, and the title, the competition and the season as parameters. Measured
on the whole wiki (the survey of T78): rows are not uniform (a field too many, a field too few, a
last field that is the difference, `0\\` for 0, a team that withdrew has its name only or `-`
everywhere), so a row's shape is checked by the sport and anything else is refused.
"""

import re
from collections.abc import Callable, Mapping
from dataclasses import dataclass

from maccabipedia.domain.enums import Sport
from maccabipedia.text.names import canonical_text
from maccabipedia.text.wikitext import plain_text, strip_comments, templates

# The renderer a table page calls, and the sport it means.
RENDERERS: dict[str, Sport] = {
    "טבלת ליגת כדורגל": Sport.FOOTBALL,
    "טבלת כדורסל": Sport.BASKETBALL,
    "טבלת ליגת כדורעף": Sport.VOLLEYBALL,
}
# The values of a row after the name, in the renderer's order (`SeasonTableRow` fields).
FIELDS: dict[Sport, tuple[str, ...]] = {
    Sport.FOOTBALL: ("played", "won", "drawn", "lost", "scored", "conceded", "points"),
    Sport.BASKETBALL: ("played", "won", "lost", "scored", "conceded", "points"),
    Sport.VOLLEYBALL: (
        "played",
        "won",
        "lost",
        "scored",
        "conceded",
        "sets_won",
        "sets_lost",
        "points",
    ),
}
# The parameter that says how many teams go down / play the test games, per sport.
RELEGATED = {
    Sport.FOOTBALL: "מספר יורדות",
    Sport.BASKETBALL: "מספר יורדות",
    Sport.VOLLEYBALL: "קבוצות שיורדות",
}
TEST_TEAMS = {
    Sport.FOOTBALL: "מספר קבוצות למבחנים",
    Sport.BASKETBALL: "מספר קבוצות למבחנים",
    Sport.VOLLEYBALL: "קבוצות למבחנים",
}


GROUP_STAGE = "שלב הבתים"
LEAGUE_WORDS = ("הליגה", "ליגה")  # what is left of `טבלת הליגה`: the plain league table

# A table points field that is a point difference (`+77`, `-9`, `21-`): not table points.
_SIGNED = re.compile(r"[+\-−]\d+|\d+[+\-−]")
_NUMBER = re.compile(r"[+\-−]?\d+")
_DASHES = ("-", "–", "−")
_LEADING_BULLETS = re.compile(r"^[\s*]+")
_TITLE_SEPARATOR = re.compile(r"\s*[-–]\s+|\s+[-–]\s*")

Warn = Callable[[str], None]


@dataclass(frozen=True)
class RowDraft:
    name: str
    values: Mapping[str, int | None]


@dataclass(frozen=True)
class ParsedPage:
    """What one table page says, as the page wrote it (no ID yet)."""

    page_id: int
    page_name: str
    sport: Sport
    season: str | None
    competition: str | None
    title: str | None
    stage_number: int | None
    rows: tuple[RowDraft, ...]
    playoffs: tuple[tuple[str, int], ...]
    relegated: int
    test_teams: int
    first_place: int
    notes: tuple[str, ...]


def number(text: str, warn: Warn) -> int | None:
    """A cell as a number: blank and `-` are unknown; `0\\` (a typo seen on the wiki) is 0 with a
    warning; anything else that is not a number is unknown with a warning."""
    cell = text.strip()
    if cell in ("", *_DASHES):
        return None
    if cell == "0\\":
        warn("a cell is `0\\`, read as 0")
        return 0
    if _NUMBER.fullmatch(cell):
        return int(cell.replace("−", "-"))
    warn(f"a cell is not a number: {cell!r}, left unknown")
    return None


def _is_signed(text: str) -> bool:
    return _SIGNED.fullmatch(text.strip()) is not None


def _count(text: str | None, label: str, warn: Warn) -> int:
    """A count parameter (relegated, test teams): blank is 0."""
    value = (text or "").strip()
    if not value:
        return 0
    if value.isdecimal():
        return int(value)
    warn(f"{label} is not a number: {value!r}, read as 0")
    return 0


def parse_rows(sport: Sport, text: str, warn: Warn) -> list[RowDraft] | None:
    """The rows of the `טבלה` parameter; ``None`` when a row has a shape the sport does not know.

    A row is its name and the sport's values (`FIELDS`), one more value is dropped (an extra
    column that appears on a few pages), a name alone is a team that withdrew. Basketball has two
    more shapes: a last value that is a signed number (`+77`, `21-`) is the point difference, not
    the table points, so the points of the whole table are unknown; and a row with one value less
    has no table points (`played, won, lost, for, against`), or, when that last value is signed,
    is the 1993/94 layout (`won, lost, for, against, difference`, no games played).
    """
    names = FIELDS[sport]
    split = [[cell.strip() for cell in row.split("^")] for row in text.split(",") if row.strip()]
    if not split:
        return []
    for cells in split:
        total = len(cells) - 1
        allowed = {0, len(names), len(names) + 1}
        if sport is Sport.BASKETBALL:
            allowed.add(len(names) - 1)
        if total not in allowed:
            warn(f"a row has {total} values: {cells[0]!r}")
            return None
    short_layout = sport is Sport.BASKETBALL and any(
        len(cells) - 1 == len(names) - 1 and _is_signed(cells[-1]) for cells in split
    )
    points_unknown = sport is Sport.BASKETBALL and any(
        len(cells) - 1 >= len(names) and _is_signed(cells[len(names)]) for cells in split
    )
    rows: list[RowDraft] = []
    for cells in split:
        name, raw = canonical_text(cells[0]), cells[1:]
        values: dict[str, int | None] = dict.fromkeys(names)
        if len(raw) == len(names) - 1 and short_layout:
            keys = ("won", "lost", "scored", "conceded")
            parsed = {key: number(cell, warn) for key, cell in zip(keys, raw[:4], strict=False)}
            values.update(parsed)
        elif raw:
            for key, cell in zip(names, raw, strict=False):
                if key != "points" or not points_unknown:
                    values[key] = number(cell, warn)
        rows.append(RowDraft(name, values))
    return rows


def parse_playoffs(text: str | None, warn: Warn) -> tuple[tuple[str, int], ...]:
    """`עליון^0, תחתון^8`: the group's name (may be blank) and the row it starts at (from 0)."""
    found: list[tuple[str, int]] = []
    for item in (text or "").split(","):
        if not item.strip():
            continue
        name, _, start = item.partition("^")
        if not start.strip().isdecimal():
            warn(f"a playoff has no starting row: {item.strip()!r}, left out")
            continue
        found.append((canonical_text(name), int(start.strip())))
    return tuple(found)


def parse_notes(text: str | None) -> tuple[str, ...]:
    """The notes under the table, one per line, `*` item or `^` part; links and tags become text."""
    notes: list[str] = []
    for line in (text or "").replace("\r", "").split("\n"):
        for part in _LEADING_BULLETS.sub("", line).split("^"):
            note = canonical_text(plain_text(_LEADING_BULLETS.sub("", part)))
            if note:
                notes.append(note)
    return tuple(notes)


def stage_of(title: str | None, competition: str | None) -> str | None:
    """The title without the competition's name, brackets and `טבלת`: `טופ 16`, `בית ד'`,
    `שלב מוקדמות שני, בית ה'`. `בתים` is `שלב הבתים`; what is only the league (`הליגה`) or nothing
    is ``None``."""
    if not title:
        return None
    text = canonical_text(title)
    text = re.sub(r"^טבלת\s+", "", text)
    if competition:
        text = text.replace(canonical_text(competition), " ", 1)
    text = text.replace("(", " ").replace(")", " ")
    text = _TITLE_SEPARATOR.sub(", ", f" {text} ")
    text = re.sub(r"\s+", " ", text).strip(" ,-–")
    text = text.replace(" ,", ",")
    if text in ("", *LEAGUE_WORDS):
        return None
    return GROUP_STAGE if text == "בתים" else text


def parse_page(page_id: int, page_name: str, wikitext: str, warn: Warn) -> ParsedPage | None:
    """One template page as a table; ``None`` for a page that is no table (a comment that says
    there was no league, or a renderer itself) or whose rows have a shape we do not know."""
    text = strip_comments(wikitext)
    if "#default=" in text:  # the European football pages wrap the call in a `{{#switch}}`
        text = text[text.index("#default=") + len("#default=") :]
    for call in templates(text):
        sport = RENDERERS.get(call.name)
        if sport is None:
            continue
        named = call.named
        table = named.get("טבלה", "").strip()
        if not table:
            return None
        rows = parse_rows(sport, table, warn)
        if rows is None:
            return None
        stage_number = named.get("מספר שלב", "").strip()
        first = named.get("מיקום ראשון", "").strip()
        return ParsedPage(
            page_id=page_id,
            page_name=page_name,
            sport=sport,
            season=canonical_text(named["עונה"]) if named.get("עונה", "").strip() else None,
            competition=canonical_text(named["מפעל"]) if named.get("מפעל", "").strip() else None,
            title=canonical_text(named["כותרת"]) if named.get("כותרת", "").strip() else None,
            stage_number=int(stage_number) if stage_number.isdecimal() else None,
            rows=tuple(rows),
            playoffs=parse_playoffs(named.get("פלייאופים"), warn),
            relegated=_count(named.get(RELEGATED[sport]), "the number going down", warn),
            test_teams=_count(named.get(TEST_TEAMS[sport]), "the number of test teams", warn),
            first_place=int(first) if first.isdecimal() and int(first) > 0 else 1,
            notes=parse_notes(named.get("הערות")),
        )
    return None
