"""The sample: the raw fixture plus a few rows, built by the normal pipeline (T37).

Tests pin facts here, never in ``data/``. The raw fixture on disk (48 games, 9 seasons) stays
as it is; this file adds what the contract and squad tests need, in code. Every number the tests
expect is worked out by hand from the rows below and the raw fixture rows, in a comment.

Page IDs are the raw fixture's: football 1976/77 8254 (4:2) 8255 (1:1) 8273 (2:0 cup); 1993/94
8958 8963; 2021/22 23838 (friendly) 23936 23940; basketball 1976/77 52229 58323 52232 64595
64219 (played, official) 64608 (awarded); 2025/26 55558; volleyball 1976/77 40218; 2022/23 36517.

Rows for the browser tests (T41): football 23837 (2021/22 friendly) has events that crowd the
timeline (see `_timeline_game`), basketball 53932 (2011/12, official) a table wide enough to scroll
on a phone (see `_wide_basketball_game`).
"""

import shutil
import sys
from pathlib import Path

from maccabipedia.dataset import build
from tests import (
    sample_albums,
    sample_items,
    sample_library,
    sample_songs,
    sample_tables,
    sample_venues,
)
from tests.dataset import helpers
from tests.dataset.fixtures import boxscores as fx

KEEPER = "שוער"
STRIKER = "חלוץ"
STAND_IN = "לא ידוע"
FOREIGNER = "זר"  # the opponent's player in football 8254, 8255 and 23837, and in basketball 55558
FRIENDLY_SCORER = "ידידותי"
OPPONENT_SUB = "זר שני"  # the opponent's substitute in the friendly 23837
SECOND_COACH = KEEPER  # two games in 1993/94, after his two as a player: both pages (T171)
ONE_GAME_COACH = "מאמן משחק אחד"  # football 9301004 (1947/48)
FRIENDLY_COACH = "מאמן ידידות"  # the friendly 23838 only: no coach page
BASKETBALL_ZERO = "אפס"  # number 0, no profile
# Listed on the bench of football 8935 (1993/94) and 23936 (2021/22), and never on the pitch.
BENCH = "ספסל"

BASKETBALL_1976_GAMES = (52229, 58323, 52232, 64595, 64219)  # the played official games
FOOTBALL_1976_LEAGUE_GOALS_MINUTES = (10, 20, 60)


def _football_1976() -> list[dict[str, object]]:
    f = fx.football_row
    return [
        # 8254, 4:2. Lineup: keeper (number 1), striker (9), the stand-in name, an opponent (7).
        f(8254, KEEPER, 1, 1, 111, number=1),
        f(8254, STRIKER, 1, 1, number=9),
        f(8254, STAND_IN, 1, 1),
        f(8254, FOREIGNER, 0, 1, number=7),
        # Maccabi: striker at 10, 20, 60 and an opponent's own goal at 30 (counts for Maccabi).
        # The opponent scores at 40 and 50. In minute order: 1:0 2:0 3:0 3:1 3:2 4:2.
        *[f(8254, STRIKER, 1, 3, 31, minute=m) for m in FOOTBALL_1976_LEAGUE_GOALS_MINUTES],
        f(8254, FOREIGNER, 0, 3, 33, minute=30),
        f(8254, FOREIGNER, 0, 3, 31, minute=40),
        f(8254, FOREIGNER, 0, 3, 31, minute=50),
        # 8255, 1:1, goals with no minute: no running score.
        f(8255, STRIKER, 1, 1, number=9),
        f(8255, FOREIGNER, 0, 1),
        f(8255, STRIKER, 1, 3, 31),
        f(8255, FOREIGNER, 0, 3, 31),
        # 8273, 2:0: goals at 105 and 110 (extra time), a first and a second yellow, and the
        # starting keeper's clean sheet.
        f(8273, KEEPER, 1, 1, 111, number=1),
        f(8273, STRIKER, 1, 1, number=9),
        f(8273, STRIKER, 1, 3, 31, minute=105),
        f(8273, STRIKER, 1, 3, 35, minute=110),
        f(8273, STRIKER, 1, 7, 74, minute=30),
        f(8273, STRIKER, 1, 7, 72, minute=112),
    ]


def _timeline_game() -> list[dict[str, object]]:
    """Football 23837, a 2021/22 friendly (so it counts nowhere: D82), built to crowd the timeline.

    `ResultOpponent` is 2 (set in `build_sample`); the opponent scores at 60 and 61 (two rows of
    labels on one side), its substitution at 30 makes a two-row card (a sub in and a sub out) that
    has to open downwards, and Maccabi's yellow card at 2 sits at the bar's start, so its card is
    pushed sideways (`--shift-x` is not 0). Only `FRIENDLY_SCORER` and opponents appear.
    """
    f = fx.football_row
    return [
        f(23837, FRIENDLY_SCORER, 1, 1),
        f(23837, FOREIGNER, 0, 1, number=7),
        f(23837, OPPONENT_SUB, 0, 2),
        f(23837, FOREIGNER, 0, 6, minute=30),
        f(23837, OPPONENT_SUB, 0, 5, minute=30),
        f(23837, FRIENDLY_SCORER, 1, 7, 71, minute=2),
        f(23837, FOREIGNER, 0, 3, 31, minute=60),
        f(23837, OPPONENT_SUB, 0, 3, 31, minute=61),
    ]


def _wide_basketball_game() -> list[dict[str, object]]:
    """Basketball 53932, a 2011/12 official game, with two Maccabi lines that fill every column.

    Every stat is above 0 (a stat that is 0 on every line is dropped from the table), the numbers
    are set, and one name is long: the table is wider than a phone, so it scrolls and shows its
    hint. 2011/12 is already a known season (`ישן 1..5` play 53934) and these two are not in any
    other season, so no player's periods or squad move.
    """
    return [
        _full_stats(
            fx.basketball_row(53932, name, 1, points=points, minutes=minutes, starter=1, number=n)
        )
        for name, points, minutes, n in (
            ("אלכסנדר קונסטנטינופולוס־פפאדופולוס", 12, 30, 7),
            ("דן לוי", 9, 25, 11),
        )
    ]


STRAY_BLOCK_GAME = 52229  # one block on one line, no rebounds anywhere: the block is not known
KNOWN_BLOCK_GAME = 64595  # one block on one line, rebounds on two lines: the block is known


def _stray_stats(line: dict[str, object], page: int, n: int) -> dict[str, object]:
    """T32, the basketball rule `recorded_stats`: a stat on one Maccabi line is known only when
    the game's rebounds are known (2 or more Maccabi lines have them).

    - 52229: `שחקן 1` has 1 block, nobody has rebounds: blocks are not known (a stray stat).
    - 64595: `שחקן 1` has 1 block, `שחקן 2` and `שחקן 3` have 4 and 5 rebounds: rebounds are
      known (2 lines), so the block is known too, and the game's rebounds are 9.
    """
    if n == 1 and page in (STRAY_BLOCK_GAME, KNOWN_BLOCK_GAME):
        return {**line, "Blocks": 1}
    if page == KNOWN_BLOCK_GAME and n in (2, 3):
        return {**line, "TotalRebounds": n + 2}
    return line


def _full_stats(line: dict[str, object]) -> dict[str, object]:
    """A basketball line with every stat of the table above 0."""
    stats = {
        "ThreePointsAttempts": 5,
        "ThreePointsScored": 2,
        "FieldGoalsAttempts": 8,
        "FieldGoalsScored": 3,
        "FreeThrowsAttempts": 4,
        "FreeThrowsScored": 3,
        "TotalRebounds": 6,
        "Assists": 4,
        "Blocks": 1,
        "Steals": 2,
        "Turnovers": 3,
        "TotalPersonalFouls": 2,
    }
    return {**line, **stats}


OLD_SEASON_OPPONENT = "הפועל חדרה"  # football 1947/48: a club no other sample game meets
VETERAN = "ותיק א"  # football 1947/48, in all four games
VETERAN_2 = "ותיק ב"  # football 1947/48, in two games
PROMOTED = "עולה"  # volleyball 1972/73
# T97: 33 players of one appearance in football 23940 (2021/22, the one official game against
# `הפועל ירושלים`, a club no spec names): its list of appearances is longer than the 30 the page
# sends. `מחליף 01` to `מחליף 33`, so they are in order by name.
LONG_LIST_GAME = 23940
LONG_LIST_PLAYERS = tuple(f"מחליף {n:02d}" for n in range(1, 34))
FOOTBALL_1947_GAMES = (9301001, 9301002, 9301003, 9301004)
VOLLEYBALL_PROMOTION_GAME = 9302001


def _old_football_season(data: Path) -> None:
    """Football 1947/48 (T32): four official league games, an old season whose scorers are not all
    known; the first season before 1971, so no assists and no cards are known.

    Score and goal events of each game (all `ליגה לאומית`):
    - 9301001, 2:0: `ותיק א` scores at 10 and 20: the goals add up to the score, known.
    - 9301002, 3:1: `ותיק א` scores one goal: 1 of 3, not known.
    - 9301003, 0:0: no goal, none needed: known (the one 0:0 game).
    - 9301004, 1:0: no goal event: not known.
    `ותיק ב` is in 9301002 and 9301004 only.
    - `ותיק א`: goals known in 2 of 4 games (half is enough): every stored goal counts, 3 goals
      (2 in the 2:0 game, 1 stored in the 3:1 game), with `*` because two games are not known.
    - `ותיק ב`: known in 0 of 2 games, under half: no number (the page shows `–`).
    """
    f = fx.football_row
    template = helpers.read(data / "raw/cargo/games/f_games/1976-77.json")[1]  # 8255
    plan = (
        (9301001, "1947-10-04", 2, 0),
        (9301002, "1947-10-18", 3, 1),
        (9301003, "1947-11-01", 0, 0),
        (9301004, "1947-11-15", 1, 0),
    )
    games = [
        {
            **template,
            "Date": date,
            "Season": "1947/48",
            "ResultMaccabi": ours,
            "ResultOpponent": theirs,
            "ResultOpt": 1 if ours > theirs else 2,
            "Opponent": OLD_SEASON_OPPONENT,
            "Hour": None,
            "Crowd": None,
            "_pageName": f"משחק:{date} מכבי תל אביב נגד {OLD_SEASON_OPPONENT} - ליגה לאומית",
            "_pageID": page,
        }
        for page, date, ours, theirs in plan
    ]
    helpers.edit_file(
        data,
        "lookups/f_opponents.json",
        lambda rows: rows.append(
            {
                "OriginalName": OLD_SEASON_OPPONENT,
                "CanonicalName": OLD_SEASON_OPPONENT,
                "Country": "ישראל",
                "_pageName": OLD_SEASON_OPPONENT,
                "_pageID": 9100003,
            }
        ),
    )
    helpers.add_raw_file(
        data, "games/f_games/1947-48.json", "Football_Games", "football", games, "1947/48"
    )
    helpers.add_players(
        data,
        "football",
        "1947/48",
        [
            *[f(page, VETERAN, 1, 1) for page in FOOTBALL_1947_GAMES],
            f(9301001, VETERAN, 1, 3, 31, minute=10),
            f(9301001, VETERAN, 1, 3, 31, minute=20),
            f(9301002, VETERAN, 1, 3, 31, minute=30),
            f(9301002, VETERAN_2, 1, 1),
            f(9301004, VETERAN_2, 1, 1),
        ],
    )


LEADER_PLAYERS = (  # basketball 2011/12: the seven people of its lists, and the points each earns
    ("ישן 1", 1),  # in each of the seven full games below
    ("ישן 2", 2),
    ("ישן 3", 3),
    ("ישן 4", 4),
    ("ישן 5", 5),
    ("דן לוי", 5),
    ("אלכסנדר קונסטנטינופולוס־פפאדופולוס", 6),
)
FULL_LEAGUE_GAMES = (53944, 9303001, 9303002, 9303003, 9303004, 9303005, 9303006)


def _ranked_basketball_season(data: Path) -> list[dict[str, object]]:
    """Basketball 2011/12 (T32): a season whose lists are ranked (the 80% rule of a season page).

    Its 10 official games: 53934 (international, points only: the one kind with two cards),
    53942 (no lineup), 53932 (league, two full lines) and 8 more league games with full lines:
    53944 (moved from the Adriatic league to `ליגת העל`) and 6 new ones (9303001 to 9303006, each
    a copy of 53932's row on another date). Every stat is then recorded in 8 of 10 games, exactly
    80%: ranked, with the line "לפי 8 משחקים מתוך 10". International: 1 game, appearances and points
    only.

    Each of the seven full games of `FULL_LEAGUE_GAMES` has a line for all seven people of
    `LEADER_PLAYERS`, with the points above. So, by hand:
    - appearances: each of the 7 has 1 (53934 or 53932) + 7 = 8, all tied in place 1;
    - points: `ישן n` 2n (53934) + 7n = 9n: 9, 18, 27, 36, 45; `דן לוי` 9 (53932) + 7*5 = 44;
      `אלכסנדר` 12 (53932) + 7*6 = 54. In order: 54, 45, 44, 36, 27, 18, 9.
    """
    helpers.edit_game(data, "basketball", 53944, Competition="ליגת העל")
    path = "games/b_games/2011-12.json"
    rows = helpers.read(data / "raw/cargo" / path)
    template = next(row for row in rows if row["_pageID"] == 53932)
    rows.extend(
        {
            **template,
            "Date": f"2012-02-{day:02d}",
            "_pageName": f"משחק:{day}-02-2012 מכבי תל אביב נגד גלבוע גליל - ליגת העל",
            "_pageID": page,
        }
        for day, page in enumerate(FULL_LEAGUE_GAMES[1:], start=1)
    )
    helpers.replace_rows(data, path, rows)
    return [
        _full_stats(
            fx.basketball_row(page, name, 1, points=points, minutes=20, starter=1, number=n)
        )
        for page in FULL_LEAGUE_GAMES
        for n, (name, points) in enumerate(LEADER_PLAYERS, start=21)
    ]


def _second_tier_and_repeated_cup(data: Path) -> None:
    """Titles of T32 (D83 shelf rules).

    - Volleyball 1972/73: `ליגה ב` (our own row: official, second tier) won, and the unofficial
      `מגן ההתאחדות` won. The shelf has the one promotion and no shield. One game of 9302001,
      with `עולה` in it, so his titles list has one `עליית ליגה` row.
    - Football `1966/68` (one page, two years): the State Cup won in 1966/67 and reached the final
      in 1967/68: two entries of one competition, each with its edition.
    """
    page = "כדורעף:עונת 1972/73"
    helpers.add_raw_file(
        data,
        "achievements/v_achievements/1972-73.json",
        "Volleyball_Achievements",
        "volleyball",
        [
            helpers.entry_row("1972/73", "ליגה ב", "זכיה", page, 3101),
            helpers.entry_row("1972/73", "מגן ההתאחדות", "זכיה", page, 3101),
        ],
        "1972/73",
    )
    template = helpers.read(data / "raw/cargo/games/v_games/1976-77.json")[0]  # 40218
    game = {
        **template,
        "Date": "1972-11-10",
        "Season": "1972/73",
        "Competition": "ליגה ב",
        "_pageName": "כדורעף:10-11-1972 מכבי תל אביב נגד אליצור בארות יצחק - ליגה ב",
        "_pageID": VOLLEYBALL_PROMOTION_GAME,
    }
    helpers.add_raw_file(
        data, "games/v_games/1972-73.json", "Volleyball_Games", "volleyball", [game], "1972/73"
    )
    helpers.add_players(
        data,
        "volleyball",
        "1972/73",
        [fx.volleyball_row(VOLLEYBALL_PROMOTION_GAME, PROMOTED, 1, 5)],
    )
    for season, result in (("1966/67", "זכיה"), ("1967/68", "גמר")):
        helpers.add_raw_file(
            data,
            f"achievements/f_achievements/{season.replace('/', '-')}.json",
            "Achievements",
            "football",
            [helpers.entry_row(season, "גביע המדינה", result, "עונת 1966/68", 14909)],
            season,
        )


TOTO_FINAL = 23940  # football 2021/22, 1:1 and won on penalties: the title of T75's penalties line


def _toto_won_on_penalties(data: Path) -> None:
    """T75: football 2021/22 won `גביע הטוטו`, and the wiki marks game 23940 (1:1, won on
    penalties) as its title game. It is the newest title of the sample, the one a draw sealed."""
    helpers.add_raw_file(
        data,
        "achievements/f_achievements/2021-22.json",
        "Achievements",
        "football",
        [helpers.entry_row("2021/22", "גביע הטוטו", "זכיה", page_id=3202)],
        "2021/22",
    )
    helpers.edit_file(
        data,
        "lookups/f_title_games.json",
        lambda rows: rows.append(
            {
                "_pageID": TOTO_FINAL,
                "_pageName": "משחק:22-08-2021 מכבי תל אביב נגד הפועל ירושלים - גביע הטוטו",
            }
        ),
    )


LONG_CLUB = "הפועל אשדוד"  # volleyball 1985/86: a club no other sample game meets
# T116: 12 official games, more than a page sends at first. Oldest first; the two oldest are cup
# games, so choosing the cup needs games the page did not send.
LONG_CLUB_GAMES = tuple(9303101 + n for n in range(12))


def _long_club_season(data: Path) -> None:
    """Volleyball 1985/86 (T116): `LONG_CLUB_GAMES`, each a 3:0 win with no players: two State Cup
    games, then ten league games."""
    template = helpers.read(data / "raw/cargo/games/v_games/1976-77.json")[0]  # 40218, 3:0
    games = []
    for n, page in enumerate(LONG_CLUB_GAMES):
        date = f"{1985 + (n > 1)}-{n + 11 if n < 2 else n - 1:02d}-05"
        competition = "גביע המדינה" if n < 2 else "ליגת העל"
        games.append(
            {
                **template,
                "Date": date,
                "Season": "1985/86",
                "Competition": competition,
                "Opponent": LONG_CLUB,
                "_pageName": f"כדורעף:{date} מכבי תל אביב נגד {LONG_CLUB} - {competition}",
                "_pageID": page,
            }
        )
    helpers.edit_file(
        data,
        "lookups/v_opponents.json",
        lambda rows: rows.append(
            {
                "OriginalName": LONG_CLUB,
                "CanonicalName": LONG_CLUB,
                "Country": "ישראל",
                "_pageName": f"כדורעף:{LONG_CLUB}",
                "_pageID": 9100004,
            }
        ),
    )
    helpers.add_raw_file(
        data, "games/v_games/1985-86.json", "Volleyball_Games", "volleyball", games, "1985/86"
    )


def _season_page(text: str) -> str:
    return "{{x\n" + text + "\n}}"


# Basketball 1976/77's outside articles (T80): two that read, one that is not a titled link.
SEASON_ARTICLES = (
    "\n|כתבה1=[https://example.com/a?x=1&y=2 סיפור העונה - באתר הלב הצהוב "
    "(ארכיון Wayback Machine)]"
    "\n|כתבה2=[https://example.com/b כתבה בלי שם אתר]"
    "\n|כתבה3=בקרוב"
)

OLD_NAME = "הפועל יהוד"
NEW_NAME = "יהוד החדשה"  # the club of `הפועל יהוד` under its later name
# The club's games under each name (T19), all official football games.
OLD_NAME_GAMES = (8255, 8256, 8261, 8267, 8935)
NEW_NAME_GAMES = (8273, 8953)
DISAGREED = "נאק ברדה"  # two lookup rows with different `CanonicalName`: no group


def add_renames(data: Path) -> None:
    """T11: a club under two names, a club whose lookup rows disagree, a venue under two names.

    - `הפועל יהוד` met in 8255 (1976-10-02) and, as `יהוד החדשה`, in 8273 (1977-02-01), both
      with the striker: his page has one row for the club, called `יהוד החדשה`. T19 gives the
      club five more official games (the lists below), the latest, 8953 (1993), under the new name.
      `הפועל יהוד` is in the raw fixture's IDs already, so it has the lower ID and is `group_id`;
      the new name is a new row with a higher one. (8254 and its names are named by the browser
      specs, so they stay as they are.)
    - `נאק ברדה` (friendly 23837) has two lookup rows with different `CanonicalName`: no group.
    - The ground of 8261 is written `בלומפילד`, the others `אצטדיון בלומפילד`: one group.
    """
    helpers.edit_file(
        data,
        "lookups/f_opponents.json",
        lambda rows: rows.extend(
            [
                {
                    "OriginalName": NEW_NAME,
                    "CanonicalName": "הפועל יהוד",
                    "Country": "ישראל",
                    "_pageName": NEW_NAME,
                    "_pageID": 9100001,
                },
                {
                    "OriginalName": DISAGREED,
                    "CanonicalName": "קבוצה אחרת",
                    "Country": "ישראל",
                    "_pageName": f"{DISAGREED} (שנייה)",
                    "_pageID": 9100002,
                },
            ]
        ),
    )
    helpers.edit_game(data, "football", 8273, Opponent=NEW_NAME)
    # T19: the club has seven official games (see `OLD_NAME_GAMES`, `NEW_NAME_GAMES`): the games
    # of other clubs that no spec names, given to it, so no game is added.
    for page in OLD_NAME_GAMES[1:]:
        helpers.edit_game(data, "football", page, Opponent=OLD_NAME)
    helpers.edit_game(data, "football", 8953, Opponent=NEW_NAME)
    helpers.edit_game(data, "football", 8261, Stadium="בלומפילד")


NOBODY = "אין כזה"  # listed in every squad and known nowhere
NEWCOMER = "חדש"  # listed in the football squad, with a profile and no game yet
# The current squad of each sport (T44), as the wiki lists them. Football: `ספסל` never played
# and `ידידותי` played only a friendly, so neither has a page.
CURRENT_SQUADS = {
    "football": (STRIKER, KEEPER, BENCH, FRIENDLY_SCORER, NEWCOMER, NOBODY),
    "basketball": ("שחקן 2", "שחקן 1", BASKETBALL_ZERO, NOBODY),
    "volleyball": ("א א", "ג ג", NOBODY),
}


def _current_squads(data: Path) -> None:
    hebrew = {"football": "כדורגל", "basketball": "כדורסל", "volleyball": "כדורעף"}
    helpers.add_raw_file(
        data,
        "lookups/current_squads.json",
        "current_squads",
        None,
        [
            {
                "_pageID": 9400000 + n,
                "_pageName": f"תבנית:שחקני סגל נוכחי ב{hebrew[sport]}",
                "wikitext": ", ".join(names),
            }
            for n, (sport, names) in enumerate(CURRENT_SQUADS.items(), start=1)
        ],
    )


def build_sample(target: Path) -> Path:
    """Build the sample in ``target/data`` (a new folder) and return that data folder."""
    data = helpers.copy_fixture(target)
    f = fx.football_row
    b = fx.basketball_row
    v = fx.volleyball_row

    # Football 1976/77, 1993/94, 2021/22.
    helpers.add_players(data, "football", "1976/77", _football_1976())
    helpers.add_players(
        data,
        "football",
        "2021/22",
        [
            # 23838 is a friendly (unofficial): its scorer is not in the squad.
            f(23838, FRIENDLY_SCORER, 1, 1),
            f(23838, FRIENDLY_SCORER, 1, 3, 31, minute=5),
            f(23936, STRIKER, 1, 1, number=9),
            f(23936, BENCH, 1, 2, number=12),  # on the bench only: a number all the same
            *_timeline_game(),
            *[f(LONG_LIST_GAME, name, 1, 1) for name in LONG_LIST_PLAYERS],
        ],
    )
    helpers.edit_game(data, "football", 23837, ResultOpponent=2)  # lost 0:2, two goals to show
    # 1993/94 has a lineup of one line only (a bench player): a season with lines that are not a
    # full lineup, so it is not a known season (T29) and a player skipping it keeps one period.
    helpers.add_players(data, "football", "1993/94", [f(8935, BENCH, 1, 2)])
    helpers.edit_game(data, "football", 23940, Penalties=1, ResultOpt=1)  # won on penalties
    _toto_won_on_penalties(data)
    helpers.edit_game(data, "football", 8963, HomeAway="רדיוס")
    for page in (8958, 8963):
        helpers.edit_game(data, "football", page, CoachMaccabi=SECOND_COACH)
    helpers.edit_game(data, "football", 23838, CoachMaccabi=FRIENDLY_COACH)

    # Basketball: five Maccabi lines of every player in each played official game of 1976/77
    # (the awarded 64608 has none); three overtimes and a number 0 in 2025/26.
    helpers.add_players(
        data,
        "basketball",
        "1976/77",
        [
            _stray_stats(b(page, f"שחקן {n}", 1, points=10 * n), page, n)
            for page in BASKETBALL_1976_GAMES
            for n in range(1, 6)
        ],
    )
    helpers.edit_game(data, "basketball", 55558, **fx.THREE_OVERTIMES)
    helpers.add_players(
        data,
        "basketball",
        "2025/26",
        [
            b(55558, BASKETBALL_ZERO, 1, points=20, number=0),
            b(55558, FOREIGNER, 0, points=5),
            # `שחקן 1` is back after a gap: 2011/12 is a known season (below) he missed
            b(56169, "שחקן 1", 1, points=7, number=11),
        ],
    )
    # 2011/12: one official game with a full Maccabi lineup, so the season is known (T29: a
    # player who skips a known season has a second period); nobody of 1976/77 is in it.
    helpers.add_players(
        data,
        "basketball",
        "2011/12",
        [
            *[b(53934, f"ישן {n}", 1, points=2 * n) for n in range(1, 6)],
            *_wide_basketball_game(),
            *_ranked_basketball_season(data),
        ],
    )
    helpers.add_raw_file(
        data,
        "season_pages/b_season_pages.json",
        "season_pages",
        "basketball",
        [
            helpers.season_page_row(
                "basketball", "1976/77", 5, _season_page("|קפטן=שחקן 1" + SEASON_ARTICLES)
            )
        ],
    )

    # Volleyball: names only in 1976/77; a golden set, points, a captain and staff in 2022/23.
    helpers.edit_game(data, "volleyball", 36517, **fx.GOLDEN_SET)
    helpers.add_players(data, "volleyball", "1976/77", [v(40218, "א א", 1), v(40218, "ב ב", 1)])
    for season in ("1972/73", "1985/86"):  # games with no players, each with its file
        helpers.add_players(data, "volleyball", season, [])
    helpers.add_players(
        data,
        "volleyball",
        "2022/23",
        [v(36517, "א א", 1, 20, number=3), v(36517, "ג ג", 2)],
    )
    helpers.add_raw_file(
        data,
        "season_pages/v_season_pages.json",
        "season_pages",
        "volleyball",
        [
            helpers.season_page_row(
                "volleyball",
                "2022/23",
                5,
                _season_page("|קפטן=א א\n|צוות מקצועי=ב^יושב ראש, ג^מאמן ראשי"),
            )
        ],
    )

    # Profiles: a position, a home player, a naturalized and a foreign player.
    helpers.add_raw_file(
        data,
        "lookups/f_profiles.json",
        "Profiles",
        "football",
        [
            helpers.profile_row(
                KEEPER,
                11,
                MainPosition=1,
                HomePlayer=1,
                FullForeignName="Danny Keeper",
                DoB="1950-03-04",
                DoB__precision=1,
                BornPlaceCity="חיפה",
                BornPlaceCountry="ישראל",
                Height=185,
                PreferFoot=3,
                MainNumber=1,
            ),
            helpers.profile_row(
                STRIKER,
                12,
                MainPosition=4,
                RootedPlayer=1,
                DoB="1960-01-01",
                DoB__precision=3,  # only the year is known
                DoD="2020-02-02",
                DoD__precision=1,
                PreferFoot=2,
                MainNumber=19,  # not what he wears this season
            ),
            helpers.profile_row(NEWCOMER, 14, MainPosition=2, MainNumber=5),
        ],
    )
    helpers.add_raw_file(
        data,
        "lookups/b_profiles.json",
        "Basketball_Players",
        "basketball",
        [helpers.profile_row("כדורסל:שחקן 2", 13, MainPosition=3, ForeignPlayer=1)],
    )

    # Titles only, no games: 1937/38 an official title (a served, empty season), 1942/43 an
    # unofficial one (not a season).
    for season, competition in (("1937/38", "גביע המדינה"), ("1942/43", "גביע לייבו")):
        helpers.add_raw_file(
            data,
            f"achievements/f_achievements/{season.replace('/', '-')}.json",
            "Achievements",
            "football",
            [helpers.entry_row(season, competition, "זכיה")],
            season,
        )

    _old_football_season(data)
    helpers.edit_game(data, "football", 9301004, CoachMaccabi=ONE_GAME_COACH)
    _long_club_season(data)
    _second_tier_and_repeated_cup(data)
    add_renames(data)
    sample_songs.add_songs(data)
    sample_tables.add_tables(data)
    sample_items.add_items(data)
    sample_albums.add_albums(data)
    _current_squads(data)
    sample_venues.add_venue_pages(data)
    sample_library.add_library(data)
    build.build(data)
    return data


# Written beside `data/` by `main`: only a `data/` with it beside may be replaced.
SAMPLE_MARKER = ".maccabipedia-sample"


def main(argv: list[str] | None = None) -> int:
    """`uv run python -m tests.sample <folder>`: build the sample in ``<folder>/data``.

    The browser tests and the dev loop's ``--sample`` serve it. A ``<folder>/data`` left by an
    earlier run is replaced; nothing else in the folder is touched. A ``data/`` without the
    marker an earlier run wrote is not ours: it is refused, never deleted.
    """
    args = sys.argv[1:] if argv is None else argv
    if len(args) != 1:
        print("usage: python -m tests.sample <folder>", file=sys.stderr)
        return 2
    target = Path(args[0])
    # Deletes only what an earlier run made (it left the marker), so `..` can never wipe `data/`;
    # the marker is written before the build, so an interrupted build is replaced next time.
    data, marker = target / "data", target / SAMPLE_MARKER
    if data.exists() and not marker.exists():
        print(f"refusing: {data} was not made by this script (no {SAMPLE_MARKER})", file=sys.stderr)
        return 2
    shutil.rmtree(data, ignore_errors=True)
    target.mkdir(parents=True, exist_ok=True)
    marker.write_text("made by tests/sample.py; its data/ may be replaced\n", encoding="utf-8")
    print(build_sample(target))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
