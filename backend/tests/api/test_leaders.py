"""`api/parts/leaders.py` over hand-made seasons (T42): kinds, ties, the unknown and the order."""

from datetime import date, timedelta
from typing import Any

from maccabipedia.api.parts.facts import Refs
from maccabipedia.api.parts.leaders import build_leaders as api_build_leaders
from maccabipedia.api.schemas.leaders import LeaderKind, Leaders
from maccabipedia.api.store.store import Store
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.known import BoxscoreRows
from maccabipedia.domain.models import BasketballLine, Competition, FootballEvent, Lineup, Person
from tests.api.facts import facts_of
from tests.dataset.helpers import found_of, make_game
from tests.sample import FRIENDLY_SCORER

LEAGUE, CUP, INTERNATIONAL, SUPER_CUP = 1, 2, 3, 4
NAMES = {1: "אבי", 2: "בני", 3: "גדי", 4: "דני", 5: "לא ידוע"}
PEOPLE = {pid: Person(id=pid, name=n, is_stub=False, stub_sport=None) for pid, n in NAMES.items()}


def competition(
    cid: int, *, league: bool = False, cup: bool = False, intl: bool = False, official: bool = True
) -> Competition:
    return Competition(
        id=cid,
        name=f"c{cid}",
        current_name=None,
        is_league=league,
        is_cup=cup,
        is_international=intl,
        is_official=official,
        is_second_tier=False,
        shelf_rank=None,
        group_id=cid,
    )


COMPETITIONS = {
    LEAGUE: competition(LEAGUE, league=True),
    CUP: competition(CUP, cup=True),
    INTERNATIONAL: competition(INTERNATIONAL, intl=True),
    SUPER_CUP: competition(SUPER_CUP),  # an official kind with no tab
}


def build_leaders(
    sport: Sport,
    games: list[Any],
    competitions: dict[int, Competition],
    boxes: dict[int, BoxscoreRows],
    people: dict[int, Person],
    pages: set[int],
    **kwargs: Any,
) -> Leaders | None:
    """The opponent page's way (every list ranked); a test of the season page says `named_only`.
    ``games`` are official ones, as the pages pass them."""
    found = found_of(sport, games, boxes)
    options = {"named_only": False, **kwargs}
    refs = Refs(seasons={}, teams={}, competitions=competitions, venues={})
    facts = facts_of(sport, refs=refs, boxes=boxes, found=found, people=people, players=pages)
    return api_build_leaders(facts, games, **options)


def game(game_id: int, competition_id: int) -> Any:
    played = date(2021, 8, 1) + timedelta(days=game_id)
    return make_game(
        id=game_id,
        played_on=played.isoformat(),
        competition_id=competition_id,
        score_maccabi=1,
        score_opponent=0,
    )


def lineup(game_id: int, line: int, person: int, **fields: Any) -> Lineup:
    values: dict[str, Any] = {
        "game_id": game_id,
        "line": line,
        "side": "maccabi",
        "person_id": person,
        "number": None,
        "starter": True,
        "captain": False,
        "goalkeeper": None,
        "played": True,
    }
    return Lineup.model_validate({**values, **fields})


def goal(game_id: int, line: int, how: str | None = None) -> FootballEvent:
    return FootballEvent.model_validate(
        {"game_id": game_id, "line": line, "event": "goal", "how": how, "minute": 5}
    )


def kind(found: Leaders, name: str) -> LeaderKind:
    return next(k for k in found.kinds if k.kind == name)


def rows_of(found: Leaders, kind_name: str, stat: str) -> list[tuple[int, int]]:
    lst = next(item for item in kind(found, kind_name).lists if item.stat == stat)
    return [(row.person_id, row.value) for row in lst.rows]


def football() -> Leaders:
    games = [game(1, LEAGUE), game(2, LEAGUE), game(3, CUP), game(4, SUPER_CUP)]
    boxes = {
        # 1: 1 and 2 start; 1 scores twice (one an own goal, nobody's) -> 1 goal
        1: BoxscoreRows(
            season_start=2000,
            lineups=[lineup(1, 1, 1), lineup(1, 2, 2), lineup(1, 3, 5)],
            events=[goal(1, 1), goal(1, 1, "own_goal")],
        ),
        # 2: 1 and 2 start; 2 scores
        2: BoxscoreRows(
            season_start=2000, lineups=[lineup(2, 1, 1), lineup(2, 2, 2)], events=[goal(2, 2)]
        ),
        # 3 (cup): 3 starts and scores
        3: BoxscoreRows(season_start=2000, lineups=[lineup(3, 1, 3)], events=[goal(3, 1)]),
        # 4 (super cup): 4 starts and scores: only in "all"
        4: BoxscoreRows(season_start=2000, lineups=[lineup(4, 1, 4)], events=[goal(4, 1)]),
    }
    found = build_leaders(Sport.FOOTBALL, games, COMPETITIONS, boxes, PEOPLE, {1, 2, 3, 4})
    assert found is not None
    return found


def test_kinds_are_all_then_those_with_games() -> None:
    found = football()
    assert [(k.kind, k.games) for k in found.kinds] == [("all", 4), ("league", 2), ("cup", 1)]
    # the super cup's game is in "all" only (4 games)
    assert rows_of(found, "all", "goals")[-1] == (4, 1)


def test_ties_share_a_value_and_come_in_name_order_and_zero_rows_are_left_out() -> None:
    found = football()
    # goals: 1 has 1, 2 has 1 (game 2), 3 has 1, 4 has 1; every one ties, ordered by name
    assert rows_of(found, "all", "goals") == [(1, 1), (2, 1), (3, 1), (4, 1)]
    assert rows_of(found, "league", "goals") == [(1, 1), (2, 1)]
    assert rows_of(found, "cup", "goals") == [(3, 1)]
    # appearances: 1 and 2 in two games, 3 and 4 in one
    assert rows_of(found, "all", "appearances") == [(1, 2), (2, 2), (3, 1), (4, 1)]
    assert rows_of(found, "all", "assists") == []  # recorded in 4 games, nobody above 0
    assert next(i for i in kind(found, "all").lists if i.stat == "assists").recorded == 4


def test_a_placeholder_is_left_out_and_people_are_named_once() -> None:
    found = football()
    leaders = {r.person_id for item in kind(found, "all").lists for r in item.rows}
    assert 5 not in leaders
    assert [p.id for p in found.people] == [1, 2, 3, 4]
    assert all(p.has_page for p in found.people)


def test_no_recorded_list_is_none() -> None:
    games = [game(1, LEAGUE)]
    assert build_leaders(Sport.FOOTBALL, games, COMPETITIONS, {}, PEOPLE, set()) is None


def test_a_list_nobody_recorded_is_empty_and_says_so() -> None:
    # basketball: points on two lines in game 1 (recorded), rebounds on one line only (a stray)
    games = [game(1, LEAGUE), game(2, CUP)]
    lines = [lineup(1, 1, 1), lineup(1, 2, 2)]

    def stats(line: int, **fields: int) -> BasketballLine:
        values: dict[str, Any] = {name: 0 for name in BasketballLine.model_fields}
        values.update(game_id=1, line=line)
        return BasketballLine.model_validate({**values, **fields})

    boxes = {
        1: BoxscoreRows(
            season_start=2000,
            lineups=lines,
            basketball={1: stats(1, points=10, rebounds=4), 2: stats(2, points=6)},
        ),
        2: BoxscoreRows(season_start=2000, lineups=[lineup(2, 1, 3)], basketball={1: stats(1)}),
    }
    found = build_leaders(Sport.BASKETBALL, games, COMPETITIONS, boxes, PEOPLE, set())
    assert found is not None
    assert rows_of(found, "all", "points") == [(1, 10), (2, 6)]
    rebounds = next(i for i in kind(found, "all").lists if i.stat == "rebounds")
    assert rebounds.recorded == 0 and rebounds.rows == []  # the stray 4 is no record
    # the cup tab: its one game recorded nothing but a played line
    cup = kind(found, "cup")
    assert cup.games == 1 and next(i for i in cup.lists if i.stat == "points").recorded == 0


def test_a_cap_sends_the_best_rows_and_the_true_count_and_only_their_people() -> None:
    # Four players start in game 1 (1 and 2 also in game 2): appearances 2, 2, 1, 1 -> with a cap
    # of 3 the rows are 1, 2 and the first of the two with 1 by name (3), the count stays 4.
    games = [game(1, LEAGUE), game(2, LEAGUE)]
    boxes = {
        1: BoxscoreRows(
            season_start=2000,
            lineups=[lineup(1, n, person) for n, person in enumerate((1, 2, 3, 4), 1)],
        ),
        2: BoxscoreRows(season_start=2000, lineups=[lineup(2, 1, 1), lineup(2, 2, 2)]),
    }
    capped = build_leaders(Sport.FOOTBALL, games, COMPETITIONS, boxes, PEOPLE, {1, 2, 3, 4}, top=3)
    assert capped is not None
    assert rows_of(capped, "all", "appearances") == [(1, 2), (2, 2), (3, 1)]
    appearances = next(i for i in kind(capped, "all").lists if i.stat == "appearances")
    assert appearances.count == 4
    assert [p.id for p in capped.people] == [1, 2, 3]  # 4 is in no row sent
    uncapped = build_leaders(Sport.FOOTBALL, games, COMPETITIONS, boxes, PEOPLE, {1, 2, 3, 4})
    assert uncapped is not None
    assert len(rows_of(uncapped, "all", "appearances")) == 4  # the season page has no cap
    # the games' 1:0 has no goal event, so goals are not known; assists and yellows are
    goals = next(i for i in kind(capped, "all").lists if i.stat == "goals")
    assert (goals.recorded, goals.count) == (0, 0)
    yellow = next(i for i in kind(capped, "all").lists if i.stat == "yellow")
    assert (yellow.recorded, yellow.count) == (2, 0)  # recorded in both games, nobody booked


def test_a_season_names_nobody_in_a_list_recorded_in_under_80_percent_of_the_games() -> None:
    # 5 games, appearances recorded in 4 of them (80%: named), a fifth game with no boxscore
    games = [game(n, LEAGUE) for n in range(1, 6)]
    boxes = {n: BoxscoreRows(season_start=2000, lineups=[lineup(n, 1, 1)]) for n in range(1, 5)}
    found = build_leaders(Sport.FOOTBALL, games, COMPETITIONS, boxes, PEOPLE, {1}, named_only=True)
    assert found is not None
    named = next(i for i in kind(found, "all").lists if i.stat == "appearances")
    assert (named.ranked, named.recorded, named.count) == (True, 4, 1)
    few = build_leaders(
        Sport.FOOTBALL, games, COMPETITIONS, {1: boxes[1], 2: boxes[2], 3: boxes[3]}, PEOPLE, {1},
        named_only=True,
    )  # fmt: skip
    assert few is not None
    unranked = next(i for i in kind(few, "all").lists if i.stat == "appearances")
    assert (unranked.ranked, unranked.recorded, unranked.count, unranked.rows) == (False, 3, 0, [])
    # the opponent page keeps its list
    kept = build_leaders(Sport.FOOTBALL, games, COMPETITIONS, {1: boxes[1]}, PEOPLE, {1})
    assert kept is not None
    assert next(i for i in kind(kept, "all").lists if i.stat == "appearances").ranked


def test_a_friendly_counts_in_no_leaders_and_no_career(sample_store: Store) -> None:
    # Football 2021/22 of the sample: the friendlies 23837 and 23838 (`ידידותי` scores in them,
    # his only games) and the official 23936 and 23940.
    facts = sample_store.model.facts(Sport.FOOTBALL)
    (scorer,) = [p.id for p in facts.people.values() if p.name == FRIENDLY_SCORER]
    season = sample_store.season_games(Sport.FOOTBALL, "2021-22")
    assert season is not None and season.leaders is not None and season.numbers is not None
    assert len(season.games) == 4
    assert [(k.kind, k.games) for k in season.leaders.kinds] == [("all", 2), ("international", 1)]
    everything = season.numbers.kinds[0]
    assert (everything.kind, everything.games) == ("all", 2)
    assert [n.recorded for n in everything.numbers if n.name == "score"] == [2]
    assert scorer not in {person.id for person in season.leaders.people}
    # `sport_careers` is kept for the pages; a man with no page is in it too
    careers = sample_store.model._data[Sport.FOOTBALL].careers
    assert scorer not in careers.official_games
