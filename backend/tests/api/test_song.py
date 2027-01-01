"""The song page over the sample's six invented songs (T49, `tests/sample_songs.py`)."""

import json
from collections import Counter
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from maccabipedia.api.app import create_app
from maccabipedia.api.schemas.song import SongPage, SongRow, SongSeason
from maccabipedia.api.store.store import Store, load_store
from tests.sample_songs import TAB_LINES

ORGANISATION = "ארגון הדוגמה"


@pytest.fixture(scope="module")
def ids(sample: Path) -> dict[int, int]:
    """Song ID by wiki page ID."""
    registry = json.loads((sample / "ids.json").read_text(encoding="utf-8"))
    return {page: registry[f"song:wiki:{page}"] for page in range(900001, 900007)}


def song(store: Store, ids: dict[int, int], page: int) -> SongPage:
    found = store.song(ids[page])
    assert found is not None
    return found


def test_an_unknown_song_is_none(sample_store: Store) -> None:
    assert sample_store.song(999_999) is None


def test_the_first_song_has_every_fact(sample_store: Store, ids: dict[int, int]) -> None:
    page = song(sample_store, ids, 900001)
    assert (page.name, page.kind, page.sport.value) == ("דוגמה ראשונה", "stands", "football")
    assert (page.wiki_page_id, page.wiki_page_name) == (900001, "שיר:דוגמה ראשונה")
    assert page.other_name == "שם אחר לדוגמה"  # the template's own name differs from the page's
    # the season has a page (football 1976/77), and so has the premiere game (8254)
    assert (page.season.label, page.season.slug) == ("1976/77", "1976-77")  # type: ignore[union-attr]
    game = page.premiere_game
    assert game is not None and game.id is not None
    assert (game.opponent, game.played_on, game.competition) == (
        "מכבי חיפה",
        "1976-09-18",
        "ליגה לאומית",
    )
    assert page.performer[0].url == "https://example.org/band"
    assert page.original is not None
    assert (page.original.name, page.original.performer, page.original.url) == (
        "שיר דוגמה",
        "זמר דוגמה",
        "https://example.org/original",
    )
    assert page.source_link[0].url == "https://example.org/page"
    assert [v.youtube_id for v in page.videos] == ["aaaaaaaaaaa", "bbbbbbbbbbb", "ccccccccccc"]
    assert page.chords is not None
    assert [(s.name, s.frets) for s in page.chords.shapes] == [("Am", "x02210"), ("G", "320003")]
    assert page.chords.tabs == TAB_LINES
    assert len(TAB_LINES) == 6 and all(len(line) == 68 for line in TAB_LINES)
    assert [e.title for e in page.extras] == ["קישורים נוספים", "כתיבת השיר", "עטיפה"]
    assert page.extras[2].image == "עטיפה לדוגמה.jpg"


def test_the_words_hold_links_notes_and_chords(sample_store: Store, ids: dict[int, int]) -> None:
    page = song(sample_store, ids, 900001)
    assert [len(stanza) for stanza in page.stanzas] == [2, 2]
    first = page.stanzas[0][0]
    # "ראשונה" is bold; the player `חלוץ` has a page; Am stands over the first word, G over the 4th
    assert [r.text for r in first.runs if r.bold] == ["ראשונה"]
    assert [r.chord for r in first.runs if r.chord] == ["Am", "G"]
    link = first.runs[-1].link
    assert link is not None and link.kind == "player" and link.id is not None
    assert [line.notes for stanza in page.stanzas for line in stanza] == [[1, 2], [3], [], []]
    season_link = page.stanzas[1][1].runs[-1].link
    assert season_link is not None
    assert (season_link.kind, season_link.sport, season_link.slug) == (
        "season",
        "football",
        "1976-77",
    )


def test_the_notes_the_sources_and_the_about_text(sample_store: Store, ids: dict[int, int]) -> None:
    page = song(sample_store, ids, 900001)
    # 4 notes: the fourth quote is not in the words, so it is no line's and keeps its quote
    assert [n.number for n in page.line_notes] == [1, 2, 3, 4]
    assert page.line_notes[3].runs[0].text.startswith('"')
    first = page.about[0]
    assert first[0].link is None and first[1].link is not None  # the game page of 8254
    assert (first[1].link.kind, first[1].link.sport.value) == ("game", "football")  # type: ignore[union-attr]
    assert [r.source for r in first if r.source is not None] == [1]
    assert page.sources[0][0].url == "https://example.org/source"
    assert len(page.about) == 2


def test_songs_on_the_same_tune_need_both_the_name_and_the_performer(
    sample_store: Store, ids: dict[int, int]
) -> None:
    refs = song(sample_store, ids, 900001).same_tune
    assert [(r.id, r.name) for r in refs] == [(ids[900002], "חלוץ"), (ids[900003], "חלוץ 2")]
    other = song(sample_store, ids, 900002).same_tune
    assert [r.id for r in other] == [ids[900001], ids[900003]]
    assert song(sample_store, ids, 900004).same_tune == []


def test_the_organisations_other_songs_count_every_kind(
    sample_store: Store, ids: dict[int, int]
) -> None:
    # four songs carry the organisation (a title song among them): three others each
    for number in (900001, 900002, 900003, 900005):
        organisation = song(sample_store, ids, number).organisation
        assert organisation is not None and organisation.name == ORGANISATION
        assert organisation.other_songs == 3
    assert song(sample_store, ids, 900004).organisation is None


def test_a_title_with_a_space_after_the_colon_and_a_basketball_game_are_links(
    sample_store: Store, ids: dict[int, int]
) -> None:
    runs = song(sample_store, ids, 900001).about[1]
    song_link = next(r.link for r in runs if r.text == "שיר: חלוץ")
    assert song_link is not None and (song_link.kind, song_link.id) == ("song", ids[900002])
    game_link = next(r.link for r in runs if r.text == "משחק כדורסל")
    assert game_link is not None
    assert (game_link.kind, game_link.sport.value) == ("game", "basketball")  # type: ignore[union-attr]
    assert game_link.id is not None


def test_a_player_song_names_the_player_and_his_other_songs(
    sample_store: Store, ids: dict[int, int]
) -> None:
    page = song(sample_store, ids, 900002)
    assert (page.name, page.kind) == ("חלוץ", "player")
    assert page.player is not None
    assert page.player.name == "חלוץ" and page.player.sport.value == "football"  # type: ignore[union-attr]
    assert page.player.id is not None  # `חלוץ` took part in the sample's games
    assert [(r.id, r.name) for r in page.player.other_songs] == [(ids[900003], "חלוץ 2")]
    second = song(sample_store, ids, 900003)
    assert second.player is not None and second.player.name == "חלוץ"  # `2` is only the page's
    assert [r.name for r in second.player.other_songs] == ["חלוץ"]
    assert second.other_name is None
    assert song(sample_store, ids, 900001).player is None


def test_a_facebook_song_a_soundcloud_song_and_a_song_with_no_video(
    sample_store: Store, ids: dict[int, int]
) -> None:
    assert [v.site for v in song(sample_store, ids, 900002).videos] == ["facebook"]
    assert song(sample_store, ids, 900002).videos[0].youtube_id is None
    win = song(sample_store, ids, 900005)
    assert [v.site for v in win.videos] == ["soundcloud"]
    assert (win.kind, win.win_season.slug) == ("championship", "1976-77")  # type: ignore[union-attr]
    assert win.source_link[0].url == "https://example.org/win"
    assert song(sample_store, ids, 900004).videos == []


def test_basketball_words_only_with_one_very_long_line(
    sample_store: Store, ids: dict[int, int]
) -> None:
    page = song(sample_store, ids, 900004)
    assert page.sport.value == "basketball"
    assert len(page.stanzas) == 1 and len(page.stanzas[0]) == 1
    assert len(page.stanzas[0][0].runs[0].text) > 400
    assert page.chords is None and page.about == [] and page.extras == []


def test_a_page_we_do_not_hold_is_plain_text_never_a_link(
    sample_store: Store, ids: dict[int, int]
) -> None:
    page = song(sample_store, ids, 900006)
    assert page.season is not None and page.season.slug is None  # no season page for 1950/51
    assert page.premiere_game is not None and page.premiere_game.id is None
    runs = page.about[0]
    assert [r.link for r in runs] == [None] * len(runs)
    assert "".join(r.text for r in runs).count("שאין לנו") == 2


def test_the_route_serves_a_song_and_a_missing_one_is_404(
    sample: Path, ids: dict[int, int]
) -> None:
    with TestClient(create_app(lambda: load_store(sample))) as client:
        body = client.get(f"/api/songs/{ids[900001]}").json()
        assert body["name"] == "דוגמה ראשונה" and body["kind"] == "stands"
        assert client.get("/api/songs/999999").status_code == 404


# --- The portal's list (T50): the sample's 26 songs, counted by hand in `sample_songs.py` ---


@pytest.fixture(scope="module")
def listed(sample_store: Store, sample: Path) -> tuple[list[SongRow], dict[int, SongRow]]:
    """The list, and its rows by wiki page ID."""
    registry = json.loads((sample / "ids.json").read_text(encoding="utf-8"))
    by_id = {row.id: row for row in sample_store.songs().songs}
    pages = {
        int(key.rsplit(":", 1)[1]): by_id[value]
        for key, value in registry.items()
        if key.startswith("song:wiki:")
    }
    return sample_store.songs().songs, pages


def test_the_list_has_every_song_newest_season_first_and_no_season_last(
    listed: tuple[list[SongRow], dict[int, SongRow]],
) -> None:
    rows, by_page = listed
    page_of = {row.id: page for page, row in by_page.items()}
    assert [page_of[row.id] for row in rows] == [
        *(900118, 900103, 900102, 900101),  # 1990/91, the wiki page falling
        *(900117, 900116, 900114, 900113),  # 1984/85
        *(900115, *range(900112, 900107, -1), 900005, 900004, 900003, 900002, 900001),  # 1976/77
        900006,  # 1950/51
        *(900120, 900119, 900107, 900106, 900105, 900104),  # no season
    ]


def test_the_counts_by_sport_kind_and_season_are_the_samples(
    listed: tuple[list[SongRow], dict[int, SongRow]],
) -> None:
    rows, _ = listed
    count = Counter
    assert count(row.sport.value for row in rows) == {
        "football": 23,
        "basketball": 2,
        "volleyball": 1,
    }
    assert count(row.kind for row in rows) == {
        "stands": 17,
        "player": 4,
        "studio": 2,
        "championship": 3,
    }
    assert count(None if row.season is None else row.season.label for row in rows) == {
        "1976/77": 11,
        "1990/91": 4,
        "1984/85": 4,
        "1950/51": 1,
        None: 6,
    }
    assert sum(row.premiere_game is not None for row in rows) == 2  # 900001 and 900006
    assert sum(row.organisation is not None for row in rows) == 4  # the four of ORGANISATION


def test_a_row_has_its_premiere_games_opponent_and_score_when_we_hold_the_game(
    sample_store: Store, listed: tuple[list[SongRow], dict[int, SongRow]]
) -> None:
    _, by_page = listed
    for page_id, held in ((900001, True), (900006, False)):
        premiere = by_page[page_id].premiere_game
        song_page = sample_store.song(by_page[page_id].id)
        assert premiere is not None and song_page is not None
        assert song_page.premiere_game is not None
        assert premiere.opponent == song_page.premiere_game.opponent
        game_id = song_page.premiere_game.id
        assert (game_id is not None) == held
        if game_id is None:
            assert premiere.score is None
        else:
            game = sample_store.game(by_page[page_id].sport, game_id)
            assert game is not None and premiere.score == game.score
    assert by_page[900002].premiere_game is None


def test_a_row_has_the_first_videos_youtube_id_or_none(
    listed: tuple[list[SongRow], dict[int, SongRow]],
) -> None:
    _, by_page = listed
    assert by_page[900001].youtube_id == "aaaaaaaaaaa"  # the main one of three
    assert by_page[900002].youtube_id is None  # Facebook
    assert by_page[900004].youtube_id is None  # no video
    assert by_page[900005].youtube_id is None  # SoundCloud
    assert by_page[900101].youtube_id == "ddddddddddd"


def test_a_season_with_a_page_has_its_slug_and_one_without_has_none(
    listed: tuple[list[SongRow], dict[int, SongRow]],
) -> None:
    _, by_page = listed
    assert by_page[900001].season == SongSeason(label="1976/77", slug="1976-77")
    assert by_page[900006].season == SongSeason(label="1950/51", slug=None)
    assert by_page[900104].season is None


def test_search_holds_the_names_the_tune_and_its_performer_and_no_words(
    listed: tuple[list[SongRow], dict[int, SongRow]],
) -> None:
    _, by_page = listed
    # the page's name, the template's own name, the original song and its performer
    assert by_page[900001].search == "דוגמה ראשונה שם אחר לדוגמה שיר דוגמה זמר דוגמה"
    assert by_page[900101].search == "שיר רשימה 1"
    # no word of any song's words is in any row
    assert not any("שורה" in row.search for row in listed[0])
    assert not any("ראשונה של" in row.model_dump_json() for row in listed[0])
