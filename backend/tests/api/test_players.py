"""The players portal over the sample (T44). Numbers are worked out by hand from the raw fixture
rows and the sample's additions; "every number equals the player page" is checked over the whole
wiki in ``tests/test_real_data.py``."""

from datetime import date

import pytest

from maccabipedia.api.pages import players
from maccabipedia.api.pages.players import PlayerFilter, SportPlayers, build_squad
from maccabipedia.api.parts.facts import Refs
from maccabipedia.api.schemas.leaders import LeaderKindName
from maccabipedia.api.schemas.players import PlayerLeaders, PlayerRow
from maccabipedia.api.store.store import Store
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.leaders import LeaderStatName
from maccabipedia.domain.models import Competition, Official, Person, Season
from maccabipedia.text.names import search_text
from tests.api.facts import facts_of
from tests.dataset.helpers import make_game
from tests.sample import (
    BENCH,
    FRIENDLY_SCORER,
    KEEPER,
    LONG_LIST_PLAYERS,
    NEWCOMER,
    NOBODY,
    STRIKER,
)


def rows(store: Store, sport: Sport) -> dict[str, PlayerRow]:
    return {row.name: row for row in store.player_list(sport).players}


def top(
    found: PlayerLeaders, stat: LeaderStatName, kind: LeaderKindName
) -> list[tuple[str, float, bool]]:
    names = {person.id: person.name for person in found.people}
    lists = {each.stat: each for each in found.lists}
    one = next(each for each in lists[stat].kinds if each.kind == kind)
    return [(names[row.person_id], row.value, row.partial) for row in one.rows]


def test_the_list_holds_exactly_who_has_a_page_most_games_first(sample_store: Store) -> None:
    players = sample_store.player_list(Sport.FOOTBALL).players
    assert all(sample_store.player(row.id) is not None for row in players)
    assert not {BENCH, FRIENDLY_SCORER, NEWCOMER, NOBODY, "לא ידוע"} & {r.name for r in players}
    # `ותיק א` and the striker have 4 games each: by name. Then the two of 2 games, then the 33
    # substitutes of one game.
    assert [(row.name, row.games) for row in players[:4]] == [
        ("ותיק א", 4),
        (STRIKER, 4),
        ("ותיק ב", 2),
        (KEEPER, 2),
    ]


def test_a_row_says_what_the_player_page_says(sample_store: Store) -> None:
    football = rows(sample_store, Sport.FOOTBALL)
    striker = football[STRIKER]
    # 8254 (3 goals), 8255 (1), 8273 (2) and 23936, whose goals are not known: a floor
    assert (striker.games, striker.scored, striker.scored_partial) == (4, 6, True)
    assert (striker.seasons, striker.decades, striker.position) == (2, [1970, 2020], "attacker")
    assert [(s.first_year, s.last_year, s.current) for s in striker.spells] == [(1976, 2021, True)]
    # goals known in neither of his games: unknown, never 0, and nothing to mark
    assert (football["ותיק ב"].scored, football["ותיק ב"].scored_partial) == (None, False)
    assert football[KEEPER].search == "שוער danny keeper"
    assert football[KEEPER].last_game == date(1977, 2, 1)
    # `שחקן 1` left after 1976/77, missed 2011/12 and came back in 2025/26
    back = rows(sample_store, Sport.BASKETBALL)["שחקן 1"]
    assert [(s.first_year, s.last_year, s.current) for s in back.spells] == [
        (1976, 1977, False),
        (2026, 2026, True),
    ]


def test_the_squad_keeps_every_listed_name_by_position_then_number(
    sample_store: Store,
) -> None:
    squad = sample_store.current_squad(Sport.FOOTBALL)
    assert squad.season.slug == "2021-22"  # the newest listed
    # goalkeeper, defender, attacker, then the three with no position in the list's order
    assert [(m.name, m.number, m.position, m.player_id is not None) for m in squad.players] == [
        (KEEPER, 1, "goalkeeper", True),
        (NEWCOMER, 5, "defender", False),  # no game yet: the profile's number
        (STRIKER, 9, "attacker", True),  # worn this season; his profile says 19
        (BENCH, 12, None, False),  # never on the pitch: the number he was listed with
        (FRIENDLY_SCORER, None, None, False),  # a friendly only
        (NOBODY, None, None, False),
    ]
    keeper, newcomer = squad.players[:2]
    assert (keeper.birth_date, keeper.height_cm, keeper.origin) == ("1950-03-04", 185, "home")
    assert (newcomer.birth_date, newcomer.height_cm) == (None, None)


def test_basketball_numbers_are_the_newest_seasons_and_0_is_a_number(
    sample_store: Store,
) -> None:
    squad = sample_store.current_squad(Sport.BASKETBALL)
    assert squad.season.slug == "2025-26"
    # `שחקן 2` (a forward) did not play in 2025/26: no number; then by number among the unknown
    # positions: `אפס` 0, `שחקן 1` 11
    assert [(m.name, m.number) for m in squad.players] == [
        ("שחקן 2", None),
        ("אפס", 0),
        ("שחקן 1", 11),
        (NOBODY, None),
    ]
    assert squad.coach is not None and squad.coach.name == "עודד קטש"


def test_leaders_are_the_first_seven_with_the_number_of_all(sample_store: Store) -> None:
    found = sample_store.player_leaders(Sport.FOOTBALL)
    assert [each.stat for each in found.lists] == ["goals", "appearances", "assists", "yellow"]
    assert all(
        [k.kind for k in each.kinds] == ["all", "league", "cup", "international"]
        for each in found.lists
    )
    assert top(found, "goals", "all") == [(STRIKER, 6, True), ("ותיק א", 3, True)]
    assert top(found, "goals", "league") == [(STRIKER, 4, False), ("ותיק א", 3, True)]
    assert top(found, "goals", "international") == []
    appearances = found.lists[1].kinds[0]
    assert (appearances.count, len(appearances.rows)) == (37, 7)
    # a tie in points goes by more games, then name; a partial sum is marked
    basketball = sample_store.player_leaders(Sport.BASKETBALL)
    assert top(basketball, "points", "all")[:2] == [("שחקן 5", 250, False), ("שחקן 4", 200, False)]
    assert ("שחקן 1", 50, True) in top(basketball, "points", "all")
    assert [each.stat for each in basketball.lists] == [
        "points",
        "appearances",
        "assists",
        "rebounds",
    ]
    assert top(basketball, "assists", "all")[2] == ("ישן 1", 28, True)  # 53934 has points only
    assert top(basketball, "assists", "league")[2] == ("ישן 1", 28, False)


def test_a_full_list_has_everyone_and_only_the_sports_own_stats(sample_store: Store) -> None:
    full = sample_store.player_leaders_full(Sport.FOOTBALL, "all", "appearances")
    assert full is not None
    assert (full.count, len(full.rows), len(full.people)) == (37, 37, 37)
    assert sample_store.player_leaders_full(Sport.FOOTBALL, "all", "points") is None
    assert sample_store.player_leaders_full(Sport.BASKETBALL, "all", "blocks") is None
    empty = sample_store.player_leaders_full(Sport.VOLLEYBALL, "cup", "points")
    assert empty is not None and (empty.count, empty.rows) == (0, [])


def test_the_most_titled_have_every_official_title_of_a_season_they_played_in(
    sample_store: Store,
) -> None:
    found = sample_store.player_titles(Sport.FOOTBALL, everyone=False)
    # 1976/77 is a league and a State Cup: the striker and the keeper. 2021/22 is a tote cup: the
    # striker and the 33 substitutes, one game each, by name.
    assert found.count == 35
    assert found.cups == ["plate", "state_cup", "other"]
    assert [(p.name, p.titles) for p in found.players] == [
        (STRIKER, 3),
        (KEEPER, 2),
        *((f"מחליף 0{number}", 1) for number in range(1, 4)),
    ]
    striker = found.players[0]
    assert [(c.cup, c.count) for c in striker.cups] == [
        ("plate", 1),
        ("state_cup", 1),
        ("other", 1),
    ]
    assert (striker.first_year, striker.last_year, striker.current) == (1976, 2021, True)
    everyone = sample_store.player_titles(Sport.FOOTBALL, everyone=True)
    assert (everyone.count, len(everyone.players)) == (35, 35)
    assert everyone.players[:5] == found.players


def test_a_promotion_is_on_the_player_page_and_not_among_the_most_titled(
    sample_store: Store,
) -> None:
    everyone = sample_store.player_titles(Sport.VOLLEYBALL, everyone=True).players
    assert [(p.name, p.titles) for p in everyone] == [("א א", 1)]
    promoted = rows(sample_store, Sport.VOLLEYBALL)["עולה"]
    page = sample_store.player(promoted.id)
    assert page is not None and [group.title for group in page.titles] == ["promotion"]


def test_a_row_has_what_the_filters_of_the_lists_read(sample_store: Store) -> None:
    football = rows(sample_store, Sport.FOOTBALL)
    striker, keeper = football[STRIKER], football[KEEPER]
    assert (striker.origin, keeper.origin, football["ותיק א"].origin) == (
        "naturalized",
        "home",
        None,
    )
    assert (striker.in_squad, football["ותיק א"].in_squad) == (True, False)
    assert (striker.titles, [(c.cup, c.count) for c in striker.cups]) == (
        3,
        [("plate", 1), ("state_cup", 1), ("other", 1)],
    )
    # the striker: two player songs, 12 stickers, 30 photos; the keeper: 3 stickers, and he coached
    assert (striker.on_site, keeper.on_site) == (
        ["song", "stickers", "photos"],
        ["stickers", "coach"],
    )
    assert rows(sample_store, Sport.BASKETBALL)["שחקן 2"].origin == "foreign"
    members = {m.name: m for m in sample_store.current_squad(Sport.FOOTBALL).players}
    assert [(members[n].games, members[n].origin) for n in (STRIKER, KEEPER, BENCH, NOBODY)] == [
        (4, "naturalized"),
        (2, "home"),
        (0, None),
        (0, None),
    ]


@pytest.mark.parametrize(
    ("chosen", "names"),
    [
        (PlayerFilter(origin="home"), [KEEPER]),
        (PlayerFilter(origin="naturalized"), [STRIKER]),
        (PlayerFilter(origin="foreign"), []),
        (PlayerFilter(position="attacker"), [STRIKER]),
        (PlayerFilter(when="now"), [STRIKER, KEEPER]),
        (PlayerFilter(when="now", position="goalkeeper"), [KEEPER]),
        (PlayerFilter(when="2020", position="none"), list(LONG_LIST_PLAYERS)),
        (PlayerFilter(when="1940"), ["ותיק א", "ותיק ב"]),
    ],
)
def test_the_leaders_list_who_the_filter_leaves(
    sample_store: Store, chosen: PlayerFilter, names: list[str]
) -> None:
    full = sample_store.player_leaders_full(Sport.FOOTBALL, "all", "appearances", chosen)
    assert full is not None
    people = {person.id: person.name for person in full.people}
    assert [people[row.person_id] for row in full.rows] == names
    assert full.count == len(names)


def test_a_filter_keeps_the_numbers_of_all_time_and_never_says_a_stat_is_gone(
    sample_store: Store,
) -> None:
    found = sample_store.player_leaders(Sport.FOOTBALL, PlayerFilter(when="1970"))
    # the striker's 6 goals are those of all his seasons, the 2020s too
    assert top(found, "goals", "all") == [(STRIKER, 6, True)]
    assert found.decades == [2020, 1970, 1940]
    nobody = sample_store.player_leaders(Sport.FOOTBALL, PlayerFilter(origin="foreign"))
    kinds = {k.kind: k for k in nobody.lists[0].kinds}
    assert (kinds["all"].count, kinds["all"].rows, kinds["all"].recorded) == (0, [], True)
    assert kinds["international"].recorded is False and kinds["all"].least is None


def test_an_average_asks_for_the_least_games_and_has_no_appearances(
    sample_store: Store,
) -> None:
    found = sample_store.player_leaders(Sport.FOOTBALL, per_game=True)
    assert [each.stat for each in found.lists] == ["goals", "assists", "yellow"]
    assert [(k.kind, k.least, k.count) for k in found.lists[0].kinds] == [
        ("all", 50, 0),  # nobody of the sample has 50 games
        ("league", 50, 0),
        ("cup", 10, 0),
        ("international", 10, 0),
    ]
    assert found.lists[0].kinds[0].recorded
    volleyball = sample_store.player_leaders(Sport.VOLLEYBALL, per_game=True)
    assert [k.least for k in volleyball.lists[0].kinds] == [20, 20, 10, 10]
    assert (
        sample_store.player_leaders_full(Sport.FOOTBALL, "all", "appearances", per_game=True)
        is None
    )


@pytest.mark.parametrize(
    ("least", "expected"),
    [
        # The striker: 6 goals in the 3 games of his 4 whose goals are known. `ותיק א`: 3 stored
        # goals, 2 of them in the 2 games (of 4) whose goals are known: 2 / 2, never 3 / 2.
        (2, [(STRIKER, 2.0, True), ("ותיק א", 1.0, True)]),
        (3, [(STRIKER, 2.0, True)]),
    ],
)
def test_an_average_is_over_the_games_the_stat_is_known_in(
    sample_store: Store,
    monkeypatch: pytest.MonkeyPatch,
    least: int,
    expected: list[tuple[str, float, bool]],
) -> None:
    monkeypatch.setattr(players, "LEAST_GAMES", dict.fromkeys(Sport, least))
    found = sample_store.player_leaders(Sport.FOOTBALL, per_game=True)
    assert top(found, "goals", "all") == expected


def test_the_search_text_is_the_keys_of_the_names_given_each_once() -> None:
    assert search_text("Dan", None, "", 'ד"ן', "dan") == "dan דן"


def test_the_coach_of_a_friendly_is_not_the_current_coach() -> None:
    def competition(cid: int, official: bool) -> Competition:
        return Competition(
            id=cid,
            name=str(cid),
            current_name=None,
            is_league=False,
            is_cup=False,
            is_international=False,
            is_official=official,
            is_second_tier=False,
            shelf_rank=None,
            group_id=cid,
        )

    refs = Refs({}, {}, {1: competition(1, True), 2: competition(2, False)}, {})
    games = [
        make_game(id=1, competition_id=1, played_on="2021-08-01"),
        make_game(id=2, competition_id=2, played_on="2021-09-01"),  # a later friendly
    ]
    officials = {
        game: [Official(game_id=game, person_id=game, role="head_coach", side="maccabi")]
        for game in (1, 2)
    }
    people = {n: Person(id=n, name=f"מאמן {n}") for n in (1, 2)}
    facts = facts_of(
        refs=refs,
        games=games,
        officials=officials,
        people=people,
        seasons=[Season(id=1, label="2021/22", start_year=2021)],
    )
    found = build_squad(SportPlayers(facts, {}, frozenset(), [], []))
    assert found.coach is not None and found.coach.id == 1
