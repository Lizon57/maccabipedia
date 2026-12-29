"""Song pages (T49): the raw pages' wikitext -> ``<sport>/songs.json`` rows.

Cargo's ``Songs`` table gives only the list of pages (the export asks it); everything shown is in
the page's text, so the text is the one source. `song_page.py` reads it.
"""

from collections.abc import Sequence
from dataclasses import dataclass, field
from pathlib import Path

from maccabipedia.cargo.config import SONGS_TABLE
from maccabipedia.dataset.ids import IdRegistry, song_key
from maccabipedia.dataset.tables import chords
from maccabipedia.dataset.tables.common import RawFile, page_id_of
from maccabipedia.dataset.tables.song_page import ParsedSong, parse_song
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Song
from maccabipedia.tables import SONGS, file_name
from maccabipedia.text import wikitext


@dataclass
class SongParts:
    """Every song of every sport, in the order of the raw files; plus what the build noted."""

    drafts: dict[Sport, list[ParsedSong]] = field(
        default_factory=lambda: {sport: [] for sport in Sport}
    )
    warnings: list[str] = field(default_factory=list)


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

            song = parse_song(page_id, page_name, wikitext_text, raw.sport, problems, warn)
            if song is not None:
                _add_chords(song, chords_dir / f"{page_id}.cho", warn)
                parts.drafts[raw.sport].append(song)
    if chords_dir.is_dir():
        for path in sorted(chords_dir.glob("*.cho")):
            if not path.stem.isdecimal() or int(path.stem) not in seen:
                parts.warnings.append(f"{path.name}: a chord file with no song of that page ID")
    return parts


def _add_chords(song: ParsedSong, path: Path, warn: wikitext.Warn) -> None:
    if not path.is_file():
        return
    try:
        sheet = chords.parse_sheet(path.read_text(encoding="utf-8"))
        song.stanzas, song.chords = chords.apply(song.stanzas, sheet)
    except chords.ChordError as error:
        warn(f"chords left out: {error}")


def keys(parts: SongParts) -> list[str]:
    return [song_key(song.wiki_page_id) for songs in parts.drafts.values() for song in songs]


def rows(parts: SongParts, registry: IdRegistry) -> dict[str, list[Song]]:
    """``{sport}/songs.json`` for every sport (an empty list when it has none), by ID."""
    return {
        file_name(SONGS, sport): sorted(
            (_row(song, registry) for song in songs), key=lambda song: song.id
        )
        for sport, songs in parts.drafts.items()
    }


def _row(song: ParsedSong, registry: IdRegistry) -> Song:
    return Song(
        id=registry.id_of(song_key(song.wiki_page_id)),
        wiki_page_id=song.wiki_page_id,
        wiki_page_name=song.wiki_page_name,
        name=song.name,
        title=song.title,
        kind=song.kind,
        season=song.season,
        win_season=song.win_season,
        premiere_game=song.premiere_game,
        organisation=song.organisation,
        performer=song.performer,
        original_name=song.original_name,
        original_performer=song.original_performer,
        original_url=song.original_url,
        stanzas=song.stanzas,
        chords=song.chords,
        videos=song.videos,
        about=song.about,
        line_notes=song.line_notes,
        sources=song.sources,
        source_link=song.source_link,
        extras=song.extras,
    )
