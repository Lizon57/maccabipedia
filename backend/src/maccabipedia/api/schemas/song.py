"""Response models of the song page (T49)."""

from typing import Literal

from pydantic import Field

from maccabipedia.api.schemas.common import Model, ResultName, Score
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import VideoSite

SongKindName = Literal["stands", "player", "studio", "championship"]
PageLinkKind = Literal["player", "season", "game", "song", "library"]


class SongRef(Model):
    id: int
    name: str


class SongSeason(Model):
    label: str
    slug: str | None = Field(description="Null when we hold no page of that season.")


class SongPremiereGame(Model):
    opponent: str
    played_on: str = Field(description="`YYYY-MM-DD`.")
    competition: str
    id: int | None = Field(description="Null when we hold no page of that game.")


class SongOrganisation(Model):
    name: str
    other_songs: int = Field(description="Songs of the same organisation besides this one.")


class SongOriginal(Model):
    name: str | None
    performer: str | None
    url: str | None


class SongPlayer(Model):
    name: str
    id: int | None = Field(description="Null when he has no player page.")
    sport: Sport | None = Field(description="His sport; null when we do not hold him.")
    other_songs: list[SongRef]


class SongChordShape(Model):
    name: str
    frets: str = Field(description="Six of `x` and `0`-`9`, low E string first.")


class SongChords(Model):
    shapes: list[SongChordShape]
    tabs: list[str] = Field(description="Tab lines, as written.")


class SongVideo(Model):
    site: VideoSite
    youtube_id: str | None = Field(description="The 11-character ID, YouTube only.")
    url: str


class PageLink(Model):
    """A link to a page of ours. Season: sport and slug; game: sport and id; the others: id."""

    kind: PageLinkKind
    sport: Sport | None
    id: int | None
    slug: str | None


class LyricRun(Model):
    text: str
    bold: bool
    link: PageLink | None
    chord: str | None = Field(description="Stands over the first word of the run.")


class LyricLine(Model):
    runs: list[LyricRun]
    notes: list[int] = Field(description="`number`s of the line notes starting here, in order.")


class TextRun(Model):
    text: str
    bold: bool
    url: str | None = Field(description="An outside link (http or https).")
    link: PageLink | None
    source: int | None = Field(
        description="A footnote: its 1-based place in `sources`; `text` is then empty."
    )


class SongLineNote(Model):
    number: int
    runs: list[TextRun]


class SongExtra(Model):
    title: str
    paragraphs: list[list[TextRun]]
    videos: list[SongVideo]
    image: str | None = Field(description="A wiki file name.")


class SongPage(Model):
    id: int
    name: str = Field(description="The wiki page's name without `שיר:`.")
    other_name: str | None
    sport: Sport
    kind: SongKindName
    wiki_page_id: int
    wiki_page_name: str
    season: SongSeason | None
    win_season: SongSeason | None
    premiere_game: SongPremiereGame | None
    organisation: SongOrganisation | None
    performer: list[TextRun]
    original: SongOriginal | None
    player: SongPlayer | None
    same_tune: list[SongRef]
    stanzas: list[list[LyricLine]]
    chords: SongChords | None
    videos: list[SongVideo] = Field(description="The first is the main one.")
    about: list[list[TextRun]] = Field(description="Paragraphs.")
    line_notes: list[SongLineNote]
    sources: list[list[TextRun]]
    source_link: list[TextRun]
    extras: list[SongExtra]


class SongPremiere(Model):
    """The premiere game of a list row."""

    opponent: str
    score: Score | None = Field(
        description="The shown score, Maccabi's first; null when we hold no page of the game or "
        "no score of it."
    )
    result: ResultName | None = Field(description="Null with no score.")


class SongRow(Model):
    """One song of the portal list (T50): what a card shows and what the filters need. No words."""

    id: int
    name: str = Field(description="The wiki page's name without `שיר:`.")
    sport: Sport
    kind: SongKindName
    season: SongSeason | None
    organisation: str | None
    youtube_id: str | None = Field(description="The first video's ID, when it is a YouTube one.")
    premiere_game: SongPremiere | None
    search: str = Field(
        description="`match_key` of the names, the original tune and its performer, joined."
    )


class SongList(Model):
    songs: list[SongRow] = Field(
        description="Every song, newest season first, then the wiki page ID falling; "
        "unknown season last."
    )
