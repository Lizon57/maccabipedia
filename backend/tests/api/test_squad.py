"""`api/parts/squad.py` over small hand-made seasons (T30): every rule the season page relies on."""

import json
from collections.abc import Container, Mapping, Sequence
from datetime import date, timedelta
from typing import Any

from maccabipedia.api.parts.squad import build_squad
from maccabipedia.domain.enums import Position, Sport
from maccabipedia.domain.known import BoxscoreRows
from maccabipedia.domain.models import (
    EventHow,
    FootballEvent,
    Game,
    Lineup,
    Person,
    Profile,
    SeasonStaff,
)
from tests.api.facts import facts_of
from tests.dataset.helpers import found_of, make_game

KEEPER, STRIKER, DEFENDER, BENCH, UNKNOWN = 1, 2, 3, 4, 5
NAMES = {
    KEEPER: "שוער",
    STRIKER: "חלוץ",
    DEFENDER: "מגן",
    BENCH: "ספסל",
    UNKNOWN: "לא ידוע",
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


def squad_of(
    sport: Sport,
    games: Sequence[Game],
    boxes: Mapping[int, BoxscoreRows],
    *,
    profiles: Mapping[int, Profile] | None = None,
    staff: Sequence[SeasonStaff] = (),
    pages: Container[int] = frozenset(),
) -> Any:
    found = found_of(sport, games, boxes)
    facts = facts_of(
        sport, boxes=boxes, found=found, profiles=profiles or {}, people=PEOPLE, players=pages
    )
    return build_squad(facts, games, (), staff)


def football_season() -> tuple[list[Game], dict[int, BoxscoreRows]]:
    """Game 1: 2:0 (keeper starts, striker scores twice, one of them from an own goal row);
    game 2: 0:1 (keeper off, a substitute keeper plays, striker listed twice)."""
    games = [
        game(1, 0, score_maccabi=2, score_opponent=0),
        game(2, 7, score_maccabi=0, score_opponent=1),
    ]
    first = BoxscoreRows(
        season_start=2000,
        lineups=[
            lineup(1, 1, KEEPER, number=1, starter=True, goalkeeper=True),
            lineup(1, 2, STRIKER, number=9, starter=True, goalkeeper=False),
            lineup(1, 3, BENCH, number=12, starter=False, goalkeeper=False),  # never came on
            lineup(1, 4, UNKNOWN, starter=True, goalkeeper=False),
        ],
        events=[goal(1, 2), goal(1, 2, "own_goal"), goal(1, 2, "penalty"), event(1, 3, "yellow")],
    )
    second = BoxscoreRows(
        season_start=2000,
        lineups=[
            lineup(2, 1, KEEPER, number=1, starter=False, goalkeeper=True),
            lineup(2, 2, DEFENDER, number=4, starter=True, goalkeeper=False),
            lineup(2, 3, STRIKER, number=9, starter=True, goalkeeper=False),
            lineup(2, 4, STRIKER, number=10, starter=None, goalkeeper=False),  # listed twice
        ],
        events=[event(2, 1, "sub_in")],
    )
    return games, {1: first, 2: second}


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
            main_number=None,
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
            main_number=None,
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
        "scorers_ranked": False,  # no games: nothing is recorded
        "lineups_partial": False,
    }
