"""The sample: the raw fixture plus a few rows, built by the normal pipeline (T37).

Tests pin facts here, never in ``data/``. The raw fixture on disk (48 games, 9 seasons) stays
as it is; this file adds what the contract and squad tests need, in code. Every number the tests
expect is worked out by hand from the rows below and the raw fixture rows, in a comment.

Page IDs are the raw fixture's: football 1976/77 8254 (4:2) 8255 (1:1) 8273 (2:0 cup); 1993/94
8958 8963; 2021/22 23838 (friendly) 23936 23940; basketball 1976/77 52229 58323 52232 64595
64219 (played, official) 64608 (awarded); 2025/26 55558; volleyball 1976/77 40218; 2022/23 36517.
"""

import shutil
import sys
from pathlib import Path

from maccabipedia.dataset import build
from tests import sample_songs
from tests.dataset import helpers
from tests.dataset.fixtures import boxscores as fx

KEEPER = "שוער"
STRIKER = "חלוץ"
STAND_IN = "לא ידוע"
FOREIGNER = "זר"  # the opponent's player in football 8254 and 8255, and in basketball 55558
FRIENDLY_SCORER = "ידידותי"
SECOND_COACH = "מאמן שני"
BASKETBALL_ZERO = "אפס"  # number 0, no profile
BENCH = "ספסל"  # listed on the bench of football 8935 (1993/94) and never on the pitch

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


def _season_page(text: str) -> str:
    return "{{x\n" + text + "\n}}"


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
        ],
    )
    # 1993/94 has a lineup of one line only (a bench player): a season with lines that are not a
    # full lineup, so it is not a known season (T29) and a player skipping it keeps one period.
    helpers.add_players(data, "football", "1993/94", [f(8935, BENCH, 1, 2)])
    helpers.edit_game(data, "football", 23940, Penalties=1, ResultOpt=1)  # won on penalties
    helpers.edit_game(data, "football", 8963, HomeAway="רדיוס")
    for page in (8958, 8963):
        helpers.edit_game(data, "football", page, CoachMaccabi=SECOND_COACH)

    # Basketball: five Maccabi lines of every player in each played official game of 1976/77
    # (the awarded 64608 has none); three overtimes and a number 0 in 2025/26.
    helpers.add_players(
        data,
        "basketball",
        "1976/77",
        [
            b(page, f"שחקן {n}", 1, points=10 * n)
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
        [b(53934, f"ישן {n}", 1, points=2 * n) for n in range(1, 6)],
    )
    helpers.add_raw_file(
        data,
        "season_pages/b_season_pages.json",
        "season_pages",
        "basketball",
        [helpers.season_page_row("basketball", "1976/77", 5, _season_page("|קפטן=שחקן 1"))],
    )

    # Volleyball: names only in 1976/77; a golden set, points, a captain and staff in 2022/23.
    helpers.edit_game(data, "volleyball", 36517, **fx.GOLDEN_SET)
    helpers.add_players(data, "volleyball", "1976/77", [v(40218, "א א", 1), v(40218, "ב ב", 1)])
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
            ),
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

    sample_songs.add_songs(data)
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
