"""The song page (T49): the stored song rows plus what is derived across all songs.

Derived here at load, never stored (D58): the songs on the same tune, a player's other songs and
an organisation's others. Every link comes from `parts/links.py`.
"""

import re
from collections import Counter, defaultdict
from collections.abc import Iterable, Mapping, Sequence

from maccabipedia.api.parts.assemble import SONG_KIND_NAMES
from maccabipedia.api.parts.links import Links
from maccabipedia.api.schemas.common import ResultName, Score
from maccabipedia.api.schemas.song import (
    LyricLine,
    LyricRun,
    SongChords,
    SongChordShape,
    SongExtra,
    SongLineNote,
    SongList,
    SongOrganisation,
    SongOriginal,
    SongPage,
    SongPlayer,
    SongPremiere,
    SongPremiereGame,
    SongRef,
    SongRow,
    SongSeason,
    SongVideo,
    TextRun,
)
from maccabipedia.domain.enums import SongKind, Sport
from maccabipedia.domain.models import Person, Song, SongRun
from maccabipedia.domain.models import SongVideo as VideoRow
from maccabipedia.domain.season_slug import season_years
from maccabipedia.text.names import match_key, search_text

_TRAILING_BRACKETS = re.compile(r"\s*\([^()]*\)\s*$")


class SongIndex:
    """Every song, and what is derived across them."""

    def __init__(
        self,
        songs: Mapping[Sport, Sequence[Song]],
        links: Links,
        scores: Mapping[tuple[Sport, int], tuple[tuple[int, int], ResultName | None]],
    ) -> None:
        """``scores``: the shown score and result of each game that has a score, by sport and
        game ID."""
        self._songs: dict[int, tuple[Sport, Song]] = {
            song.id: (sport, song) for sport, rows in songs.items() for song in rows
        }
        self._links = links
        self._scores = scores
        self._per_season = Counter(
            (sport, song.season) for sport, song in self._songs.values() if song.season
        )
        self._same_tune: dict[tuple[str, str], list[int]] = defaultdict(list)
        self._organisation: dict[str, list[int]] = defaultdict(list)
        self._player_songs: dict[tuple[Sport, str], list[int]] = defaultdict(list)
        for song_id, (sport, song) in sorted(self._songs.items()):
            if song.original_name and song.original_performer:
                tune = (match_key(song.original_name), match_key(song.original_performer))
                self._same_tune[tune].append(song_id)
            if song.organisation:
                self._organisation[match_key(song.organisation)].append(song_id)
            if song.kind is SongKind.PLAYER:
                self._player_songs[(sport, match_key(song.title))].append(song_id)
        # Plain dicts from here: the index is shared by requests, and reading a missing key of a
        # `defaultdict` adds it.
        self._same_tune = dict(self._same_tune)
        self._organisation = dict(self._organisation)
        self._player_songs = dict(self._player_songs)

    def player_songs(self, sport: Sport, person: Person) -> list[Song]:
        """The songs of one player, the one to show first: the song named as he is (its page name
        is his), then the others by wiki page ID. A name that two players share belongs to nobody,
        so none."""
        if self._links.player_id(sport, person.name) != person.id:
            return []
        key = match_key(person.name)
        songs = [self._songs[i][1] for i in self._player_songs.get((sport, key), [])]
        return sorted(songs, key=lambda song: (match_key(song.name) != key, song.wiki_page_id))

    def season_count(self, sport: Sport, label: str) -> int:
        """The songs of this sport with this season label: what the songs page lists for it."""
        return self._per_season[(sport, label)]

    def ids(self) -> list[int]:
        """Every song's registry ID, in order."""
        return sorted(self._songs)

    def has(self, song_id: int) -> bool:
        return song_id in self._songs

    def _ref(self, song_id: int) -> SongRef:
        return SongRef(id=song_id, name=self._songs[song_id][1].name)

    def _refs(self, song_ids: Iterable[int]) -> list[SongRef]:
        return sorted((self._ref(i) for i in song_ids), key=lambda ref: (ref.name, ref.id))

    def _season(self, label: str | None, sport: Sport) -> SongSeason | None:
        if label is None:
            return None
        return SongSeason(label=label, slug=self._links.season_slug(sport, label))

    def _text(self, runs: Iterable[SongRun]) -> list[TextRun]:
        return [
            TextRun(
                text=run.text,
                bold=run.bold,
                url=run.url,
                link=self._links.link(run.link),
                source=run.source,
            )
            for run in runs
        ]

    def _lyric(self, run: SongRun) -> LyricRun:
        return LyricRun(
            text=run.text, bold=run.bold, link=self._links.link(run.link), chord=run.chord
        )

    @staticmethod
    def _video(video: VideoRow) -> SongVideo:
        return SongVideo(site=video.site, youtube_id=video.youtube_id, url=video.url)

    def rows(self) -> SongList:
        """Every song as a list row, newest season first (then the wiki page ID, falling);
        a song with no season is last."""
        ordered = sorted(
            self._songs.values(),
            key=lambda found: (
                found[1].season is None,
                tuple(-year for year in season_years(found[1].season)) if found[1].season else (),
                -found[1].wiki_page_id,
            ),
        )
        return SongList(songs=[self._row(sport, song) for sport, song in ordered])

    def _row(self, sport: Sport, song: Song) -> SongRow:
        first = song.videos[0] if song.videos else None
        # The names, the original tune and its performer: what the box searches (no words).
        words = [song.name, song.title, song.original_name, song.original_performer]
        return SongRow(
            id=song.id,
            name=song.name,
            sport=sport,
            kind=SONG_KIND_NAMES[song.kind],
            season=self._season(song.season, sport),
            organisation=song.organisation,
            youtube_id=None if first is None else first.youtube_id,
            premiere_game=self._premiere(sport, song),
            search=search_text(*words),
        )

    def _premiere(self, sport: Sport, song: Song) -> SongPremiere | None:
        premiere = song.premiere_game
        if premiere is None:
            return None
        game_id = self._links.game_id(sport, premiere.page_title)
        found = None if game_id is None else self._scores.get((sport, game_id))
        if found is None:
            return SongPremiere(opponent=premiere.opponent, score=None, result=None)
        pair, result = found
        score = Score(maccabi=pair[0], opponent=pair[1])
        return SongPremiere(opponent=premiere.opponent, score=score, result=result)

    def page(self, song_id: int) -> SongPage | None:
        found = self._songs.get(song_id)
        if found is None:
            return None
        sport, song = found
        premiere = song.premiere_game
        game_id = None
        if premiere is not None:
            game_id = self._links.game_id(sport, premiere.page_title)
        player = None
        if song.kind is SongKind.PLAYER:
            others = self._player_songs[(sport, match_key(song.title))]
            player = SongPlayer(
                name=song.title,
                id=self._links.player_id(sport, song.title),
                sport=sport,
                other_songs=self._refs(i for i in others if i != song_id),
            )
        same_tune: list[SongRef] = []
        if song.original_name and song.original_performer:
            key = (match_key(song.original_name), match_key(song.original_performer))
            same_tune = self._refs(i for i in self._same_tune[key] if i != song_id)
        organisation = None
        if song.organisation:
            others = self._organisation[match_key(song.organisation)]
            organisation = SongOrganisation(
                name=song.organisation, other_songs=len([i for i in others if i != song_id])
            )
        original = None
        if song.original_name or song.original_performer or song.original_url:
            original = SongOriginal(
                name=song.original_name,
                performer=song.original_performer,
                url=song.original_url,
            )
        chords = None
        if song.chords is not None:
            chords = SongChords(
                shapes=[SongChordShape(name=s.name, frets=s.frets) for s in song.chords.shapes],
                tabs=list(song.chords.tabs),
            )
        return SongPage(
            id=song.id,
            name=song.name,
            other_name=_other_name(song),
            sport=sport,
            kind=SONG_KIND_NAMES[song.kind],
            wiki_page_id=song.wiki_page_id,
            wiki_page_name=song.wiki_page_name,
            season=self._season(song.season, sport),
            win_season=self._season(song.win_season, sport),
            premiere_game=None
            if premiere is None
            else SongPremiereGame(
                opponent=premiere.opponent,
                played_on=premiere.played_on.isoformat(),
                competition=premiere.competition,
                id=game_id,
            ),
            organisation=organisation,
            performer=self._text(song.performer),
            original=original,
            player=player,
            same_tune=same_tune,
            stanzas=[
                [
                    LyricLine(runs=[self._lyric(run) for run in line.runs], notes=list(line.notes))
                    for line in stanza
                ]
                for stanza in song.stanzas
            ],
            chords=chords,
            videos=[self._video(v) for v in song.videos],
            about=[self._text(p) for p in song.about],
            line_notes=[
                SongLineNote(number=n.number, runs=self._text(n.runs)) for n in song.line_notes
            ],
            sources=[self._text(s) for s in song.sources],
            source_link=self._text(song.source_link),
            extras=[
                SongExtra(
                    title=e.title,
                    paragraphs=[self._text(p) for p in e.paragraphs],
                    videos=[self._video(v) for v in e.videos],
                    image=e.image,
                )
                for e in song.extras
            ],
        )


def _other_name(song: Song) -> str | None:
    """The template's own name for a song that is not a player's, when it says something the page's
    name does not (the wiki shows it as the first fact)."""
    if song.kind is SongKind.PLAYER:
        return None
    plain = _TRAILING_BRACKETS.sub("", song.name)
    if match_key(song.title) in {match_key(song.name), match_key(plain)}:
        return None
    return song.title
