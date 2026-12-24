"""The season squads over the sample (T30): the numbers the owner's design shows.

Every number is worked out by hand from the raw fixture rows and the sample's additions
(``tests/sample.py``); the rules over the committed data are in ``tests/test_real_data.py``.
"""

from datetime import date
from typing import Any

import pytest

from maccabipedia.api.schemas import SeasonGames, SquadPlayer
from maccabipedia.api.store.static import StaticStore
from maccabipedia.domain.enums import Sport
from tests.sample import SECOND_COACH


def season(store: StaticStore, sport: Sport, slug: str) -> SeasonGames:
    found = store.season_games(sport, slug)
    assert found is not None
    return found


def facts(player: SquadPlayer) -> tuple[Any, ...]:
    return (player.person.name, player.number, player.position, player.games, player.scored)


def test_football_1976_77_squad(sample_store: StaticStore) -> None:
    page = season(sample_store, Sport.FOOTBALL, "1976-77")
    # The stand-in `לא ידוע` (a lineup line of 8254) and the opponent's players are not here;
    # the owner's order puts the goalkeeper first.
    assert [facts(p) for p in page.squad.players] == [
        # starts 8254 and 8273; the clean sheet is 8273 (2:0), not 8254 (4:2)
        ("שוער", 1, "goalkeeper", 2, 0),
        # 8254: goals at 10, 20 and 60 (the opponent's own goal is nobody's) = 3, 8255: 1,
        # 8273: 2 -> 6 in 3 games
        ("חלוץ", 9, "attacker", 3, 6),
    ]
    keeper, striker = page.squad.players
    assert (keeper.clean_sheets, striker.clean_sheets) == (1, 0)
    assert (keeper.home_player, keeper.naturalized, keeper.foreign) == (True, False, False)
    assert (striker.home_player, striker.naturalized, striker.foreign) == (False, True, False)
    assert (keeper.top_scorer, striker.top_scorer) == (False, True)
    assert not any(p.captain for p in page.squad.players)
    assert page.squad.staff == []


def test_football_2021_22_leaves_out_the_friendly(sample_store: StaticStore) -> None:
    page = season(sample_store, Sport.FOOTBALL, "2021-22")
    # `ידידותי` scored in the friendly 23838 (unofficial); only 23936's lineup is counted.
    assert [facts(p) for p in page.squad.players] == [("חלוץ", 9, "attacker", 1, 0)]
    assert not page.squad.players[0].top_scorer  # the best has 0 goals
    assert page.squad.coaches[0].games == 2  # 23936 and 23940, not the two friendlies


def test_football_1993_94_has_only_a_bench_line(sample_store: StaticStore) -> None:
    page = season(sample_store, Sport.FOOTBALL, "1993-94")
    # 8935 lists one player on the bench: in the squad with 0 games, and never on the pitch
    assert [facts(p) for p in page.squad.players] == [("ספסל", None, None, 0, 0)]
    assert not page.squad.players[0].person.has_page


def test_basketball_1976_77_squad(sample_store: StaticStore) -> None:
    page = season(sample_store, Sport.BASKETBALL, "1976-77")
    # Five Maccabi lines in each of the 5 played official games: player n scores 10 * n in each
    # (50 * n in all), so 50, 100, 150, 200, 250 in 5 games. 64608 was awarded, 9000011/2 are
    # unofficial. `שחקן 2` has a profile (forward), so he comes first; then by points.
    assert [facts(p) for p in page.squad.players] == [
        ("שחקן 2", None, "forward", 5, 100),
        ("שחקן 5", None, None, 5, 250),
        ("שחקן 4", None, None, 5, 200),
        ("שחקן 3", None, None, 5, 150),
        ("שחקן 1", None, None, 5, 50),
    ]
    assert [p.person.name for p in page.squad.players if p.top_scorer] == ["שחקן 5"]
    assert [p.person.name for p in page.squad.players if p.captain] == ["שחקן 1"]  # season page
    assert [p.person.name for p in page.squad.players if p.foreign] == ["שחקן 2"]
    assert all(p.scored is not None for p in page.squad.players)


def test_basketball_2025_26_squad(sample_store: StaticStore) -> None:
    page = season(sample_store, Sport.BASKETBALL, "2025-26")
    # 55558 (three overtimes): one Maccabi line, number 0 (real in basketball), 20 points, no
    # profile; the opponent's line is not in the squad. 56169: `שחקן 1`, number 11, 7 points.
    assert [facts(p) for p in page.squad.players] == [
        ("אפס", 0, None, 1, 20),
        ("שחקן 1", 11, None, 1, 7),
    ]
    assert page.squad.players[0].top_scorer and not page.squad.players[1].top_scorer
    assert not any(p.captain for p in page.squad.players)


def test_volleyball_1976_77_has_names_only(sample_store: StaticStore) -> None:
    page = season(sample_store, Sport.VOLLEYBALL, "1976-77")
    # 40218 lists two Maccabi players with no points and no numbers: games only.
    assert [facts(p) for p in page.squad.players] == [
        ("א א", None, None, 1, None),
        ("ב ב", None, None, 1, None),
    ]
    assert not any(p.top_scorer for p in page.squad.players)
    # `א א` is the captain of 2022/23 only: a season gets its own captains
    assert not any(p.captain for p in page.squad.players)
    assert page.squad.staff == []


def test_volleyball_2022_23_squad_and_staff(sample_store: StaticStore) -> None:
    page = season(sample_store, Sport.VOLLEYBALL, "2022-23")
    # 36517: `א א` number 3 with 20 points; `ג ג` is the opponent's.
    assert [facts(p) for p in page.squad.players] == [("א א", 3, None, 1, 20)]
    assert [p.person.name for p in page.squad.players if p.captain] == ["א א"]
    assert page.squad.players[0].top_scorer
    # The page names `ב` (chair) and `ג` (head coach): the head coach comes from the games.
    assert [(s.name, s.role) for s in page.squad.staff] == [("ב", "יושב ראש")]


@pytest.mark.parametrize(
    ("sport", "slug", "expected"),
    [
        # גרונדמן: 8254 W, 8255 D, 8256 W, 8261 D, 8267 W, 8273 W (9000001-3 name no coach)
        (
            Sport.FOOTBALL,
            "1976-77",
            [("יעקב גרונדמן", date(1976, 9, 18), date(1977, 2, 1), 6, 4, 2, 0)],
        ),
        # The sample names a second coach for 8958 (1:1, lost on penalties) and 8963 (2:1).
        (
            Sport.FOOTBALL,
            "1993-94",
            [
                ("אברהם גרנט", date(1993, 9, 11), date(1993, 12, 25), 2, 1, 0, 1),
                (SECOND_COACH, date(1994, 1, 18), date(1994, 2, 19), 2, 1, 0, 1),
            ],
        ),
        # 55558 W (105:103), 56169 L, 56168 L, 57800 W
        (
            Sport.BASKETBALL,
            "2025-26",
            [("עודד קטש", date(2025, 12, 16), date(2026, 2, 1), 4, 2, 0, 2)],
        ),
        # 36517 W, 36521 L, 36526 L, 36545 W
        (
            Sport.VOLLEYBALL,
            "2022-23",
            [("גל גלילי", date(2023, 2, 7), date(2023, 4, 19), 4, 2, 0, 2)],
        ),
    ],
)
def test_the_coaches_in_date_order_with_their_records(
    sample_store: StaticStore, sport: Sport, slug: str, expected: list[tuple[Any, ...]]
) -> None:
    coaches = season(sample_store, sport, slug).squad.coaches
    got = [
        (c.person.name, c.first_game, c.last_game, c.games, c.wins, c.draws, c.losses)
        for c in coaches
    ]
    assert got == expected


@pytest.mark.parametrize(
    ("sport", "slug", "partial"),
    [
        # A game with a score and fewer Maccabi lines than a team fields makes it partial.
        (Sport.FOOTBALL, "1976-77", True),  # 8256 has a score and no lineup
        (Sport.FOOTBALL, "1937-38", False),  # no games
        (Sport.BASKETBALL, "1976-77", False),  # 5 lines in each played official game; 64608 awarded
        (Sport.BASKETBALL, "2025-26", True),  # 55558 has 1 line, the others none
        (Sport.VOLLEYBALL, "1976-77", True),  # 40218 has 2 lines of 6
        (Sport.VOLLEYBALL, "2022-23", True),  # 36517 has 1 line
    ],
)
def test_partial_lineups(sample_store: StaticStore, sport: Sport, slug: str, partial: bool) -> None:
    assert season(sample_store, sport, slug).squad.lineups_partial is partial
