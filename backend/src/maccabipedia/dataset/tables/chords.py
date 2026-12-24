"""Hand-written chords and tabs of a song (T49): ``data/chords/<wiki page id>.cho``.

The file holds the song's whole words with ``[Am]`` in front of a word, then
``{define: Am x02210}`` lines for the chord shapes and ``{start_of_tab}`` ... ``{end_of_tab}``
blocks for the guitar tabs. With the marks removed the words must equal the wiki's words, line for
line; if the wiki changed them since, ``apply`` raises ``ChordError`` and the build leaves the song
without chords (a warning), so a chord never stands over the wrong word.
"""

import itertools
import re
from dataclasses import dataclass

from maccabipedia.domain.models import SongChords, SongChordShape, SongLine, SongRun

# A chord mark: a note name and what follows it (`Am`, `F#m7`, `Bb`, `G/B`); Hebrew words in
# brackets are not chords.
_MARK = re.compile(r"\[([A-G][#b]?[^\s\[\]]*)\]")
_DEFINE = re.compile(r"\{define:\s*(\S+)\s+([x0-9]{6})\s*\}")
_FRETS = re.compile(r"[x0-9]{6}")


class ChordError(ValueError):
    """The chord file does not fit the wiki's words, or is malformed."""


@dataclass(frozen=True)
class ChordSheet:
    shapes: tuple[tuple[str, str], ...]
    tabs: tuple[str, ...]
    lines: tuple[str, ...]  # the words, marks still in; "" between stanzas


def parse_sheet(text: str) -> ChordSheet:
    shapes: list[tuple[str, str]] = []
    tabs: list[str] = []
    lines: list[str] = []
    in_tab = False
    for raw in text.replace("\r\n", "\n").split("\n"):
        stripped = raw.strip()
        if stripped == "{end_of_tab}":
            if not in_tab:
                raise ChordError("{end_of_tab} without {start_of_tab}")
            in_tab = False
        elif in_tab:
            tabs.append(raw.rstrip())
        elif stripped == "{start_of_tab}":
            in_tab = True
        elif stripped.startswith("{define:"):
            found = _DEFINE.fullmatch(stripped)
            if found is None:
                raise ChordError("a {define: ...} line is not `name` and six frets")
            shapes.append((found.group(1), found.group(2)))
        elif stripped.startswith("{"):
            raise ChordError("an unknown {directive}")
        else:
            lines.append(stripped)
    if in_tab:
        raise ChordError("{start_of_tab} is never closed")
    return ChordSheet(tuple(shapes), tuple(tabs), tuple(lines))


def _normal(lines: list[str]) -> list[str]:
    """Lines with one blank between stanzas and none at the ends."""
    result: list[str] = []
    for line in lines:
        if line == "" and (not result or result[-1] == ""):
            continue
        result.append(line)
    while result and result[-1] == "":
        result.pop()
    return result


def _split(runs: list[SongRun], marks: list[tuple[int, str]]) -> list[SongRun]:
    """Cut the line's runs at each mark's text offset; the chord goes on the run that starts
    there."""
    wanted = dict(marks)
    if len(wanted) != len(marks):
        raise ChordError("two chords in front of the same word")
    result: list[SongRun] = []
    position = 0
    for run in runs:
        cuts = sorted(offset for offset in wanted if position < offset < position + len(run.text))
        edges = [0, *(offset - position for offset in cuts), len(run.text)]
        for start, end in itertools.pairwise(edges):
            result.append(
                run.model_copy(
                    update={
                        "text": run.text[start:end],
                        "chord": wanted.pop(position + start, None),
                    }
                )
            )
        position += len(run.text)
    if wanted:
        raise ChordError("a chord after the last word of a line")
    return result


def apply(
    stanzas: list[list[SongLine]], sheet: ChordSheet
) -> tuple[list[list[SongLine]], SongChords]:
    """The stanzas with chords on their runs, and the song's chord shapes and tabs."""
    wiki: list[str] = []
    for index, stanza in enumerate(stanzas):
        if index:
            wiki.append("")
        wiki.extend("".join(run.text for run in line.runs) for line in stanza)
    for text in sheet.lines:
        if _MARK.search(text) and not _MARK.sub("", text).strip():
            raise ChordError("a line has chords and no words")  # it would shift the later ones
    sheet_plain = _normal([_MARK.sub("", line) for line in sheet.lines])
    if sheet_plain != _normal(wiki):
        raise ChordError("the words differ from the wiki's")
    # Same lines, so walk them together; both have a blank exactly between stanzas.
    marked = _normal(list(sheet.lines))
    cursor = 0
    result: list[list[SongLine]] = []
    for index, stanza in enumerate(stanzas):
        if index:
            cursor += 1  # the blank line
        lines: list[SongLine] = []
        for line in stanza:
            marks: list[tuple[int, str]] = []
            removed = 0
            for found in _MARK.finditer(marked[cursor]):
                marks.append((found.start() - removed, found.group(1)))
                removed += len(found.group(0))
            lines.append(SongLine(runs=_split(line.runs, marks), notes=line.notes))
            cursor += 1
        result.append(lines)
    shapes = [SongChordShape(name=name, frets=frets) for name, frets in sheet.shapes]
    return result, SongChords(shapes=shapes, tabs=list(sheet.tabs))
