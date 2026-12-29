"""Song pages -> rows (T49): parameters, videos, the premiere game, notes, extras and chords.

Every page below is invented; a warning never holds the page's words.
"""

from collections.abc import Mapping
from pathlib import Path
from typing import Any

import pytest

from maccabipedia.dataset.tables import chords, song_page, songs
from maccabipedia.dataset.tables.common import RawFile
from maccabipedia.domain.enums import SongKind, Sport
from maccabipedia.domain.models import SongGame, SongLine, SongRun

GAME = "משחק:18-09-1976 מכבי חיפה נגד מכבי תל אביב - ליגה לאומית"


def page(body: str, **extra: str) -> str:
    lines = ["{{שיר", "|קטגוריה=יציע", "|עונת בכורה=1976/77"]
    lines += [f"|{key.replace('_', ' ')}={value}" for key, value in extra.items()]
    return "\n".join([*lines, body, "}}"])


def parse(
    text: str, sport: Sport = Sport.FOOTBALL, name: str = "שיר:דוגמה"
) -> tuple[song_page.ParsedSong | None, list[str], list[str]]:
    problems: list[str] = []
    warnings: list[str] = []
    fields = song_page.parse_song(7, name, text, sport, problems, warnings.append)
    return fields, problems, warnings


def must(text: str, name: str = "שיר:דוגמה") -> song_page.ParsedSong:
    fields, problems, _ = parse(text, name=name)
    assert fields is not None, problems
    return fields


def test_the_four_kinds_and_the_sports() -> None:
    for word, kind in (("יציע", 1), ("שחקן", 2), ("אולפן", 3), ("אליפות", 4)):
        assert must(page("").replace("יציע", word)).kind == SongKind(kind)
    basketball = parse(page("", ענף="כדורסל"), Sport.BASKETBALL)[0]
    assert basketball is not None


def test_a_wrong_sport_or_an_unknown_kind_or_no_template_is_a_problem() -> None:
    fields, problems, _ = parse(page("", ענף="כדורסל"))
    assert fields is None and "does not fit football" in problems[0]
    fields, problems, _ = parse(page("").replace("יציע", "אחר"))
    assert fields is None and "unknown song category" in problems[0]
    fields, problems, _ = parse("אין כאן תבנית")
    assert fields is None and "template" in problems[0]
    # an empty sport is football, and only football
    assert parse(page(""), Sport.BASKETBALL)[1] != []


def test_the_name_drops_the_page_prefix_and_the_template_name_is_the_title() -> None:
    fields = must(page("", שם_השיר="[[שיר:אחר]]"), name="שיר:שם 2")
    assert (fields.name, fields.title) == ("שם 2", "אחר")
    assert must(page(""), name="בלי קידומת").name == "בלי קידומת"
    assert must(page("")).title == "דוגמה"


def test_the_two_typos_are_read_as_meant_and_an_ignored_parameter_is_silent() -> None:
    text = page("", שם_ארגון="ארגון", קישור_שיר_מקור="https://example.org/o", שם_השחקן="x")
    fields, problems, warnings = parse(text)
    assert problems == [] and warnings == []
    assert fields is not None
    assert fields.organisation == "ארגון" and fields.original_url == "https://example.org/o"


def test_the_winning_season_is_read_from_either_name() -> None:
    assert must(page("", עונת_זכיה="2010/11")).win_season == "2010/11"
    assert must(page("", שנת_זכיה="2010/11")).win_season == "2010/11"


def test_an_unknown_parameter_and_a_line_without_equals_are_warnings_naming_no_words() -> None:
    _, problems, warnings = parse(page("|שם לא מוכר=א\n|טקסט בלי שווה"))
    assert problems == []
    assert sorted(warnings) == [
        "a parameter the build does not know (שם לא מוכר), ignored",
        "a parameter with no `=`, ignored",
    ]


def test_the_premiere_game_names_the_other_side_whichever_it_is() -> None:
    fields = must(page("", משחק_בכורה=GAME))
    game = fields.premiere_game
    assert isinstance(game, SongGame)
    assert (game.opponent, str(game.played_on), game.competition) == (
        "מכבי חיפה",
        "1976-09-18",
        "ליגה לאומית",
    )
    assert game.page_title == GAME
    away = must(page("", משחק_בכורה='משחק: 01-02-2003 מכבי תל אביב נגד בית"ר ירושלים - גביע'))
    assert away.premiere_game is not None and away.premiere_game.opponent == 'בית"ר ירושלים'


@pytest.mark.parametrize(
    "title",
    ["משחק:18-09-1976 קבוצה נגד קבוצה - ליגה", "משחק:31-02-1976 א נגד מכבי תל אביב - ליגה", "x"],
)
def test_a_premiere_game_that_cannot_be_read_is_left_out_with_a_warning(title: str) -> None:
    fields, _, warnings = parse(page("", משחק_בכורה=title))
    assert fields is not None and fields.premiere_game is None and len(warnings) == 1


def video(url: str) -> tuple[str, str | None, str] | None:
    found = song_page.parse_video(url, lambda _: None)
    return None if found is None else (found.site, found.youtube_id, found.url)


@pytest.mark.parametrize(
    "url",
    [
        "https://www.youtube.com/watch?v=abcdefghijk",
        "https://youtube.com/watch?v=abcdefghijk?si=tail",
        "https://www.youtube.com/watch?v=abcdefghijk&t=9s&ab_channel=x",
        "https://www.youtube.com/watch?v= abcdefghijk",
        "https://youtube.com/watch?si=tail&v=abcdefghijk",
        "https://www.youtube.com/watch?time_continue=20&v=abcdefghijk",
        "https://youtu.be/abcdefghijk?si=tail",
        "https://www.youtube.com/shorts/abcdefghijk",
        "https://www.youtube.com/embed/abcdefghijk?start=3",
    ],
)
def test_every_youtube_form_gives_one_clean_link(url: str) -> None:
    assert video(url) == ("youtube", "abcdefghijk", "https://www.youtube.com/watch?v=abcdefghijk")


def test_other_sites_are_kept_and_unclear_links_are_dropped() -> None:
    assert video("https://www.facebook.com/page/videos/1/") == (
        "facebook",
        None,
        "https://www.facebook.com/page/videos/1/",
    )
    assert video("https://soundcloud.com/a/b") == ("soundcloud", None, "https://soundcloud.com/a/b")
    assert video("https://www.youtube.com/watch?v=short") is None  # not 11 characters
    assert video("https://www.youtube.com/watch?v=abcdefghijkl") is None  # 12
    assert video("https://example.org/video") is None
    assert video("https://[x/y") is None  # a malformed host is a warning, not a crash
    assert video("https://www.youtube.com/shorts/short") is None
    assert video("ftp://www.youtube.com/watch?v=abcdefghijk") is None


def test_the_main_video_comes_first_the_rest_follow_and_a_repeat_is_dropped() -> None:
    fields = must(
        page(
            "",
            ביצוע_לשיר="https://youtu.be/aaaaaaaaaaa",
            ביצועים_נוספים="https://youtu.be/bbbbbbbbbbb, https://youtu.be/aaaaaaaaaaa,\nhttps://youtu.be/ccccccccccc",
        )
    )
    assert [v.youtube_id for v in fields.videos] == ["aaaaaaaaaaa", "bbbbbbbbbbb", "ccccccccccc"]


def test_words_become_stanzas_of_lines_with_their_markup() -> None:
    fields = must(page("|מילים=\nא '''ב''' [[ג]]\nד\n\n\nה\n"))
    stanzas = fields.stanzas
    assert [[line.runs[0].text for line in stanza] for stanza in stanzas] == [["א ", "ד"], ["ה"]]
    first = stanzas[0][0].runs
    assert [(r.text, r.bold, r.link) for r in first] == [
        ("א ", False, None),
        ("ב", True, None),
        (" ", False, None),
        ("ג", False, "ג"),
    ]
    assert len(stanzas[0]) == 2


WORDS = "|מילים=\nאלף בית גימל\nדלת הא וו\n\nזין חית טית\n"


def about(*lines: str) -> song_page.ParsedSong:
    return must(page(f"{WORDS}|על השיר=" + "\n".join(lines)))


def notes_on(fields: song_page.ParsedSong) -> list[list[int]]:
    return [line.notes for stanza in fields.stanzas for line in stanza]


def test_a_line_note_goes_to_the_lyric_line_its_opening_quote_starts_in() -> None:
    fields = about("פסקה{{ש}}", '# "בית גימל" - הערה א', '# "הא" - הערה ב', '# "טית" - הערה ג')
    assert notes_on(fields) == [[1], [2], [3]]
    notes = fields.line_notes
    assert [(n.number, n.runs[0].text) for n in notes] == [
        (1, "הערה א"),
        (2, "הערה ב"),
        (3, "הערה ג"),
    ]
    assert [p[0].text for p in fields.about] == ["פסקה"]


def test_two_notes_can_start_in_one_line_and_a_quote_matches_across_lines_and_marks() -> None:
    fields = about('# "אלף" - א', '# "בית" - ב', '# "גימל, דלת" - ג')  # the third crosses a line
    assert notes_on(fields) == [[1, 2, 3], [], []]


def test_a_quote_may_hold_gershayim_inside_a_word() -> None:
    fields = must(page('|מילים=\nאל"ף בית גימל\nדלת הא וו\n|על השיר=# "אל"ף בית" - הערה'))
    assert notes_on(fields) == [[1], []]
    assert fields.line_notes[0].runs[0].text == "הערה"


def test_a_quote_inside_a_longer_word_still_finds_its_line() -> None:
    assert notes_on(about('# "לף" - א')) == [[1], [], []]


def test_a_note_that_cannot_be_placed_keeps_its_quote_and_warns_without_it() -> None:
    fields, _, warnings = parse(page(f'{WORDS}|על השיר=# "ציטוט שלא בשיר" - הערה'))
    assert fields is not None
    assert notes_on(fields) == [[], [], []]
    note = fields.line_notes[0]
    assert note.runs[0].text.startswith('"ציטוט שלא בשיר"')
    assert warnings == ["line note 1: its opening quote is not in the words, quote kept"]


def test_a_footnote_is_a_numbered_source_of_the_text() -> None:
    fields = about("טקסט<ref>[https://example.org/s מקור]</ref> עוד<ref>אחר</ref>")
    assert [(r.text, r.source) for r in fields.about[0]] == [
        ("טקסט", None),
        ("", 1),
        (" עוד", None),
        ("", 2),
    ]
    assert [s[0].text for s in fields.sources] == ["מקור", "אחר"]


def test_extras_after_the_template() -> None:
    tail = (
        "\n{{תיבת טקסט\n|כותרת=קישורים\n|תוכן=[[https://example.org/m עוד]]\n}}"
        "\n{{פרק\n|כותרת=פרק\n|טקסט=א{{ש}}ב\n}}"
        "\n{{תיבת טקסט\n|כותרת=תמונה\n|תוכן=[[קובץ:קובץ_כלשהו.jpg]]\n}}"
        "\n{{תיבת טקסט\n|כותרת=ביצוע\n|תוכן={{#evu:https://youtu.be/aaaaaaaaaaa}}\nמ-2:22}}"
        "\n{{הצגת הערות שוליים}}\n<!-- הערה -->\n[[קטגוריה:ג]]"
    )
    fields, problems, warnings = parse(page("") + tail)
    assert fields is not None and problems == [] and warnings == []
    extras = fields.extras
    assert [e.title for e in extras] == ["קישורים", "פרק", "תמונה", "ביצוע"]
    assert extras[0].paragraphs[0][0].url == "https://example.org/m"
    assert [p[0].text for p in extras[1].paragraphs] == ["א", "ב"]
    assert extras[2].image == "קובץ כלשהו.jpg" and extras[2].paragraphs == []
    assert extras[3].videos[0].youtube_id == "aaaaaaaaaaa"
    assert extras[3].paragraphs[0][0].text == "מ-2:22"


def test_something_else_after_the_template_is_a_warning() -> None:
    _, _, warnings = parse(page("") + "\n{{תבנית אחרת|א}}\nטקסט חופשי")
    assert len(warnings) == 2


def test_the_original_song_its_link_and_the_source_link() -> None:
    fields = must(
        page(
            "",
            שם_שיר_מקור="שיר",
            מבצע_שיר_מקור="זמר",
            קישור_לשיר_מקור="https://example.org/o",
            לינק_מקור="[https://example.org/s מקור]",
            מבצע="[https://example.org/p להקה]",
        )
    )
    assert (fields.original_name, fields.original_performer) == ("שיר", "זמר")
    assert fields.source_link[0].url == "https://example.org/s"
    assert fields.performer[0].text == "להקה"
    bad = parse(page("", קישור_לשיר_מקור="לא כתובת"))
    assert bad[0] is not None and bad[0].original_url is None and len(bad[2]) == 1


def test_a_season_that_is_no_label_is_left_out_with_a_warning() -> None:
    fields, _, warnings = parse(page("").replace("1976/77", "אין"))
    assert fields is not None and fields.season is None and len(warnings) == 1


def lines(*texts: str) -> list[list[SongLine]]:
    return [
        [
            SongLine(
                runs=[SongRun(text=t, bold=False, url=None, link=None, source=None, chord=None)],
                notes=[],
            )
            for t in texts
        ]
    ]


def test_chords_stand_on_the_word_they_precede_and_split_the_run() -> None:
    sheet = chords.parse_sheet(
        "{define: Am x02210}\n[Am]אלף בית [G]גימל\n{start_of_tab}\ne|-0-\n{end_of_tab}"
    )
    stanzas, found = chords.apply(lines("אלף בית גימל"), sheet)
    assert [(r.text, r.chord) for r in stanzas[0][0].runs] == [("אלף בית ", "Am"), ("גימל", "G")]
    assert [(s.name, s.frets) for s in found.shapes] == [("Am", "x02210")]
    assert found.tabs == ["e|-0-"]


def test_chords_keep_the_looks_of_the_words_they_split() -> None:
    bold = SongRun(text="אלף בית", bold=True, url=None, link="x", source=None, chord=None)
    stanzas = [[SongLine(runs=[bold], notes=[4])]]
    done, _ = chords.apply(stanzas, chords.parse_sheet("אלף [C]בית"))
    assert [(r.text, r.bold, r.link, r.chord) for r in done[0][0].runs] == [
        ("אלף ", True, "x", None),
        ("בית", True, "x", "C"),
    ]
    assert done[0][0].notes == [4]


@pytest.mark.parametrize(
    "sheet",
    [
        "[Am]אלף בית",  # fewer words than the wiki now has
        "[Am]אלף בית גימל דלת",
        "אלף בית גימל\n\nדלת",  # a stanza the wiki does not have
        "[Am]אלף [G]בית גימל\n{unknown}",
        "[Am]אלף [Am]בית גימל\n{start_of_tab}",  # never closed
        "{define: Am x0221}\nאלף בית גימל",  # five frets
        "{end_of_tab}\nאלף בית גימל",
    ],
)
def test_chords_that_do_not_fit_the_words_are_refused(sheet: str) -> None:
    with pytest.raises(chords.ChordError):
        chords.apply(lines("אלף בית גימל"), chords.parse_sheet(sheet))


def test_a_line_of_chords_without_words_is_refused_and_shifts_nothing() -> None:
    stanzas = [*lines("אלף בית"), *lines("גימל דלת", "הא וו")]
    sheet = chords.parse_sheet("אלף בית\n\n[Am]\n[C]גימל דלת\n[G]הא וו")
    with pytest.raises(chords.ChordError, match="no words"):
        chords.apply(stanzas, sheet)


def test_two_chords_before_one_word_or_one_after_the_last_word_are_refused() -> None:
    for sheet in ("[Am][G]אלף בית גימל", "אלף בית גימל[Am]"):
        with pytest.raises(chords.ChordError):
            chords.apply(lines("אלף בית גימל"), chords.parse_sheet(sheet))


def test_a_song_whose_chords_do_not_fit_loses_them_with_a_warning(tmp_path: Path) -> None:
    (tmp_path / "7.cho").write_text("[Am]לא אותן מילים", encoding="utf-8")
    (tmp_path / "8.cho").write_text(
        "[Am]אלף בית גימל\nדלת הא וו\n\nזין חית טית\n{start_of_tab}\nx\n{end_of_tab}",
        encoding="utf-8",
    )
    text = page(WORDS)
    raw: list[Mapping[str, Any]] = [
        {"_pageID": n, "_pageName": f"שיר:{n}", "wikitext": text} for n in (7, 8, 9)
    ]
    problems: list[str] = []
    parts = songs.collect([RawFile("songs", Sport.FOOTBALL, None, raw)], tmp_path, problems)
    by_page = {d.wiki_page_id: d for d in parts.drafts[Sport.FOOTBALL]}
    assert problems == []
    assert by_page[7].chords is None and by_page[9].chords is None
    assert by_page[8].chords is not None
    assert by_page[8].chords.tabs == ["x"]  # the one whose words fit keeps them
    assert parts.warnings == ["7: chords left out: the words differ from the wiki's"]


def test_a_chord_file_with_no_song_is_a_warning(tmp_path: Path) -> None:
    (tmp_path / "55.cho").write_text("x", encoding="utf-8")
    parts = songs.collect([], tmp_path, [])
    assert parts.warnings == ["55.cho: a chord file with no song of that page ID"]
