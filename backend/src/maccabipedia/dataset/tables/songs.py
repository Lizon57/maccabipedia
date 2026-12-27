"""Song pages (T49): the raw pages' wikitext -> ``<sport>/songs.json`` rows.

Cargo's ``Songs`` table gives only the list of pages (the export asks it); everything shown is in
the page's text, so the text is the one source. Each page is `{{שיר |...}}` plus, on a few pages,
a box or a chapter after it. A problem that stops one song (no template, an unknown kind, the
wrong sport) is a refusal; anything else the reader cannot see is a warning, and no message ever
holds the song's words.
"""

import re
import urllib.parse
from collections.abc import Sequence
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path
from typing import Any

from maccabipedia.cargo.config import SONGS_TABLE
from maccabipedia.dataset.ids import IdRegistry, song_key
from maccabipedia.dataset.tables import chords
from maccabipedia.dataset.tables.common import RawFile, page_id_of
from maccabipedia.domain.enums import SongKind, Sport
from maccabipedia.domain.models import (
    Song,
    SongExtra,
    SongGame,
    SongLine,
    SongNote,
    SongRun,
    SongVideo,
)
from maccabipedia.domain.season_slug import is_season_label
from maccabipedia.text import wikitext
from maccabipedia.text.names import MACCABI_NAME, canonical_text, match_key

PAGE_PREFIX = "שיר:"
TEMPLATE = "שיר"

KINDS = {
    "יציע": SongKind.STANDS,
    "שחקן": SongKind.PLAYER,
    "אולפן": SongKind.STUDIO,
    "אליפות": SongKind.CHAMPIONSHIP,
}
SPORT_OF_BRANCH_NAME = {
    "": Sport.FOOTBALL,
    "כדורגל": Sport.FOOTBALL,
    "כדורסל": Sport.BASKETBALL,
    "כדורעף": Sport.VOLLEYBALL,
}
# Parameters the template has; the two typos the wiki's own pages carry are read as meant.
PARAMETERS = frozenset(
    {
        "קטגוריה",
        "ענף",
        "שם השיר",
        "ארגון",
        "עונת בכורה",
        "עונת זכיה",
        "משחק בכורה",
        "מבצע",
        "שם שיר מקור",
        "מבצע שיר מקור",
        "קישור לשיר מקור",
        "מילים",
        "ביצוע לשיר",
        "ביצועים נוספים",
        "על השיר",
        "לינק מקור",
    }
)
SPELLINGS = {"שנת זכיה": "עונת זכיה", "קישור שיר מקור": "קישור לשיר מקור", "שם ארגון": "ארגון"}
IGNORED = frozenset({"שם השחקן"})  # repeats the page's name
_GAME = re.compile(r"משחק:\s*(\d{2})-(\d{2})-(\d{4})\s+(.+?)\s+נגד\s+(.+?)\s+-\s+(.+)", re.DOTALL)
# The quote ends at the first `"` that does not stand between two letters (gershayim in a word).
_NOTE = re.compile(r'#\s*[“"]((?:[^"“”]|(?<=\w)"(?=\w))*)[”"](.*)', re.DOTALL)
_EVU = re.compile(r"\{\{\s*#evu:\s*([^{}|]*?)\s*\}\}")
_FILE = re.compile(r"\[\[\s*(?:קובץ|File)\s*:\s*([^|\]]+?)\s*(?:\|[^\]]*)?\]\]", re.IGNORECASE)
_CATEGORY = re.compile(r"\[\[\s*:?\s*(?:קטגוריה|Category)\s*:[^\]]*\]\]", re.IGNORECASE)
_YOUTUBE_HOSTS = frozenset({"youtube.com", "www.youtube.com", "m.youtube.com"})
_YOUTUBE_ID = re.compile(r"[\w-]{11}")
_EXTRA_TEMPLATES = {"תיבת טקסט": ("כותרת", "תוכן"), "פרק": ("כותרת", "טקסט")}
_DROPPED_TEMPLATES = frozenset({"הצגת הערות שוליים"})


@dataclass
class SongDraft:
    page_id: int
    fields: dict[str, Any]


@dataclass
class SongParts:
    """Every song of every sport, in the order of the raw files; plus what the build noted."""

    drafts: dict[Sport, list[SongDraft]] = field(
        default_factory=lambda: {sport: [] for sport in Sport}
    )
    warnings: list[str] = field(default_factory=list)


def _run(run: wikitext.Run) -> SongRun:
    return SongRun(
        text=run.text, bold=run.bold, url=run.url, link=run.link, source=run.source, chord=None
    )


def _runs(runs: Sequence[wikitext.Run]) -> list[SongRun]:
    return [_run(run) for run in runs]


def parse_video(value: str, warn: wikitext.Warn) -> SongVideo | None:
    """A YouTube link with an exact 11-character ID (a ``?si=`` tail or a stray space is fixed),
    or a Facebook or SoundCloud link; anything else is dropped with a warning."""
    url = "".join(value.split())
    try:
        parsed = urllib.parse.urlparse(url)
        host = (parsed.hostname or "").lower()
    except ValueError:  # `https://[x/y`
        warn("a video link that is not a valid address, dropped")
        return None
    if parsed.scheme not in ("http", "https") or not host:
        warn("a video link that is not an http(s) address, dropped")
        return None
    if host in _YOUTUBE_HOSTS or host == "youtu.be":
        if host == "youtu.be":
            candidate = parsed.path.lstrip("/")
        elif parsed.path.startswith(("/shorts/", "/embed/")):
            candidate = parsed.path.split("/")[2]
        else:
            candidate = (urllib.parse.parse_qs(parsed.query).get("v") or [""])[0]
        found = _YOUTUBE_ID.match(candidate)
        if found is None or (len(candidate) > 11 and candidate[11] not in "?&/"):
            warn("a YouTube link without a clear 11-character video ID, dropped")
            return None
        video_id = found.group(0)
        return SongVideo(
            site="youtube",
            youtube_id=video_id,
            url=f"https://www.youtube.com/watch?v={video_id}",
        )
    if host == "facebook.com" or host.endswith(".facebook.com"):
        return SongVideo(site="facebook", youtube_id=None, url=url)
    if host == "soundcloud.com" or host.endswith(".soundcloud.com"):
        return SongVideo(site="soundcloud", youtube_id=None, url=url)
    warn("a video link of an unknown site, dropped")
    return None


def _videos(main: str, more: str, warn: wikitext.Warn) -> list[SongVideo]:
    found: list[SongVideo] = []
    values = [main, *re.split(r"[,\n]", more)]
    for value in values:
        if not value.strip():
            continue
        video = parse_video(value, warn)
        if video is not None and video.url not in {v.url for v in found}:
            found.append(video)
    return found


def _game(value: str, warn: wikitext.Warn) -> SongGame | None:
    found = _GAME.fullmatch(" ".join(value.split()))
    if found is None:
        warn("a premiere game title of an unknown shape, left out")
        return None
    day, month, year, first, second, competition = found.groups()
    sides = (canonical_text(first), canonical_text(second))
    if match_key(sides[0]) == match_key(MACCABI_NAME):
        opponent = sides[1]
    elif match_key(sides[1]) == match_key(MACCABI_NAME):
        opponent = sides[0]
    else:
        warn("a premiere game that is not Maccabi's, left out")
        return None
    try:
        played_on = date(int(year), int(month), int(day))
    except ValueError:
        warn("a premiere game with a date that does not exist, left out")
        return None
    title = f"משחק:{day}-{month}-{year} {sides[0]} נגד {sides[1]} - {canonical_text(competition)}"
    return SongGame(
        opponent=opponent,
        played_on=played_on,
        competition=canonical_text(competition),
        page_title=title,
    )


def _words(text: str) -> list[str]:
    return re.findall(r"\w+", text)


def _stanzas(value: str, warn: wikitext.Warn) -> list[list[list[wikitext.Run]]]:
    stanzas: list[list[list[wikitext.Run]]] = []
    current: list[list[wikitext.Run]] = []
    for raw in wikitext.strip_comments(value).replace("\r", "").split("\n"):
        if not raw.strip():
            if current:
                stanzas.append(current)
                current = []
            continue
        current.append(wikitext.parse_inline(raw.strip(), warn))
    if current:
        stanzas.append(current)
    return stanzas


def _about(
    value: str,
    stanzas: list[list[list[wikitext.Run]]],
    page: str,
    warn: wikitext.Warn,
) -> tuple[list[list[SongRun]], list[SongNote], list[list[SongRun]], dict[int, list[int]]]:
    """The paragraphs, the line notes (their quotes matched to the lyric lines they start in),
    the footnotes, and ``{line index: [note numbers]}``."""
    cut, sources = wikitext.extract_refs(wikitext.strip_comments(value), warn)
    letters = _Letters(["".join(r.text for r in line) for stanza in stanzas for line in stanza])
    paragraphs: list[list[SongRun]] = []
    notes: list[SongNote] = []
    on_line: dict[int, list[int]] = {}
    cursor = 0
    for part in wikitext.split_paragraphs(cut):
        if not part.startswith("#"):
            paragraphs.append(_runs(wikitext.parse_inline(part, warn)))
            continue
        number = len(notes) + 1
        found = _NOTE.fullmatch(part)
        shown = part.lstrip("#").strip()
        if found is not None:
            at = letters.find(found.group(1), cursor)
            if at is None:
                warn(f"line note {number}: its opening quote is not in the words, quote kept")
            else:
                cursor = at
                on_line.setdefault(letters.line_of[at], []).append(number)
                shown = found.group(2).strip().lstrip("-–—:").strip()
        else:
            warn(f"line note {number}: no opening quote to place it, shown as it is")
        notes.append(SongNote(number=number, runs=_runs(wikitext.parse_inline(shown, warn))))
    return [p for p in paragraphs if p], notes, [_runs(s) for s in sources], on_line


class _Letters:
    """The lyric's letters and digits as one stream (spaces, quotes and line breaks left out), so
    a note's quote is found though the note wrote it with other punctuation or across a line."""

    def __init__(self, lines: list[str]) -> None:
        self.text = ""
        self.line_of: list[int] = []
        self._starts: set[int] = set()
        for index, line in enumerate(lines):
            for word in _words(line):
                self._starts.add(len(self.text))
                self.text += word
                self.line_of += [index] * len(word)

    def find(self, quote: str, start: int) -> int | None:
        """The stream offset where the quote next stands, from `start`, else from the beginning;
        one that starts a word is preferred to one inside a word."""
        wanted = "".join(_words(quote))
        if not wanted:
            return None
        for at_word_start in (True, False):
            for begin in (start, 0):
                at = self.text.find(wanted, begin)
                while at != -1:
                    if not at_word_start or at in self._starts:
                        return at
                    at = self.text.find(wanted, at + 1)
        return None


def _extras(tail: str, warn: wikitext.Warn) -> list[SongExtra]:
    tail = wikitext.strip_comments(tail)
    extras: list[SongExtra] = []
    for template in wikitext.templates(tail):
        if template.name in _DROPPED_TEMPLATES:
            continue
        keys = _EXTRA_TEMPLATES.get(template.name)
        if keys is None:
            warn("a template after the song's own, ignored")
            continue
        title = wikitext.plain_text(template.named.get(keys[0], ""))
        body = template.named.get(keys[1], "")
        videos = _videos("", ",".join(_EVU.findall(body)), warn)
        body = _EVU.sub("", body)
        images = _FILE.findall(body)
        body = _FILE.sub("", body)
        if len(images) > 1:
            warn("more than one picture in a box, the first kept")
        paragraphs = [wikitext.parse_inline(p, warn) for p in wikitext.split_paragraphs(body)]
        extras.append(
            SongExtra(
                title=title,
                paragraphs=[_runs(p) for p in paragraphs if p],
                videos=videos,
                image=" ".join(images[0].replace("_", " ").split()) if images else None,
            )
        )
    left = tail
    for template in reversed(wikitext.templates(tail)):
        left = left[: template.start] + left[template.end :]
    if _CATEGORY.sub("", left).strip():
        warn("text after the song's template that is not a box or a chapter, ignored")
    return extras


def _optional(value: str | None) -> str | None:
    return canonical_text(value) if value and canonical_text(value) else None


def parse_song(
    page_id: int,
    page_name: str,
    source: str,
    sport: Sport,
    problems: list[str],
    warn: wikitext.Warn,
) -> dict[str, Any] | None:
    """The fields of one song, or ``None`` after a problem (appended to ``problems``)."""
    text = wikitext.strip_comments(source)
    found = [t for t in wikitext.templates(text) if t.name == TEMPLATE]
    if not found:
        problems.append(f"{page_id}: no {{{{{TEMPLATE}}}}} template in the page")
        return None
    template = found[0]
    if text[: template.start].strip():
        warn("text before the song's template, ignored")
    if len(found) > 1:
        warn("more than one song template, the first used")
    values: dict[str, str] = {}
    for key, value in template.named.items():
        key = SPELLINGS.get(key, key)
        if key in IGNORED:
            continue
        if key not in PARAMETERS:
            warn(f"a parameter the build does not know ({key}), ignored")
        else:
            values[key] = value
    for piece in template.positional:
        if piece.strip():
            warn("a parameter with no `=`, ignored")

    kind = KINDS.get(values.get("קטגוריה", "").strip())
    if kind is None:
        problems.append(f"{page_id}: unknown song category {values.get('קטגוריה', '')!r}")
        return None
    branch = values.get("ענף", "").strip()
    if SPORT_OF_BRANCH_NAME.get(branch) != sport:
        problems.append(f"{page_id}: its sport parameter {branch!r} does not fit {sport.value}")
        return None

    name = canonical_text(page_name.removeprefix(PAGE_PREFIX))
    shown = wikitext.plain_text(values.get("שם השיר", "")).removeprefix(PAGE_PREFIX)
    season = _season(values.get("עונת בכורה", ""), "premiere season", warn)
    win_season = _season(values.get("עונת זכיה", ""), "winning season", warn)
    premiere = values.get("משחק בכורה", "").strip()
    original_url = values.get("קישור לשיר מקור", "").strip()
    if original_url and not re.fullmatch(r"https?://\S+", original_url):
        warn("the original song's link is not one http(s) address, dropped")
        original_url = ""
    stanza_runs = _stanzas(values.get("מילים", ""), warn)
    paragraphs, notes, sources, on_line = _about(
        values.get("על השיר", ""), stanza_runs, page_name, warn
    )
    index = 0
    stanzas: list[list[SongLine]] = []
    for stanza in stanza_runs:
        lines: list[SongLine] = []
        for line in stanza:
            lines.append(SongLine(runs=_runs(line), notes=on_line.get(index, [])))
            index += 1
        stanzas.append(lines)
    return {
        "wiki_page_id": page_id,
        "wiki_page_name": page_name,
        "name": name,
        "title": canonical_text(shown) or name,
        "kind": kind,
        "season": season,
        "win_season": win_season,
        "premiere_game": _game(premiere, warn) if premiere else None,
        "organisation": _optional(wikitext.plain_text(values.get("ארגון", ""))),
        "performer": _runs(wikitext.parse_inline(" ".join(values.get("מבצע", "").split()), warn)),
        "original_name": _optional(wikitext.plain_text(values.get("שם שיר מקור", ""))),
        "original_performer": _optional(wikitext.plain_text(values.get("מבצע שיר מקור", ""))),
        "original_url": original_url or None,
        "stanzas": stanzas,
        "chords": None,
        "videos": _videos(values.get("ביצוע לשיר", ""), values.get("ביצועים נוספים", ""), warn),
        "about": paragraphs,
        "line_notes": notes,
        "sources": sources,
        "source_link": _runs(
            wikitext.parse_inline(" ".join(values.get("לינק מקור", "").split()), warn)
        ),
        "extras": _extras(text[template.end :], warn),
    }


def _season(value: str, what: str, warn: wikitext.Warn) -> str | None:
    label = value.strip()
    if not label:
        return None
    if not is_season_label(label):
        warn(f"the {what} {label!r} is not a season label, left out")
        return None
    return label


def collect(raw_files: Sequence[RawFile], chords_dir: Path, problems: list[str]) -> SongParts:
    """Every song of the raw song files, with its chords when ``chords_dir`` has a file for it."""
    parts = SongParts()
    seen: set[int] = set()
    for raw in raw_files:
        if raw.table != SONGS_TABLE:
            continue
        for row in raw.rows:
            page_id = page_id_of(row)
            page_name, wikitext_text = row.get("_pageName"), row.get("wikitext")
            if (
                page_id is None
                or not isinstance(page_name, str)
                or not isinstance(wikitext_text, str)
            ):
                problems.append(
                    f"{raw.table} row without an ID, a name or a text: {raw.sport.value}"
                )
                continue
            if page_id in seen:
                problems.append(f"{page_id}: _pageID appears twice")
                continue
            seen.add(page_id)

            def warn(message: str, page_id: int = page_id) -> None:
                if f"{page_id}: {message}" not in parts.warnings:
                    parts.warnings.append(f"{page_id}: {message}")

            fields = parse_song(page_id, page_name, wikitext_text, raw.sport, problems, warn)
            if fields is not None:
                _add_chords(fields, chords_dir / f"{page_id}.cho", warn)
                parts.drafts[raw.sport].append(SongDraft(page_id, fields))
    if chords_dir.is_dir():
        for path in sorted(chords_dir.glob("*.cho")):
            if not path.stem.isdecimal() or int(path.stem) not in seen:
                parts.warnings.append(f"{path.name}: a chord file with no song of that page ID")
    return parts


def _add_chords(fields: dict[str, Any], path: Path, warn: wikitext.Warn) -> None:
    if not path.is_file():
        return
    try:
        sheet = chords.parse_sheet(path.read_text(encoding="utf-8"))
        fields["stanzas"], fields["chords"] = chords.apply(fields["stanzas"], sheet)
    except chords.ChordError as error:
        warn(f"chords left out: {error}")


def keys(parts: SongParts) -> list[str]:
    return [song_key(draft.page_id) for drafts in parts.drafts.values() for draft in drafts]


def rows(parts: SongParts, registry: IdRegistry) -> dict[str, list[Song]]:
    """``{sport}/songs.json`` for every sport (an empty list when it has none), by ID."""
    result: dict[str, list[Song]] = {}
    for sport, drafts in parts.drafts.items():
        songs = [
            Song(id=registry.id_of(song_key(draft.page_id)), **draft.fields) for draft in drafts
        ]
        result[f"{sport.value}/songs.json"] = sorted(songs, key=lambda song: song.id)
    return result
