"""The season squads over the committed slice (T30): the numbers the owner's design shows."""

from collections.abc import Iterator
from typing import Any

import pytest

from maccabipedia.api.schemas import SeasonGames, SquadPlayer
from maccabipedia.api.store.static import StaticStore
from maccabipedia.cli import default_data_dir
from maccabipedia.domain.enums import Sport

SEASONS = [
    (Sport.FOOTBALL, "1976-77"),
    (Sport.FOOTBALL, "1993-94"),
    (Sport.FOOTBALL, "2021-22"),
    (Sport.BASKETBALL, "1976-77"),
    (Sport.BASKETBALL, "2011-12"),
    (Sport.BASKETBALL, "2025-26"),
    (Sport.VOLLEYBALL, "1976-77"),
    (Sport.VOLLEYBALL, "1997-98"),
    (Sport.VOLLEYBALL, "2022-23"),
]


@pytest.fixture(scope="module")
def store() -> Iterator[StaticStore]:
    yield StaticStore.load(default_data_dir())


def season(store: StaticStore, sport: Sport, slug: str) -> SeasonGames:
    found = store.season_games(sport, slug)
    assert found is not None
    return found


def named(page: SeasonGames, name: str) -> SquadPlayer:
    (found,) = [p for p in page.squad.players if name in p.person.name]
    return found


def facts(player: SquadPlayer) -> tuple[Any, ...]:
    return (player.number, player.games, player.scored, player.clean_sheets)


def test_football_2021_22_matches_the_design(store: StaticStore) -> None:
    page = season(store, Sport.FOOTBALL, "2021-22")
    assert facts(named(page, "סטיפה פריצה")) == (9, 46, 17, 0)
    assert named(page, "סטיפה פריצה").top_scorer
    keeper = named(page, "דניאל פרץ")
    assert (keeper.games, keeper.clean_sheets, keeper.position) == (52, 16, "goalkeeper")
    captains = [p.person.name for p in page.squad.players if p.captain]
    assert sorted(captains) == ["דן גלזר", "שרן ייני"]  # the canvas shows only the first
    assert sum(1 for p in page.squad.players if p.top_scorer) == 1


def test_basketball_2025_26_matches_the_design(store: StaticStore) -> None:
    page = season(store, Sport.BASKETBALL, "2025-26")
    sorkin = named(page, "סורקין")
    assert (sorkin.games, sorkin.scored, sorkin.top_scorer) == (77, 1022, True)
    assert facts(named(page, "לונדברג"))[0] == 0  # number 0 is real in basketball
    assert named(page, "אפיאני").position is None  # shown as "ללא עמדה"
    assert named(page, "דיברתולומיאו").captain
    assert [p.person.name for p in page.squad.players if p.captain] == ["ג'ון דיברתולומיאו"]


def test_volleyball_2022_23_matches_the_design(store: StaticStore) -> None:
    page = season(store, Sport.VOLLEYBALL, "2022-23")
    safonov = named(page, "סאפונוב")
    assert (safonov.games, safonov.scored, safonov.top_scorer) == (47, 547, True)
    assert [p.person.name for p in page.squad.players if p.captain] == ["גנדי סוקולוב"]
    assert [(s.name, s.role) for s in page.squad.staff] == [
        ("אסף ליבר", "יושב ראש"),
        ("לואיס גונזלס", "עוזר מאמן"),
        ("עומר יואל", "מאמן כושר"),
        ("אורי לאוני", "סטטיסטיקאי"),
        ("עודד שינטוף", "מנהל קבוצה"),
    ]
    assert not page.squad.lineups_partial


@pytest.mark.parametrize(("sport", "slug"), SEASONS)
def test_the_squad_is_in_the_owners_order_and_has_no_stand_ins(
    store: StaticStore, sport: Sport, slug: str
) -> None:
    page = season(store, sport, slug)
    assert not [p for p in page.squad.players if p.person.placeholder]
    keys = [
        (
            _POSITION_ORDER[p.position] if p.position else 99,
            -p.games,
            -(p.scored if p.scored is not None else -1),
            p.person.name,
        )
        for p in page.squad.players
    ]
    assert keys == sorted(keys)
    assert all(c.first_game <= c.last_game for c in page.squad.coaches)
    firsts = [c.first_game for c in page.squad.coaches]
    assert firsts == sorted(firsts)


_POSITION_ORDER = {
    name: index
    for index, name in enumerate(
        [
            "goalkeeper",
            "defender",
            "midfielder",
            "attacker",
            "guard",
            "forward",
            "center",
            "libero",
            "outside_hitter",
            "setter",
            "middle_blocker",
            "opposite",
        ]
    )
}


@pytest.mark.parametrize(
    ("sport", "slug"),
    [
        (Sport.FOOTBALL, "2021-22"),
        (Sport.BASKETBALL, "2025-26"),
        (Sport.VOLLEYBALL, "2022-23"),
        (Sport.FOOTBALL, "1993-94"),
        (Sport.FOOTBALL, "1976-77"),
    ],
)
def test_the_coaches_records_add_up_to_the_heros(
    store: StaticStore, sport: Sport, slug: str
) -> None:
    page = season(store, sport, slug)
    total = [sum(getattr(c, name) for c in page.squad.coaches) for name in ("games", "wins")]
    assert total == [page.record.games, page.record.wins]
    assert sum(c.draws for c in page.squad.coaches) == page.record.draws
    assert sum(c.losses for c in page.squad.coaches) == page.record.losses


def test_football_2021_22_coaches_in_date_order(store: StaticStore) -> None:
    coaches = season(store, Sport.FOOTBALL, "2021-22").squad.coaches
    assert [(c.person.name, c.games, c.wins, c.draws, c.losses) for c in coaches] == [
        ("פטריק ואן לוון", 18, 8, 4, 6),
        ("ברק יצחקי", 9, 5, 3, 1),
        ("מלאדן קרסטאיץ'", 30, 18, 7, 5),
    ]
    assert str(coaches[0].first_game) == "2021-07-22" and str(coaches[0].last_game) == "2021-10-25"


@pytest.mark.parametrize(("slug", "credited"), [("2021-22", 18), ("1976-77", 15), ("1993-94", 21)])
def test_clean_sheets_of_the_goalkeepers_add_up_to_the_heros(
    store: StaticStore, slug: str, credited: int
) -> None:
    page = season(store, Sport.FOOTBALL, slug)
    assert sum(p.clean_sheets for p in page.squad.players) == credited == page.record.clean_sheets
    if slug == "2021-22":  # 16 for the starter, 2 for the other keeper
        assert sorted(p.clean_sheets for p in page.squad.players)[-2:] == [2, 16]


def test_old_football_season_1976_77_has_complete_lineups_and_many_unknown_numbers(
    store: StaticStore,
) -> None:
    page = season(store, Sport.FOOTBALL, "1976-77")
    assert not page.squad.lineups_partial
    assert page.squad.staff == [] and page.squad.coaches[0].games == page.record.games
    assert sum(p.number is None for p in page.squad.players) > 0
    assert sum(1 for p in page.squad.players if p.top_scorer) >= 1


def test_basketball_1976_77_has_points_and_games_without_a_lineup_are_awarded(
    store: StaticStore,
) -> None:
    page = season(store, Sport.BASKETBALL, "1976-77")
    assert all(p.scored is not None for p in page.squad.players)
    assert not page.squad.lineups_partial  # the two games with no lineup were awarded
    assert [p.person.name for p in page.squad.players if p.captain] == ["טל ברודי"]


def test_volleyball_seasons_without_points_show_games_and_a_partial_lineup(
    store: StaticStore,
) -> None:
    for slug, players, with_number in (("1976-77", 11, 3), ("1997-98", 12, 8)):
        page = season(store, Sport.VOLLEYBALL, slug)
        assert len(page.squad.players) == players
        assert sum(p.number is not None for p in page.squad.players) == with_number
        assert all(p.scored is None for p in page.squad.players)  # games only
        assert not any(p.top_scorer for p in page.squad.players)
        assert page.squad.lineups_partial
    old = season(store, Sport.VOLLEYBALL, "1976-77")
    assert sum(p.position is None for p in old.squad.players) == 9  # most "ללא עמדה"
    assert [(s.name, s.role) for s in old.squad.staff] == [("יצחק (איז'ו) המאירי", "יושב ראש")]


def test_basketball_2011_12_is_partial_and_football_1993_94_has_two_captains(
    store: StaticStore,
) -> None:
    assert season(store, Sport.BASKETBALL, "2011-12").squad.lineups_partial
    page = season(store, Sport.FOOTBALL, "1993-94")
    assert sorted(p.person.name for p in page.squad.players if p.captain) == [
        "אלי דריקס",
        "ניר קלינגר",
    ]


def test_the_largest_season_answer_stays_small(store: StaticStore) -> None:
    sizes = [len(season(store, sport, slug).model_dump_json()) for sport, slug in SEASONS]
    assert max(sizes) < 60_000
