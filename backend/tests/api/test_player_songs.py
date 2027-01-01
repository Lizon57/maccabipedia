"""Which song a player's page shows (T51): `SongIndex.player_songs` over invented rows, one case
per rule."""

from pathlib import Path

from maccabipedia.api.pages.song import SongIndex
from maccabipedia.api.parts.links import Links
from maccabipedia.api.parts.name_index import Entry, NameIndex
from maccabipedia.domain.enums import SongKind, Sport
from maccabipedia.domain.models import Person, Song
from maccabipedia.static_files import read_rows
from maccabipedia.text.names import match_key

F, B = Sport.FOOTBALL, Sport.BASKETBALL


def base_song(sample: Path) -> Song:
    return read_rows(sample / "static/football/songs.json", Song)[0]


def song(base: Song, song_id: int, page: int, name: str, title: str, kind: SongKind) -> Song:
    return base.model_copy(
        update={
            "id": song_id,
            "wiki_page_id": page,
            "wiki_page_name": f"שיר:{name}",
            "name": name,
            "title": title,
            "kind": kind,
        }
    )


def person(person_id: int, name: str) -> Person:
    return Person(id=person_id, name=name, is_stub=False, stub_sport=None)


def index(
    songs: list[Song], people: list[Person], basketball: list[Song] | None = None
) -> SongIndex:
    """``people``: the football players with a page."""
    rows = {F: songs, B: basketball or [], Sport.VOLLEYBALL: []}
    names = NameIndex(
        Entry("player", (F,), one.id, None, one.name, frozenset({match_key(one.name)}), one.name)
        for one in people
    )
    return SongIndex(rows, Links(rows, {}, names), {})


def ids(found: list[Song]) -> list[int]:
    return [one.id for one in found]


def test_the_song_named_as_he_is_comes_first_though_its_page_is_newer(sample: Path) -> None:
    base = base_song(sample)
    rows = [
        song(base, 1, 50, "גל", "גל", SongKind.PLAYER),
        song(base, 2, 10, "גל 2", "גל", SongKind.PLAYER),
        song(base, 3, 5, "גל 3", "גל", SongKind.PLAYER),
    ]
    assert ids(index(rows, [person(7, "גל")]).player_songs(F, person(7, "גל"))) == [1, 3, 2]


def test_with_none_named_as_he_is_the_lowest_wiki_page_comes_first(sample: Path) -> None:
    base = base_song(sample)
    rows = [
        song(base, 1, 50, "גל א", "גל", SongKind.PLAYER),
        song(base, 2, 10, "גל ב", "גל", SongKind.PLAYER),
    ]
    assert ids(index(rows, [person(7, "גל")]).player_songs(F, person(7, "גל"))) == [2, 1]


def test_a_name_two_players_share_is_nobodys_and_a_player_with_no_song_has_none(
    sample: Path,
) -> None:
    base = base_song(sample)
    rows = [song(base, 1, 50, "גל", "גל", SongKind.PLAYER)]
    shared = index(rows, [person(7, "גל"), person(8, "גל"), person(9, "דן")])
    assert shared.player_songs(F, person(7, "גל")) == []
    assert shared.player_songs(F, person(8, "גל")) == []
    assert shared.player_songs(F, person(9, "דן")) == []
    assert shared.player_songs(F, person(404, "אין")) == []


def test_only_a_player_song_of_his_sport_counts(sample: Path) -> None:
    base = base_song(sample)
    football = [
        song(base, 1, 50, "גל", "גל", SongKind.STANDS),  # a stands song of the same name
        song(base, 2, 51, "גל (ז)", "גל", SongKind.PLAYER),
    ]
    other = [song(base, 3, 52, "גל", "גל", SongKind.PLAYER)]  # a basketball song of that name
    assert ids(index(football, [person(7, "גל")], other).player_songs(F, person(7, "גל"))) == [2]
