"""`domain/moments.py` (T92): which games are a player's high points.

Careers are hand-made: game number ``n`` (from 1) is played ``n`` days into 2000, is a league game
against an ordinary club with no score, and he has 0 points in it, unless a test says otherwise.
"""

from datetime import date, timedelta
from typing import Any

from maccabipedia.domain.appearances import Appearance
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Competition, Game, Team
from maccabipedia.domain.moments import Moment, MomentKind, career_moments
from tests.dataset.helpers import appearance, make_game

LEAGUE, STATE_CUP, ABROAD, TOTO, SECOND = 1, 2, 3, 4, 5
CLUB, HAPOEL = 1, 2


def competition(
    id: int, name: str, *, league: bool = False, abroad: bool = False, second: bool = False
) -> Competition:
    return Competition(
        id=id,
        name=name,
        current_name=None,
        is_league=league,
        is_cup=not league,
        is_international=abroad,
        is_official=True,
        is_second_tier=second,
        shelf_rank=id,
        group_id=id,
    )


COMPETITIONS = {
    c.id: c
    for c in (
        competition(LEAGUE, "ליגה", league=True),
        competition(STATE_CUP, "גביע המדינה"),
        competition(ABROAD, "גביע אירופה", abroad=True),
        competition(TOTO, "גביע הטוטו"),
        competition(SECOND, "ליגה שנייה", league=True, second=True),
    )
}
TEAMS = {
    id: Team(id=id, name=name, country=None, wiki_group=None, group_id=id, group_name=name)
    for id, name in ((CLUB, "יריבה"), (HAPOEL, "הפועל תל אביב"))
}


def career(
    games: int,
    changed: dict[int, dict[str, Any]] | None = None,
    did: dict[int, dict[str, Any]] | None = None,
) -> list[tuple[Game, Appearance]]:
    """``changed``: game number -> fields of the game; ``did``: -> fields of his appearance."""
    played = []
    for n in range(1, games + 1):
        fields: dict[str, Any] = {
            "id": n,
            "played_on": (date(2000, 1, 1) + timedelta(days=n)).isoformat(),
            "competition_id": LEAGUE,
            "opponent_id": CLUB,
        }
        fields.update((changed or {}).get(n, {}))
        his: dict[str, Any] = {"points": 0, **(did or {}).get(n, {})}
        played.append((make_game(**fields), appearance(**his)))
    return played


def goals(n: int) -> dict[str, int]:
    return {"goals": n, "points": n}


def title(competition_id: int = LEAGUE) -> dict[str, Any]:
    return {"competition_id": competition_id, "won_title": True}


def stops(
    played: list[tuple[Game, Appearance]],
    sport: Sport = Sport.FOOTBALL,
    goalkeeper: bool = False,
) -> list[Moment]:
    return career_moments(sport, played, COMPETITIONS, TEAMS, goalkeeper)


def told(found: list[Moment]) -> list[tuple[int, list[str]]]:
    """(game number, the kinds of its events)."""
    return [(s.game_number, [e.kind.value for e in s.events]) for s in found]


def test_debut_last_first_goal_and_best_are_the_four_in_date_order() -> None:
    # 20 games: a goal in game 3, two more in games 7 and 9 (2 each). The record is 2, first in 7,
    # and one other game like it. The derby in game 5 finds no place.
    played = career(20, {5: {"opponent_id": HAPOEL}}, {3: goals(1), 7: goals(2), 9: goals(2)})
    found = stops(played)
    assert told(found) == [(1, ["debut"]), (3, ["first_goal"]), (7, ["best"]), (20, ["last"])]
    best = found[2]
    assert (best.events[0].number, best.scored, best.more_like_best) == (2, 2, 1)
    assert not best.best_partial
    assert [s.more_like_best for s in found if s is not best] == [0, 0, 0]


def test_games_that_are_one_stop_join_in_the_order_of_the_words() -> None:
    # Two goals in the debut: it is the first goal and the record too. The free places go to the
    # title (9), then the derby (5).
    played = career(20, {5: {"opponent_id": HAPOEL}, 9: title()}, {1: goals(2)})
    found = stops(played)
    assert told(found) == [
        (1, ["debut", "first_goal", "best"]),
        (5, ["derby"]),
        (9, ["title"]),
        (20, ["last"]),
    ]
    # the record in the last game: after `best`, before `last`
    assert told(stops(career(5, did={5: goals(2)})))[-1] == (5, ["first_goal", "best", "last"])


def test_the_first_goal_needs_the_goals_of_every_earlier_game() -> None:
    unknown = {"goals_known": False, "points": None}
    played = career(20, did={2: unknown, 3: goals(1)})
    assert "first_goal" not in str(told(stops(played)))
    # a goal in the game whose goals are not all known still counts
    played = career(20, did={3: {"goals": 1, **unknown}})
    assert (3, ["first_goal"]) in told(stops(played))


def test_a_goalkeeper_has_his_first_clean_sheet_instead() -> None:
    lost = {"score_maccabi": 0, "score_opponent": 1}
    clean = {"score_maccabi": 1, "score_opponent": 0}
    played = career(20, {1: lost, 2: lost, 3: clean}, {3: {"clean_sheet": True, **goals(1)}})
    found = stops(played, goalkeeper=True)
    assert (3, ["first_clean_sheet"]) in told(found)
    assert "first_goal" not in str(told(found))
    # the same games of a man who is not a goalkeeper: his goal
    assert (3, ["first_goal"]) in told(stops(played))
    # an earlier game with no score, or with no word on who started: it may not be the first
    no_score = career(20, {1: lost, 3: clean}, {3: {"clean_sheet": True}})
    assert "clean" not in str(told(stops(no_score, goalkeeper=True)))
    no_starters = career(
        20, {1: lost, 2: lost, 3: clean}, {2: {"starters_known": False}, 3: {"clean_sheet": True}}
    )
    assert "clean" not in str(told(stops(no_starters, goalkeeper=True)))


def test_the_best_game_needs_two_or_more_known_in_half_the_games() -> None:
    none = {"points": None}
    # known in 2 of 4: enough, and marked as partial
    half = career(4, did={2: goals(3), 3: none, 4: none})
    best = next(s for s in stops(half) if s.events[0].kind is MomentKind.FIRST_GOAL)
    assert [e.kind.value for e in best.events] == ["first_goal", "best"]
    assert best.best_partial
    # known in 1 of 4: no record
    under = career(4, did={1: none, 2: none, 3: none, 4: goals(3)})
    assert "best" not in str(told(stops(under)))
    assert "best" not in str(told(stops(career(4, did={2: goals(1)}))))


def test_the_title_game_is_the_earliest_of_the_best_kind() -> None:
    # A promotion (2), another cup (3), the State Cup (4), two championships (5, 6), abroad (7).
    changed = {
        2: title(SECOND),
        3: title(TOTO),
        4: title(STATE_CUP),
        5: title(),
        6: title(),
        7: title(ABROAD),
    }

    def chosen(without: tuple[int, ...]) -> list[int]:
        played = career(8, {n: f for n, f in changed.items() if n not in without})
        return [s.game_number for s in stops(played) if s.events[0].kind is MomentKind.TITLE]

    assert chosen(()) == [7]
    assert chosen((7,)) == [5]
    assert chosen((7, 5, 6)) == [4]
    assert chosen((7, 5, 6, 4)) == [3]
    assert chosen((7, 5, 6, 4, 3)) == []  # the promotion never


def test_a_substitute_whose_game_is_on_the_line_is_skipped() -> None:
    # The championship was won in the last game: no title stop, not even the cup of game 4. The
    # derby is the debut: none either. Then abroad (6), and the biggest win (7: by 3, as game 9).
    by_3 = {"score_maccabi": 3, "score_opponent": 0}
    played = career(
        12,
        {
            1: {"opponent_id": HAPOEL},
            4: title(STATE_CUP),
            6: {"competition_id": ABROAD},
            7: by_3,
            8: {"opponent_id": HAPOEL},
            9: by_3,
            12: title(),
        },
    )
    assert told(stops(played)) == [
        (1, ["debut"]),
        (6, ["international"]),
        (7, ["biggest_win"]),
        (12, ["last"]),
    ]


def test_the_other_sports_have_no_first_goal_and_take_the_title() -> None:
    # Points in game 2 and again (the record) in game 3, the title in game 4: football calls
    # game 2 the first goal, basketball has no such stop and fills the place with game 10.
    played = career(20, {4: title()}, {2: goals(1), 3: goals(30)})
    assert told(stops(played, Sport.BASKETBALL)) == [
        (1, ["debut"]),
        (3, ["best"]),
        (4, ["title"]),
        (20, ["last"]),
    ]
    assert told(stops(played))[1:3] == [(2, ["first_goal"]), (3, ["best"])]


def test_a_record_in_the_title_game_names_the_stop() -> None:
    played = career(20, {5: title()}, {5: {"points": 30}})
    found = stops(played, Sport.BASKETBALL)
    stop = next(s for s in found if s.game_number == 5)
    assert [(e.kind.value, e.number) for e in stop.events] == [("best", 30)]
    assert stop.game.won_title
    assert [s.game_number for s in found] == [1, 5, 10, 20]  # no second title stop


def test_the_free_places_go_to_his_largest_game_numbers() -> None:
    # 450 games and nothing else to say: game 400 and game 300.
    found = stops(career(450))
    assert [(s.game_number, [(e.kind.value, e.number) for e in s.events]) for s in found] == [
        (1, [("debut", None)]),
        (300, [("game_number", 300)]),
        (400, [("game_number", 400)]),
        (450, [("last", None)]),
    ]
    # his 100th game is his last: the next free numbers are 50 and 25
    assert [s.game_number for s in stops(career(100))] == [1, 25, 50, 100]


def test_a_short_career_has_a_stop_per_game() -> None:
    assert stops([]) == []
    one = stops(career(1, did={1: goals(2)}))
    assert told(one) == [(1, ["debut", "first_goal", "best", "last"])]
    assert one[0].scored == 2
    assert told(stops(career(2))) == [(1, ["debut"]), (2, ["last"])]
    assert told(stops(career(3))) == [(1, ["debut"]), (2, ["game_number"]), (3, ["last"])]
    assert told(stops(career(4))) == [
        (1, ["debut"]),
        (2, ["game_number"]),
        (3, ["game_number"]),
        (4, ["last"]),
    ]
