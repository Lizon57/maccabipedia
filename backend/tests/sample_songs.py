"""The sample's songs (T49): six invented song pages, wiki page IDs 900001-900006 (and T50's).

T50 adds twenty small songs (900101-900120, below) for the portal's lists, so the list has
more than one page of results, seasons that differ and songs with no season or no organisation.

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

The portal's list (T50), 26 songs, worked out by hand (the twenty small ones carry no
organisation and no original tune; their names all hold `רשימה`):
- sport: 23 football (5 + 18), 2 basketball (900004, 900119), 1 volleyball (900120).
- kind: 17 stands (900001, 900004, 900006 + 14), 4 player (900002, 900003, 900116, 900117),
  2 studio (900113, 900114), 3 championship (900005, 900115, 900118).
- season: 1976/77 has 11 (900001-900005, 900108-900112, 900115), 1990/91 has 4 (900101-900103,
  900118), 1984/85 has 4 (900113, 900114, 900116, 900117), 1950/51 has 1 (900006), and 6 have none
  (900104-900107, 900119, 900120). So the newest season with at least 5 songs is 1976/77.
- two songs name a premiere game (900001, 900006).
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


def _small(
    page: int, kind: str, season: str, *, sport: str = "", title: str = ""
) -> tuple[int, str, str]:
    """One of T50's small songs: a page named after its number, one line of words."""
    name = f"שיר רשימה {page - 900100}"
    return (
        page,
        f"שיר:{name}",
        _song(kind, "שורה אחת של דוגמה\n", title=title, sport=sport, season=season),
    )


# T50: twenty small songs. 900101-900103 stands, 900104-900107 stands with no season, 900108-900112
# stands, 900113-900114 studio, 900115 championship, 900116-900117 player, 900118 championship,
# 900119 basketball stands and 900120 volleyball stands (both with no season).
SMALL = [
    *[_small(page, "יציע", "1990/91") for page in (900101, 900102, 900103)],
    *[_small(page, "יציע", "") for page in (900104, 900105, 900106, 900107)],
    *[_small(page, "יציע", "1976/77") for page in range(900108, 900113)],
    *[_small(page, "אולפן", "1984/85") for page in (900113, 900114)],
    _small(900115, "אליפות", "1976/77"),
    _small(900116, "שחקן", "1984/85", title="שחקן רשימה א"),
    _small(900117, "שחקן", "1984/85", title="שחקן רשימה ב"),
    _small(900118, "אליפות", "1990/91"),
]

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
        *SMALL,
    ],
    "basketball": [
        (900004, f"שיר:{LONG_NAME}", _song("יציע", f"{LONG_LINE}\n", sport="כדורסל", video="")),
        _small(900119, "יציע", "", sport="כדורסל"),
    ],
    "volleyball": [_small(900120, "יציע", "", sport="כדורעף")],
}


def add_songs(data: Path) -> None:
    """Add the songs (raw files and the chord file) to a data folder."""
    for sport, pages in PAGES.items():
        prefix = sport[0]
        rows = [{"_pageID": pid, "_pageName": name, "wikitext": text} for pid, name, text in pages]
        helpers.add_raw_file(data, f"lookups/{prefix}_songs.json", "songs", sport, rows)
    chords = data / "chords"
    chords.mkdir(exist_ok=True)
    (chords / "900001.cho").write_text(CHORDS_1, encoding="utf-8", newline="\n")
