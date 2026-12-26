"""`api/numbers.py` over small hand-made seasons (T79): the half rule, totals and averages, what is
left out, the kinds and the draws. The sample's own numbers are in `test_sample_app.py`."""

from datetime import date, timedelta
from typing import Any

from maccabipedia.api.assemble import Refs
from maccabipedia.api.numbers import build_numbers
from maccabipedia.api.schemas.numbers import NumbersKind, SeasonNumber, SeasonNumbers
from maccabipedia.domain.appearances import BoxscoreRows, is_enough
from maccabipedia.domain.enums import Awarded, Sport
from maccabipedia.domain.models import BasketballLine, Competition, FootballEvent, Lineup, Period
from tests.dataset.helpers import make_game

LEAGUE, CUP, SUPER_CUP, FRIENDLY = 1, 2, 3, 4


def competition(cid: int, *, league: bool = False, cup: bool = False, official: bool = True) -> Any:
    return Competition(
        id=cid,
        name=f"c{cid}",
        current_name=None,
        is_league=league,
        is_cup=cup,
        is_international=False,
        is_official=official,
        is_second_tier=False,
        shelf_rank=None,
        group_id=cid,
    )


REFS = Refs(
    seasons={},
    teams={},
    competitions={
        LEAGUE: competition(LEAGUE, league=True),
        CUP: competition(CUP, cup=True),
        SUPER_CUP: competition(SUPER_CUP),  # official, no tab
        FRIENDLY: competition(FRIENDLY, league=True, official=False),
    },
    venues={},
)


def game(
    game_id: int,
    competition_id: int = LEAGUE,
    score: tuple[int, int] | None = (1, 0),
    **fields: Any,
) -> Any:
    played = date(2021, 8, 1) + timedelta(days=game_id)
    return make_game(
        id=game_id,
        played_on=played.isoformat(),
        competition_id=competition_id,
        score_maccabi=None if score is None else score[0],
        score_opponent=None if score is None else score[1],
        **fields,
    )


def lineup(game_id: int, line: int, side: str = "maccabi", played: bool = True) -> Lineup:
    return Lineup.model_validate(
        {
            "game_id": game_id,
            "line": line,
            "side": side,
            "person_id": line,
            "number": None,
            "starter": True,
            "captain": False,
            "goalkeeper": None,
            "played": played,
        }
    )


def event(game_id: int, line: int, name: str) -> FootballEvent:
    return FootballEvent.model_validate(
        {"game_id": game_id, "line": line, "event": name, "how": None, "minute": 5}
    )


def stats(game_id: int, line: int, **fields: int) -> BasketballLine:
    values: dict[str, Any] = dict.fromkeys(
        (
            "minutes",
            "points",
            "two_made",
            "two_att",
            "three_made",
            "three_att",
            "ft_made",
            "ft_att",
            "rebounds",
            "assists",
            "steals",
            "blocks",
            "turnovers",
            "fouls",
        )
    )
    return BasketballLine.model_validate({"game_id": game_id, "line": line, **values, **fields})


def build(
    sport: Sport,
    games: list[Any],
    boxes: dict[int, BoxscoreRows] | None = None,
    periods: dict[int, list[Period]] | None = None,
) -> SeasonNumbers | None:
    return build_numbers(sport, games, REFS, boxes or {}, periods or {})


def tab(found: SeasonNumbers, name: str) -> NumbersKind:
    return next(kind for kind in found.kinds if kind.kind == name)


def number(kind: NumbersKind, name: str) -> SeasonNumber:
    return next(item for item in kind.numbers if item.name == name)


def names(kind: NumbersKind) -> list[str]:
    return [item.name for item in kind.numbers]


def cards(season_start: int, *per_game: tuple[int, int]) -> dict[int, BoxscoreRows]:
    """A football box per game id 1..n with the given (yellows, reds) on one Maccabi line."""
    boxes: dict[int, BoxscoreRows] = {}
    for game_id, (yellow, red) in enumerate(per_game, start=1):
        events = [event(game_id, 1, "yellow") for _ in range(yellow)]
        events += [event(game_id, 1, "red") for _ in range(red)]
        boxes[game_id] = BoxscoreRows(
            season_start=season_start,
            lineups=[lineup(game_id, 1), lineup(game_id, 2, "opponent")],
            events=events,
        )
    return boxes


def test_is_enough_is_the_half_rule() -> None:
    assert is_enough(2, 4) and is_enough(3, 4) and not is_enough(1, 4) and is_enough(0, 0)


def test_no_official_game_has_no_numbers() -> None:
    assert build(Sport.FOOTBALL, []) is None
    assert build(Sport.FOOTBALL, [game(1, FRIENDLY)]) is None


def test_kinds_come_in_order_and_a_kind_with_no_tab_counts_in_all_only() -> None:
    games = [game(1, CUP), game(2, LEAGUE), game(3, SUPER_CUP), game(4, FRIENDLY)]
    found = build(Sport.FOOTBALL, games)
    assert found is not None
    assert [(k.kind, k.games) for k in found.kinds] == [("all", 3), ("league", 1), ("cup", 1)]


def test_results_score_and_clean_sheets_of_a_football_season() -> None:
    games = [
        game(1, score=(3, 0)),  # win, clean sheet
        game(2, score=(1, 1)),  # draw
        game(3, score=(0, 2)),  # loss
        game(4, score=None),  # no result: in the games only
        game(5, awarded=Awarded.WIN, score=None),  # awarded: 3:0, a win and a clean sheet
    ]
    found = build(Sport.FOOTBALL, games)
    assert found is not None
    kind = tab(found, "all")
    assert (kind.games, kind.wins, kind.draws, kind.losses, kind.no_result) == (5, 2, 1, 1, 1)
    score = number(kind, "score")
    # for 3+1+0+3 = 7, against 0+1+2+0 = 3, over the 4 games with a score
    assert (score.recorded, score.total, score.against) == (4, 7, 3)
    assert (score.average, score.against_average) == (7 / 4, 3 / 4)
    sheets = number(kind, "clean_sheets")
    assert (sheets.total, sheets.average) == (2, None)


def test_the_draws_football_always_basketball_when_the_season_has_one_volleyball_never() -> None:
    football = build(Sport.FOOTBALL, [game(1)])
    assert football is not None and tab(football, "all").draws == 0
    volleyball = build(Sport.VOLLEYBALL, [game(1, score=(2, 2))])
    assert volleyball is not None and tab(volleyball, "all").draws is None
    plain = build(Sport.BASKETBALL, [game(1, LEAGUE), game(2, CUP)])
    assert plain is not None
    assert [tab(plain, k).draws for k in ("all", "league", "cup")] == [None] * 3
    drawn = build(Sport.BASKETBALL, [game(1, LEAGUE), game(2, CUP, score=(80, 80))])
    assert drawn is not None
    assert [tab(drawn, k).draws for k in ("all", "league", "cup")] == [1, 0, 1]


def test_football_cards_are_known_from_1971_in_a_game_with_a_maccabi_line() -> None:
    games = [game(1), game(2), game(3, CUP)]
    boxes = cards(1971, (2, 0), (1, 1), (0, 0))
    found = build(Sport.FOOTBALL, games, boxes)
    assert found is not None
    kind = tab(found, "all")
    yellow, red = number(kind, "yellow"), number(kind, "red")
    assert (yellow.recorded, yellow.total, yellow.average) == (3, 3, 1.0)
    assert (red.recorded, red.total, red.average) == (3, 1, 1 / 3)
    # Before 1971/72 the stored cards are not known: left out of every tab, not zero.
    old = build(Sport.FOOTBALL, games, cards(1970, (2, 0), (1, 1), (0, 0)))
    assert old is not None
    assert old.unrecorded == ["yellow", "red"] and old.sparse == []
    assert names(tab(old, "all")) == ["score", "clean_sheets"]


def test_a_second_yellow_is_a_red_and_a_game_with_no_maccabi_line_knows_no_card() -> None:
    boxes = cards(2000, (0, 0), (0, 0))
    boxes[1] = BoxscoreRows(
        season_start=2000,
        lineups=[lineup(1, 2, "opponent")],
        events=[event(1, 2, "yellow")],
    )
    boxes[2] = BoxscoreRows(
        season_start=2000,
        lineups=[lineup(2, 1)],
        events=[event(2, 1, "second_yellow")],
    )
    found = build(Sport.FOOTBALL, [game(1), game(2)], boxes)
    assert found is not None
    kind = tab(found, "all")
    assert (number(kind, "yellow").recorded, number(kind, "yellow").total) == (1, 0)
    assert (number(kind, "red").recorded, number(kind, "red").total) == (1, 1)


def test_a_total_needs_half_of_the_games_and_says_how_many_know_it() -> None:
    # Four league games, cards known in two (half: shown, average over those two); one cup game
    # with no box: the cup knows nothing, so it shows no number while the season does.
    games = [game(1), game(2), game(3), game(4), game(5, CUP)]
    boxes = {k: v for k, v in cards(2000, (3, 0), (1, 0)).items()}
    found = build(Sport.FOOTBALL, games, boxes)
    assert found is not None
    everything = number(tab(found, "all"), "yellow")  # 2 of 5 games: under half
    assert (everything.recorded, everything.total, everything.average) == (2, None, None)
    league = number(tab(found, "league"), "yellow")  # 2 of 4
    assert (league.recorded, league.total, league.average) == (2, 4, 2.0)
    cup = number(tab(found, "cup"), "yellow")
    assert (cup.recorded, cup.total) == (0, None)
    # It is shown in one tab, so it is not left out of the season.
    assert found.unrecorded == [] and found.sparse == []


def test_a_stat_that_reaches_half_in_no_tab_is_sparse_and_left_out_everywhere() -> None:
    games = [game(1), game(2), game(3), game(4, CUP), game(5, CUP), game(6, CUP)]
    found = build(Sport.FOOTBALL, games, cards(2000, (1, 0)))  # known in 1 of 6, 1 of 3
    assert found is not None
    assert found.sparse == ["yellow", "red"] and found.unrecorded == []
    assert names(tab(found, "all")) == ["score", "clean_sheets"]


def test_basketball_totals_add_every_stored_value_and_averages_use_the_recorded_games() -> None:
    def box(game_id: int, *rebounds: int) -> BoxscoreRows:
        lines = [lineup(game_id, n) for n, _ in enumerate(rebounds, start=1)]
        rows = [stats(game_id, n, rebounds=r) for n, r in enumerate(rebounds, start=1)]
        return BoxscoreRows(lineups=lines, basketball={row.line: row for row in rows})

    games = [game(g, score=(80, 70)) for g in (1, 2, 3, 4)]
    # Games 1 and 2: rebounds on two lines, recorded (5+6, 7+8). Game 3: one stray line of 4,
    # not recorded, still stored. Game 4: no box.
    boxes = {1: box(1, 5, 6), 2: box(2, 7, 8), 3: box(3, 4)}
    found = build(Sport.BASKETBALL, games, boxes)
    assert found is not None
    rebounds = number(tab(found, "all"), "rebounds")
    assert rebounds.recorded == 2  # half of 4: shown
    assert rebounds.total == 5 + 6 + 7 + 8 + 4  # every stored value
    assert rebounds.average == (5 + 6 + 7 + 8) / 2  # recorded games only
    assert found.unrecorded == ["assists", "blocks", "steals", "turnovers", "fouls"]


def test_a_line_that_did_not_play_adds_nothing_as_in_the_players_totals() -> None:
    lines = [lineup(1, 1), lineup(1, 2), lineup(1, 3, played=False)]
    rows = [stats(1, 1, rebounds=5), stats(1, 2, rebounds=6), stats(1, 3, rebounds=9)]
    box = BoxscoreRows(lineups=lines, basketball={row.line: row for row in rows})
    found = build(Sport.BASKETBALL, [game(1, score=(80, 70))], {1: box})
    assert found is not None
    assert number(tab(found, "all"), "rebounds").total == 11


def test_volleyball_points_come_from_the_stored_sets_even_with_no_lineup() -> None:
    def sets(game_id: int, *pairs: tuple[int, int]) -> list[Period]:
        return [
            Period(game_id=game_id, kind="set", number=n, maccabi=m, opponent=o)
            for n, (m, o) in enumerate(pairs, start=1)
        ]

    games = [game(1, score=(3, 0)), game(2, score=(1, 3)), game(3, score=(3, 1))]
    periods = {1: sets(1, (25, 20), (25, 20), (25, 20)), 2: sets(2, (25, 20), (20, 25))}
    found = build(Sport.VOLLEYBALL, games, periods=periods)
    assert found is not None
    points = number(tab(found, "all"), "points")
    # Two of the three games have sets: 75+45 = 120 for, 60+45 = 105 against, 60 and 52.5 a game.
    assert (points.recorded, points.total, points.against) == (2, 120, 105)
    assert (points.average, points.against_average) == (60.0, 52.5)
    sets_won = number(tab(found, "all"), "score")
    assert (sets_won.total, sets_won.against) == (7, 4)
    assert tab(found, "all").draws is None
    nothing = build(Sport.VOLLEYBALL, games)
    assert nothing is not None and nothing.unrecorded == ["points"]
