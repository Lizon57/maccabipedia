"""`api/squad.py` over small hand-made seasons (T30): every rule the season page relies on."""

import json
from collections.abc import Container, Mapping, Sequence
from datetime import date, timedelta
from typing import Any

from maccabipedia.api.squad import build_squad
from maccabipedia.domain.appearances import BoxscoreRows
from maccabipedia.domain.enums import Position, Sport
from maccabipedia.domain.models import (
    BasketballLine,
    EventHow,
    FootballEvent,
    Game,
    Lineup,
    Official,
    Person,
    Profile,
    SeasonStaff,
    VolleyballLine,
)
from tests.dataset.helpers import make_game

BASKETBALL_STATS = [
    n for n in BasketballLine.model_fields if n not in ("game_id", "line", "points")
]
KEEPER, STRIKER, DEFENDER, BENCH, UNKNOWN, COACH_A, COACH_B = 1, 2, 3, 4, 5, 6, 7
NAMES = {
    KEEPER: "שוער",
    STRIKER: "חלוץ",
    DEFENDER: "מגן",
    BENCH: "ספסל",
    UNKNOWN: "לא ידוע",
    COACH_A: "מאמן א",
    COACH_B: "מאמן ב",
}
PEOPLE = {
    person_id: Person(id=person_id, name=name, is_stub=False, stub_sport=None)
    for person_id, name in NAMES.items()
}


def game(game_id: int, day: int = 0, **fields: Any) -> Game:
    played = date(2021, 8, 1) + timedelta(days=day)
    return make_game(id=game_id, played_on=played.isoformat(), **fields)


def lineup(game_id: int, line_no: int, person: int, **fields: Any) -> Lineup:
    values: dict[str, Any] = {
        "game_id": game_id,
        "line": line_no,
        "side": "maccabi",
        "person_id": person,
        "number": None,
        "starter": None,
        "captain": False,
        "goalkeeper": None,
        "played": None,
    }
    return Lineup.model_validate({**values, **fields})


def goal(game_id: int, line: int, how: EventHow | None = None) -> FootballEvent:
    return FootballEvent(game_id=game_id, line=line, event="goal", how=how, minute=10)


def event(game_id: int, line: int, name: str) -> FootballEvent:
    return FootballEvent.model_validate(
        {"game_id": game_id, "line": line, "event": name, "how": None, "minute": 10}
    )


def coach(game_id: int, person: int) -> Official:
    return Official(game_id=game_id, person_id=person, role="head_coach", side="maccabi")


def squad_of(
    sport: Sport,
    games: Sequence[Game],
    boxes: Mapping[int, BoxscoreRows],
    *,
    officials: Mapping[int, Sequence[Official]] | None = None,
    profiles: Mapping[int, Profile] | None = None,
    captains: Sequence[int] = (),
    staff: Sequence[SeasonStaff] = (),
    pages: Container[int] = frozenset(),
) -> Any:
    return build_squad(
        sport, games, boxes, officials or {}, profiles or {}, captains, staff, PEOPLE, pages
    )


def player(squad: Any, person: int) -> Any:
    return next(p for p in squad.players if p.person.id == person)


def football_season() -> tuple[list[Game], dict[int, BoxscoreRows]]:
    """Game 1: 2:0 (keeper starts, striker scores twice, one of them from an own goal row);
    game 2: 0:1 (keeper off, a substitute keeper plays, striker listed twice)."""
    games = [
        game(1, 0, score_maccabi=2, score_opponent=0),
        game(2, 7, score_maccabi=0, score_opponent=1),
    ]
    first = BoxscoreRows(
        lineups=[
            lineup(1, 1, KEEPER, number=1, starter=True, goalkeeper=True),
            lineup(1, 2, STRIKER, number=9, starter=True, goalkeeper=False),
            lineup(1, 3, BENCH, number=12, starter=False, goalkeeper=False),  # never came on
            lineup(1, 4, UNKNOWN, starter=True, goalkeeper=False),
        ],
        events=[goal(1, 2), goal(1, 2, "own_goal"), goal(1, 2, "penalty"), event(1, 3, "yellow")],
    )
    second = BoxscoreRows(
        lineups=[
            lineup(2, 1, KEEPER, number=1, starter=False, goalkeeper=True),
            lineup(2, 2, DEFENDER, number=4, starter=True, goalkeeper=False),
            lineup(2, 3, STRIKER, number=9, starter=True, goalkeeper=False),
            lineup(2, 4, STRIKER, number=10, starter=None, goalkeeper=False),  # listed twice
        ],
        events=[event(2, 1, "sub_in")],
    )
    return games, {1: first, 2: second}


def test_a_football_player_counts_a_game_once_and_a_clean_sheet_goes_to_the_starter() -> None:
    games, boxes = football_season()
    result = squad_of(Sport.FOOTBALL, games, boxes)
    keeper, striker = player(result, KEEPER), player(result, STRIKER)
    assert (keeper.games, keeper.clean_sheets) == (2, 1)  # started game 1; game 2 was lost
    assert (striker.games, striker.scored, striker.clean_sheets) == (2, 2, 0)  # twice in game 2
    assert striker.number == 9  # worn in both games; 10 once, on the second line
    assert striker.top_scorer and not keeper.top_scorer


def test_an_own_goal_is_nobodys_and_an_unused_substitute_is_in_the_squad_with_no_games() -> None:
    games, boxes = football_season()
    result = squad_of(Sport.FOOTBALL, games, boxes)
    bench = player(result, BENCH)
    assert (bench.games, bench.scored, bench.number) == (0, 0, 12)
    assert sum(p.scored or 0 for p in result.players) == 2  # three goal rows, one an own goal
    assert player(result, DEFENDER).games == 1


def test_a_placeholder_is_not_a_player() -> None:
    games, boxes = football_season()
    result = squad_of(Sport.FOOTBALL, games, boxes)
    assert UNKNOWN not in {p.person.id for p in result.players}
    assert len(result.players) == 4


def test_the_players_come_in_the_owners_order_with_profile_flags() -> None:
    games, boxes = football_season()
    profiles = {
        KEEPER: Profile(
            person_id=KEEPER,
            position=Position.GOALKEEPER,
            home_player=True,
            naturalized=False,
            foreign=False,
            foreign_name=None,
            birth_date=None,
            death_date=None,
            birth_city=None,
            birth_country=None,
            height_cm=None,
            foot=None,
            wiki_page_id=1,
            wiki_page_name="x",
        ),
        STRIKER: Profile(
            person_id=STRIKER,
            position=Position.ATTACKER,
            home_player=False,
            naturalized=True,
            foreign=True,
            foreign_name=None,
            birth_date=None,
            death_date=None,
            birth_city=None,
            birth_country=None,
            height_cm=None,
            foot=None,
            wiki_page_id=2,
            wiki_page_name="y",
        ),
    }
    result = squad_of(Sport.FOOTBALL, games, boxes, profiles=profiles)
    # keeper, striker (attacker), then no position: the defender (1 game) and the bench (0)
    assert [p.person.name for p in result.players] == ["שוער", "חלוץ", "מגן", "ספסל"]
    keeper, striker, defender = result.players[:3]
    assert (keeper.position, keeper.home_player) == ("goalkeeper", True)
    assert (striker.position, striker.naturalized, striker.foreign) == ("attacker", True, True)
    # no profile: no position and no icon
    assert (defender.position, defender.home_player, defender.naturalized, defender.foreign) == (
        None,
        False,
        False,
        False,
    )


def test_a_captain_is_stored_or_in_more_than_five_games() -> None:
    games = [game(n, n, score_maccabi=1, score_opponent=0) for n in range(1, 8)]
    boxes = {
        n: BoxscoreRows(
            lineups=[
                lineup(n, 1, STRIKER, starter=True, captain=n <= 6),  # six games with the armband
                lineup(n, 2, DEFENDER, starter=True, captain=n <= 5),  # five: not enough
                lineup(n, 3, KEEPER, starter=True, goalkeeper=True),
            ]
        )
        for n in range(1, 8)
    }
    result = squad_of(Sport.FOOTBALL, games, boxes, captains=[KEEPER])
    assert {p.person.id for p in result.players if p.captain} == {STRIKER, KEEPER}


def test_top_scorers_tie_and_nobody_is_top_with_no_goals() -> None:
    games = [game(1, 0, score_maccabi=2, score_opponent=0)]
    boxes = {
        1: BoxscoreRows(
            lineups=[
                lineup(1, 1, STRIKER, starter=True),
                lineup(1, 2, DEFENDER, starter=True),
                lineup(1, 3, KEEPER, starter=True),
            ],
            events=[goal(1, 1), goal(1, 2)],
        )
    }
    result = squad_of(Sport.FOOTBALL, games, boxes)
    assert {p.person.id for p in result.players if p.top_scorer} == {STRIKER, DEFENDER}
    quiet = {1: BoxscoreRows(lineups=boxes[1].lineups)}
    assert not any(p.top_scorer for p in squad_of(Sport.FOOTBALL, games, quiet).players)


def basketball_box(game_id: int, rows: list[tuple[int, int | None, int | None, bool]]) -> Any:
    """(person, number, points, played) for each player."""
    return BoxscoreRows(
        lineups=[
            lineup(game_id, line, person, number=number, played=played)
            for line, (person, number, _, played) in enumerate(rows, 1)
        ],
        basketball={
            line: BasketballLine.model_validate(
                {
                    "game_id": game_id,
                    "line": line,
                    **dict.fromkeys(BASKETBALL_STATS),
                    "points": points,
                }
            )
            for line, (_, _, points, _) in enumerate(rows, 1)
        },
    )


def test_basketball_adds_the_points_and_keeps_number_0() -> None:
    games = [game(n, n, score_maccabi=80, score_opponent=70) for n in (1, 2)]
    boxes = {
        1: basketball_box(1, [(STRIKER, 0, 20, True), (DEFENDER, 5, None, False)]),
        2: basketball_box(2, [(STRIKER, 0, 11, True), (DEFENDER, 5, None, True)]),
    }
    result = squad_of(Sport.BASKETBALL, games, boxes)
    striker, defender = player(result, STRIKER), player(result, DEFENDER)
    assert (striker.number, striker.scored, striker.games, striker.top_scorer) == (0, 31, 2, True)
    # every line of his is null: unknown, not 0
    assert (defender.scored, defender.games, defender.top_scorer) == (None, 1, False)


def volleyball_box(game_id: int, rows: list[tuple[int, int | None]]) -> Any:
    return BoxscoreRows(
        lineups=[lineup(game_id, n, person, played=True) for n, (person, _) in enumerate(rows, 1)],
        volleyball={
            n: VolleyballLine(game_id=game_id, line=n, points=points)
            for n, (_, points) in enumerate(rows, 1)
        },
    )


def test_volleyball_with_no_points_has_games_only_and_no_top_scorer() -> None:
    games = [game(1, 0, score_maccabi=3, score_opponent=0)]
    boxes = {1: volleyball_box(1, [(STRIKER, None), (DEFENDER, None)])}
    result = squad_of(Sport.VOLLEYBALL, games, boxes)
    assert [p.scored for p in result.players] == [None, None]
    assert not any(p.top_scorer for p in result.players)
    boxes = {1: volleyball_box(1, [(STRIKER, 12), (DEFENDER, 0)])}
    result = squad_of(Sport.VOLLEYBALL, games, boxes)
    assert (player(result, STRIKER).scored, player(result, DEFENDER).scored) == (12, 0)
    assert player(result, STRIKER).top_scorer


def test_lineups_are_partial_only_for_a_played_game_with_a_score_and_few_lines() -> None:
    complete = BoxscoreRows(lineups=[lineup(1, n, n, played=True) for n in range(1, 8)])
    short = BoxscoreRows(lineups=[lineup(2, n, n, played=True) for n in range(1, 4)])
    played = [game(1, 0, score_maccabi=1, score_opponent=0)]
    assert not squad_of(Sport.VOLLEYBALL, played, {1: complete}).lineups_partial
    three = [*played, game(2, 1, score_maccabi=0, score_opponent=3)]
    assert squad_of(Sport.VOLLEYBALL, three, {1: complete, 2: short}).lineups_partial
    # no lineup at all in a game that was played
    assert squad_of(Sport.VOLLEYBALL, three, {1: complete}).lineups_partial
    # an awarded game and a game with no score need none
    awarded = [*played, game(2, 1, score_maccabi=0, score_opponent=0, awarded=1), game(3, 2)]
    assert not squad_of(Sport.VOLLEYBALL, awarded, {1: complete}).lineups_partial
    # the sports differ: 5 basketball lines are enough, 5 football lines are not
    five = BoxscoreRows(lineups=[lineup(1, n, n, played=True) for n in range(1, 6)])
    assert not squad_of(Sport.BASKETBALL, played, {1: five}).lineups_partial
    assert squad_of(Sport.FOOTBALL, played, {1: five}).lineups_partial


def test_coaches_come_in_date_order_with_their_records_and_games_without_a_coach_are_left() -> None:
    games = [
        game(1, 0, score_maccabi=1, score_opponent=0),
        game(2, 7, score_maccabi=1, score_opponent=1, penalties=2),  # lost on penalties
        game(3, 14, score_maccabi=2, score_opponent=2),
        game(4, 21, score_maccabi=0, score_opponent=1),  # no coach known
    ]
    officials = {1: [coach(1, COACH_B)], 2: [coach(2, COACH_B)], 3: [coach(3, COACH_A)]}
    result = squad_of(Sport.FOOTBALL, games, {}, officials=officials)
    assert [c.person.name for c in result.coaches] == ["מאמן ב", "מאמן א"]
    first, second = result.coaches
    assert (first.first_game, first.last_game) == (date(2021, 8, 1), date(2021, 8, 8))
    assert (first.games, first.wins, first.draws, first.losses) == (2, 1, 0, 1)
    assert (second.games, second.wins, second.draws, second.losses) == (1, 0, 1, 0)


def test_a_head_coach_in_the_staff_text_is_dropped_and_the_order_kept() -> None:
    staff = [
        SeasonStaff(season_id=1, line=3, name="ג", role="מנהל קבוצה"),
        SeasonStaff(season_id=1, line=1, name="א", role="יושב ראש"),
        SeasonStaff(season_id=1, line=2, name="ב", role="מאמן ראשי"),
        SeasonStaff(season_id=1, line=4, name="ד", role="מאמן"),
        SeasonStaff(season_id=1, line=5, name="ה", role=None),
    ]
    result = squad_of(Sport.VOLLEYBALL, [], {}, staff=staff)
    assert [(s.name, s.role) for s in result.staff] == [
        ("א", "יושב ראש"),
        ("ג", "מנהל קבוצה"),
        ("ה", None),
    ]


def test_an_empty_season_has_an_empty_squad() -> None:
    result = squad_of(Sport.FOOTBALL, [], {})
    assert json.loads(result.model_dump_json()) == {
        "coaches": [],
        "staff": [],
        "players": [],
        "lineups_partial": False,
    }
