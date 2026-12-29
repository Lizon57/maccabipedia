"""The song page (T49): the stored song rows plus what is derived across all songs.

Derived here at load, never stored (D58): the songs on the same tune, a player's other songs and
an organisation's others, and every link. A link stays a wiki page title in `static/`; it becomes a
`PageLink` only when we hold the page, so a later task that adds pages turns links on with no
change to the data (T32). A page we do not hold is plain text.
"""

import re
from collections import Counter, defaultdict
from collections.abc import Iterable, Mapping, Sequence

from maccabipedia.api.parts.assemble import SONG_KIND_NAMES
from maccabipedia.api.schemas.song import (
    LyricLine,
    LyricRun,
    PageLink,
    SongChords,
    SongChordShape,
    SongExtra,
    SongLineNote,
    SongList,
    SongOrganisation,
    SongOriginal,
    SongPage,
    SongPlayer,
    SongPremiereGame,
    SongRef,
    SongRow,
    SongSeason,
    SongVideo,
    TextRun,
)
from maccabipedia.domain.enums import SongKind, Sport
from maccabipedia.domain.models import Game, Person, Season, Song, SongRun
from maccabipedia.domain.models import SongVideo as VideoRow
from maccabipedia.domain.season_slug import LABEL_PATTERN, season_slug, season_years
from maccabipedia.text.names import match_key, search_text

SPORT_PREFIX: dict[str, Sport] = {"כדורסל": Sport.BASKETBALL, "כדורעף": Sport.VOLLEYBALL}
_PREFIX = re.compile(r"(כדורסל|כדורעף)\s*:\s*(.*)", re.DOTALL)
# Its own pattern, not `season_page_label`'s: the prefix is cut off already and the wiki allows
# several spaces after `עונת`; only the label is shared.
_SEASON_TITLE = re.compile(rf"עונת\s+({LABEL_PATTERN})")
_TRAILING_BRACKETS = re.compile(r"\s*\([^()]*\)\s*$")
SONG_PAGE_PREFIX = "שיר:"
_NAMESPACE_SPACE = re.compile(r"^([^:]{1,12}):\s+")


def _page_name(title: str) -> str:
    """A page title without underscores and without spaces after its namespace colon."""
    name = " ".join(title.replace("_", " ").split()).lstrip(":")
    return _NAMESPACE_SPACE.sub(r"\1:", name)


def title_key(title: str) -> str:
    """A page title as a key: quotes do not matter either (`match_key`)."""
    return match_key(_page_name(title))


class SongIndex:
    """Every song, and the lookups that links and the derived facts need."""

    def __init__(
        self,
        songs: Mapping[Sport, Sequence[Song]],
        seasons: Mapping[Sport, Mapping[str, str]],
        games: Iterable[tuple[Sport, Game]],
        players: Mapping[Sport, Mapping[str, int]],
    ) -> None:
        """``seasons``: per sport, a season label to its slug (the seasons that have a page);
        ``players``: per sport, ``match_key(name)`` to the person ID of everyone with a page."""
        self._songs: dict[int, tuple[Sport, Song]] = {
            song.id: (sport, song) for sport, rows in songs.items() for song in rows
        }
        self._seasons = seasons
        self._per_season = Counter(
            (sport, song.season) for sport, song in self._songs.values() if song.season
        )
        self._players = players
        self._player_name = {  # (sport, person ID) -> his name's key: the reverse of `players`
            (sport, person): key
            for sport, names in players.items()
            for key, person in names.items()
        }
        self._song_by_title: dict[str, int] = {}
        self._games: dict[str, tuple[Sport, int] | None] = {}
        self._sport_games: dict[Sport, dict[str, int]] = {sport: {} for sport in Sport}
        for sport, game in games:
            key = title_key(game.wiki_page_name)
            self._sport_games[sport][key] = game.id
            # The same title in two sports is no link at all: it could lead to the wrong game.
            self._games[key] = None if key in self._games else (sport, game.id)
        self._same_tune: dict[tuple[str, str], list[int]] = defaultdict(list)
        self._organisation: dict[str, list[int]] = defaultdict(list)
        self._player_songs: dict[tuple[Sport, str], list[int]] = defaultdict(list)
        for song_id, (sport, song) in sorted(self._songs.items()):
            self._song_by_title[title_key(song.wiki_page_name)] = song_id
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

    def player_songs(self, sport: Sport, person_id: int) -> list[Song]:
        """The songs of one player, the one to show first: the song named as he is (its page name
        is his), then the others by wiki page ID. A name that two players share belongs to nobody
        (``_players`` holds only the names that are one person's), so none."""
        key = self._player_name.get((sport, person_id))
        if key is None:
            return []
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

    def link(self, title: str | None, song_sport: Sport) -> PageLink | None:
        """The link for a wiki page title, when we hold that page; else ``None``."""
        if not title:
            return None
        name = _page_name(title)
        # Football games are `משחק:...`, the other sports' `כדורסל:...` and `כדורעף:...`: a game
        # title is tried before a player of the same prefix.
        found = self._games.get(title_key(name))
        if found is not None:
            return PageLink(kind="game", sport=found[0], id=found[1], slug=None)
        if name.startswith("משחק:"):
            return None
        if name.startswith(SONG_PAGE_PREFIX):
            song_id = self._song_by_title.get(title_key(name))
            if song_id is None:
                return None
            return PageLink(kind="song", sport=None, id=song_id, slug=None)
        sport = Sport.FOOTBALL
        rest = name
        if prefixed := _PREFIX.fullmatch(name):
            sport, rest = SPORT_PREFIX[prefixed.group(1)], prefixed.group(2).strip()
        if season := _SEASON_TITLE.fullmatch(rest):
            slug = self._seasons.get(sport, {}).get(season.group(1))
            if slug is None:
                return None
            return PageLink(kind="season", sport=sport, id=None, slug=slug)
        person = self._players.get(sport, {}).get(match_key(rest))
        if person is None:
            return None
        return PageLink(kind="player", sport=None, id=person, slug=None)

    def _season(self, label: str | None, sport: Sport) -> SongSeason | None:
        if label is None:
            return None
        return SongSeason(label=label, slug=self._seasons.get(sport, {}).get(label))

    def _text(self, runs: Iterable[SongRun], sport: Sport) -> list[TextRun]:
        return [
            TextRun(
                text=run.text,
                bold=run.bold,
                url=run.url,
                link=self.link(run.link, sport),
                source=run.source,
            )
            for run in runs
        ]

    def _lyric(self, run: SongRun, sport: Sport) -> LyricRun:
        return LyricRun(
            text=run.text, bold=run.bold, link=self.link(run.link, sport), chord=run.chord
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
            has_premiere_game=song.premiere_game is not None,
            search=search_text(*words),
        )

    def page(self, song_id: int) -> SongPage | None:
        found = self._songs.get(song_id)
        if found is None:
            return None
        sport, song = found
        premiere = song.premiere_game
        game_id = None
        if premiere is not None:
            game_id = self._sport_games[sport].get(title_key(premiere.page_title))
        player = None
        if song.kind is SongKind.PLAYER:
            others = self._player_songs[(sport, match_key(song.title))]
            player = SongPlayer(
                name=song.title,
                id=self._players.get(sport, {}).get(match_key(song.title)),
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
            performer=self._text(song.performer, sport),
            original=original,
            player=player,
            same_tune=same_tune,
            stanzas=[
                [
                    LyricLine(
                        runs=[self._lyric(run, sport) for run in line.runs], notes=list(line.notes)
                    )
                    for line in stanza
                ]
                for stanza in song.stanzas
            ],
            chords=chords,
            videos=[self._video(v) for v in song.videos],
            about=[self._text(p, sport) for p in song.about],
            line_notes=[
                SongLineNote(number=n.number, runs=self._text(n.runs, sport))
                for n in song.line_notes
            ],
            sources=[self._text(s, sport) for s in song.sources],
            source_link=self._text(song.source_link, sport),
            extras=[
                SongExtra(
                    title=e.title,
                    paragraphs=[self._text(p, sport) for p in e.paragraphs],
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


def build_index(
    songs: Mapping[Sport, Sequence[Song]],
    seasons: Mapping[Sport, Sequence[Season]],
    games: Mapping[Sport, Sequence[Game]],
    players: Mapping[Sport, Iterable[Person]],
) -> SongIndex:
    """The index over every sport's rows. ``seasons`` are those that have a page, ``players`` the
    people who have a player page; a name two of them share is no link (it could lead to the
    wrong person)."""
    by_label = {
        sport: {season.label: season_slug(season.label) for season in rows}
        for sport, rows in seasons.items()
    }
    by_name: dict[Sport, dict[str, int]] = {}
    for sport, people in players.items():
        unique: dict[str, int | None] = {}
        for person in sorted(people, key=lambda person: person.id):
            key = match_key(person.name)
            unique[key] = None if key in unique else person.id
        by_name[sport] = {key: found for key, found in unique.items() if found is not None}
    return SongIndex(
        songs, by_label, [(sport, game) for sport, rows in games.items() for game in rows], by_name
    )
