"""The sample's songs (T49): six invented song pages, wiki page IDs 900001-900006.

The words, names, chords and links are invented here; no real song is copied (copyright), so a
test may pin any of them. What each page is for:

- 900001  football, stands. Everything: two organisations' facts, an original song with a link,
  a performer link, two notes on the same lyric line, a footnote, links to game 8254, season
  1976/77 and the player `חלוץ`, three videos, chords and a tab, a source link, two extras.
- 900002 / 900003  football, player songs `חלוץ` and `חלוץ 2`: the same tune and the same
  organisation as 900001; 900002 has a Facebook video.
- 900004  basketball, stands: words only, one very long line, and a page name of 79
  characters, so the hero's title wraps and the disc check (T41) has a long text to catch.
- 900005  football, title song `... (1976/77)`: SoundCloud, a winning season, a source link, and
  the same organisation (a title song counts for the organisation too).
- 900006  football, stands: a link of every kind to a page the sample does not hold.

Derived facts (worked out by hand from the pages below): 900001 has 2 songs on the same tune
(900002, 900003). Four songs carry the organisation (900001, 900002, 900003, 900005, of every kind),
so each has 3 others. `חלוץ` has two songs (900002, 900003), so each lists the other.
"""

from pathlib import Path

from tests.dataset import helpers

GAME_TITLE = "משחק:18-09-1976 מכבי חיפה נגד מכבי תל אביב - ליגה לאומית"  # football 8254
BASKETBALL_GAME_TITLE = "כדורסל:17-02-1977 צסקא מוסקבה נגד מכבי תל אביב - גביע אירופה לאלופות"
BASKETBALL_LINK = f"[[{BASKETBALL_GAME_TITLE}|משחק כדורסל]]"
GAME_LINK = f"[[{GAME_TITLE}|המשחק]]"
SOURCE_REF = "[https://example.org/source מקור]"
ORGANISATION = "ארגון הדוגמה"
ORIGINAL = ("שיר דוגמה", "זמר דוגמה")

WORDS_1 = """\
שורה '''ראשונה''' של הדוגמה עם [[חלוץ]]
שורה שנייה של הדוגמה

בית שני בלי מילים אמיתיות
שורה אחרונה של [[עונת 1976/77|העונה]]
"""

SONG_1 = f"""\
{{{{שיר
|קטגוריה=יציע
|שם השיר=שם אחר לדוגמה
|ארגון={ORGANISATION}
|עונת בכורה=1976/77
|משחק בכורה={GAME_TITLE}
|מבצע=[https://example.org/band להקת הדוגמה]
|שם שיר מקור={ORIGINAL[0]}
|מבצע שיר מקור={ORIGINAL[1]}
|קישור לשיר מקור=https://example.org/original
|מילים=
{WORDS_1}
|ביצוע לשיר=https://www.youtube.com/watch?v=aaaaaaaaaaa
|ביצועים נוספים=https://youtu.be/bbbbbbbbbbb?si=xyz, https://www.youtube.com/watch?v=ccccccccccc&t=9s
|על השיר=פסקה ראשונה על {GAME_LINK}<ref>{SOURCE_REF}</ref>.{{{{ש}}}}
פסקה שנייה על [[חלוץ]] ועל [[עונת 1976/77]] ועל [[שיר: חלוץ]] ועל {BASKETBALL_LINK}.
# "שורה ראשונה" - הערה ראשונה
# "שורה" - הערה שנייה
# "שורה שנייה של" - הערה שלישית
# "ציטוט שאינו בשיר" - הערה רביעית
|לינק מקור=[https://example.org/page עמוד הדוגמה]
}}}}
{{{{תיבת טקסט
|כותרת=קישורים נוספים
|תוכן=[[https://example.org/more קישור נוסף]]
}}}}
{{{{פרק
|כותרת=כתיבת השיר
|טקסט=פסקה אחת של פרק{{{{ש}}}}פסקה שנייה של פרק
}}}}
{{{{תיבת טקסט
|כותרת=עטיפה
|תוכן=[[קובץ:עטיפה לדוגמה.jpg]]
}}}}
[[קטגוריה:קטגוריה לדוגמה]]
"""

# A full six-string tab, each line 68 characters: wider than a phone's screen, so it scrolls.
TAB_LINES = [
    "e|" + "--0--1--3--1--0-" * 4 + "-|",
    "B|" + "--1--3--0--3--1-" * 4 + "-|",
    "G|" + "--0--2--0--2--0-" * 4 + "-|",
    "D|" + "--2--0--0--0--2-" * 4 + "-|",
    "A|" + "--3--x--2--x--3-" * 4 + "-|",
    "E|" + "--x--0--3--0--x-" * 4 + "-|",
]
TAB = "\n".join(TAB_LINES)

# 900001's chords: the words with [Chord] before a word, the shapes and one tab.
CHORDS_1 = """\
{define: Am x02210}
{define: G 320003}
[Am]שורה ראשונה של [G]הדוגמה עם חלוץ
שורה שנייה של הדוגמה

בית שני בלי [Am]מילים אמיתיות
שורה אחרונה של העונה
{start_of_tab}
TAB
{end_of_tab}
""".replace("TAB", TAB)


def _song(
    kind: str,
    words: str,
    *,
    title: str = "",
    sport: str = "",
    organisation: str = "",
    original: bool = False,
    video: str = "https://www.youtube.com/watch?v=ddddddddddd",
    more: str = "",
    about: str = "",
    extra: str = "",
    season: str = "1976/77",
    **other: str,
) -> str:
    lines = ["{{שיר", f"|קטגוריה={kind}"]
    for key, value in (("שם השיר", title), ("ענף", sport), ("ארגון", organisation)):
        if value:
            lines.append(f"|{key}={value}")
    lines.append(f"|עונת בכורה={season}")
    for key, value in other.items():
        lines.append(f"|{key.replace('_', ' ')}={value}")
    if original:
        lines += [
            f"|שם שיר מקור={ORIGINAL[0]}",
            f"|מבצע שיר מקור={ORIGINAL[1]}",
        ]
    lines += [f"|מילים=\n{words}", f"|ביצוע לשיר={video}", f"|ביצועים נוספים={more}"]
    if about:
        lines.append(f"|על השיר={about}")
    lines.append("}}")
    return "\n".join(lines) + "\n" + extra


# Invented, 79 characters.
LONG_NAME = "שיר ארוך מאוד שנכתב כדי לבדוק שכותרת ארוכה נשברת לשורות ואינה נכנסת מתחת לעיגול"
LONG_LINE = " ".join(["אלף בית גימל"] * 40)
UNHELD_ABOUT = (
    "על [[משחק:01-01-1990 קבוצה נגד קבוצה אחרת - ליגה]], [[עונת 1950/51]], "
    "[[שיר:שיר שאין לנו]] ו[[שחקן שאין לנו]]."
)

PAGES: dict[str, list[tuple[int, str, str]]] = {
    "football": [
        (900001, "שיר:דוגמה ראשונה", SONG_1),
        (
            900002,
            "שיר:חלוץ",
            _song(
                "שחקן",
                "שורה אחת של שחקן\nשורה שנייה של שחקן\n",
                title="חלוץ",
                organisation=ORGANISATION,
                original=True,
                video="https://www.facebook.com/example/videos/123/",
            ),
        ),
        (
            900003,
            "שיר:חלוץ 2",
            _song(
                "שחקן",
                "שורה אחת של שחקן שני\n",
                title="חלוץ",
                organisation=ORGANISATION,
                original=True,
            ),
        ),
        (
            900005,
            "שיר:כרטיס לזכייה (1976/77)",
            _song(
                "אליפות",
                "שורה של שיר זכייה\n",
                organisation=ORGANISATION,
                video="https://soundcloud.com/example/track",
                שנת_זכיה="1976/77",
                לינק_מקור="[https://example.org/win מקור הזכייה]",
            ),
        ),
        (
            900006,
            "שיר:דף עם קישורים",
            _song(
                "יציע",
                "שורה אחת\n",
                season="1950/51",
                משחק_בכורה="משחק:01-01-1990 קבוצה נגד מכבי תל אביב - ליגה",
                about=UNHELD_ABOUT,
            ),
        ),
    ],
    "basketball": [
        (900004, f"שיר:{LONG_NAME}", _song("יציע", f"{LONG_LINE}\n", sport="כדורסל", video="")),
    ],
    "volleyball": [],
}


def add_songs(data: Path) -> None:
    """Add the six songs (raw files and the chord file) to a data folder."""
    for sport, pages in PAGES.items():
        prefix = sport[0]
        rows = [{"_pageID": pid, "_pageName": name, "wikitext": text} for pid, name, text in pages]
        helpers.add_raw_file(data, f"lookups/{prefix}_songs.json", "songs", sport, rows)
    chords = data / "chords"
    chords.mkdir(exist_ok=True)
    (chords / "900001.cho").write_text(CHORDS_1, encoding="utf-8", newline="\n")
