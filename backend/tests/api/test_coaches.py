"""The coach page (T135), on the sample: whose it is, its rows, its periods and high points.

The sample's coaches: football `יעקב גרונדמן` (9 games, 1947 and 1976/77, replaced since),
`אברהם גרנט` (2, 1993/94), `פטריק ואן לוון` (the current one: 2), `ONE_GAME_COACH` (1) and
`FRIENDLY_COACH` (friendlies only); basketball `דייוויד בלאט` (10, 2011/12) and `עודד קטש`
(current); volleyball `נפתלי ולדינגר` (19).
"""

from dataclasses import replace

import pytest
from fastapi.testclient import TestClient

from maccabipedia.api.app import create_app
from maccabipedia.api.pages import coach
from maccabipedia.api.schemas.coach import CoachPage, TeamSum
from maccabipedia.api.store.store import Store
from maccabipedia.domain.appearances import TeamGame
from maccabipedia.domain.enums import Awarded, Sport
from maccabipedia.domain.models import Game
from tests.sample import FRIENDLY_COACH, ONE_GAME_COACH, SECOND_COACH

REPLACED = "יעקב גרונדמן"
CURRENT = "פטריק ואן לוון"
BIG_BASKETBALL = "דייוויד בלאט"


def _id(store: Store, sport: Sport, name: str) -> int:
    people = store.model.facts(sport).people
    return next(p for p in store.model.facts(sport).pages.coaches if people[p].name == name)


def _page(store: Store, sport: Sport, name: str) -> CoachPage:
    found = store.coach(_id(store, sport, name))
    assert found is not None
    return found


@pytest.mark.parametrize("sport", list(Sport))
def test_every_coachs_seasons_kinds_and_games_add_up(sample_store: Store, sport: Sport) -> None:
    facts = sample_store.model.facts(sport)
    assert facts.pages.coaches
    for person_id in facts.pages.coaches:
        rows = sample_store.model.coach_rows(sport, person_id)
        assert rows is not None
        page = coach.build_page(rows)
        games = page.total.record.games
        assert games == sum(s.total.record.games for p in page.periods for s in p.seasons)
        assert games == sum(kind.total.record.games for kind in page.kinds)
        assert games == len(coach.build_games(rows).games)
        assert page.games == coach.build_games(rows).games[:10]


def test_one_who_played_and_coached_says_each_page_on_the_other(sample_store: Store) -> None:
    person = _id(sample_store, Sport.FOOTBALL, SECOND_COACH)
    page, played = sample_store.coach(person), sample_store.player(person)
    assert page is not None and played is not None
    # As a player 8254 and 8273, both of 1976/77; as a coach 8958 and 8963, of 1993/94.
    assert page.as_player is not None and played.as_coach is not None
    assert page.as_player.games == played.total.games == 2
    assert played.as_coach.games == page.total.record.games == 2
    assert page.as_player.titles == sum(len(group.seasons) for group in played.titles) > 0
    assert [(p.first_game.year, p.last_game.year) for p in page.as_player.periods] == [(1976, 1977)]
    assert [(p.first_game.year, p.current) for p in played.as_coach.periods] == [(1994, False)]
    assert _page(sample_store, Sport.FOOTBALL, REPLACED).as_player is None


def test_a_coach_of_friendlies_only_has_no_page(sample_store: Store) -> None:
    facts = sample_store.model.facts(Sport.FOOTBALL)
    person = next(p.id for p in facts.people.values() if p.name == FRIENDLY_COACH)
    assert person not in facts.pages.coaches
    assert sample_store.coach(person) is None and sample_store.coach_games(person) is None


def test_a_coach_of_one_game_has_its_row_and_no_high_points(sample_store: Store) -> None:
    page = _page(sample_store, Sport.FOOTBALL, ONE_GAME_COACH)
    # 9301004: won 1:0.
    assert (page.total.record.games, page.total.record.wins, len(page.games)) == (1, 1, 1)
    assert page.moments == [] and page.titles == [] and not page.periods[0].current


def test_high_points_from_six_games_one_stop_a_game(sample_store: Store) -> None:
    # 9 games: the debut; 8254 (4:2, a title game) is also the earliest of the biggest wins, by
    # two goals; and his last.
    page = _page(sample_store, Sport.FOOTBALL, REPLACED)
    stops = [(m.game.played_on.isoformat(), m.events) for m in page.moments]
    assert stops == [
        ("1947-10-04", ["debut"]),
        ("1976-09-18", ["title", "biggest_win"]),
        ("1977-02-01", ["last"]),
    ]


def test_the_current_coach_has_no_last_game_and_others_do(sample_store: Store) -> None:
    rows = sample_store.model.coach_rows(
        Sport.BASKETBALL, _id(sample_store, Sport.BASKETBALL, BIG_BASKETBALL)
    )
    assert rows is not None
    assert "last" in coach.build_page(rows).moments[-1].events
    current = coach.build_page(replace(rows, latest_game_id=rows.games[-1].id))
    assert current.periods[-1].current
    assert all("last" not in moment.events for moment in current.moments)


def test_periods_replaced_current_and_returning(sample_store: Store) -> None:
    assert not _page(sample_store, Sport.FOOTBALL, REPLACED).periods[-1].current
    assert _page(sample_store, Sport.FOOTBALL, CURRENT).periods[-1].current
    person = _id(sample_store, Sport.FOOTBALL, REPLACED)
    rows = sample_store.model.coach_rows(Sport.FOOTBALL, person)
    assert rows is not None
    # 1947/48 and 1976/77 are one period while no season of another coach lies between them.
    assert len(coach.build_page(rows).periods) == 1
    known = {*rows.known_seasons, (1960, 1961)}
    two = coach.build_page(replace(rows, known_seasons=known)).periods
    assert [(p.first_game.year, p.last_game.year) for p in two] == [(1947, 1947), (1976, 1977)]


def test_cards_and_assists_are_of_the_games_that_record_them(sample_store: Store) -> None:
    person = _id(sample_store, Sport.FOOTBALL, REPLACED)
    rows = sample_store.model.coach_rows(Sport.FOOTBALL, person)
    assert rows is not None
    # All 9: 3 games have a lineup, under half; football still shows the sum, marked (D152).
    whole = coach.build_page(rows).total.football
    assert whole is not None and whole.yellow == TeamSum(value=1, partial=True)
    # A game that records nothing is no number at all.
    old = tuple(game for game in rows.games if game.played_on.year < 1976)
    none = coach.build_page(replace(rows, games=old)).total.football
    assert none is not None and none.yellow == TeamSum(value=None, partial=False)
    # His 6 games of 1976/77: 3 have a lineup, so the sums show, marked. 8273 has one yellow
    # card and one second yellow, which is a red.
    later = tuple(game for game in rows.games if game.played_on.year >= 1976)
    assert len(later) == 6
    team = coach.build_page(replace(rows, games=later)).total.football
    assert team is not None
    assert (team.yellow, team.red, team.assists) == (
        TeamSum(value=1, partial=True),
        TeamSum(value=1, partial=True),
        TeamSum(value=0, partial=True),
    )


def _rebounds(store: Store, game_id: int) -> int:
    detail = store.game(Sport.BASKETBALL, game_id)
    assert detail is not None and detail.boxscore is not None
    return sum(
        line.basketball.rebounds or 0
        for side in detail.boxscore.sides
        if side.side == "maccabi"
        for line in side.players
        if line.basketball
    )


def test_basketball_sums_and_best_games(sample_store: Store) -> None:
    page = _page(sample_store, Sport.BASKETBALL, BIG_BASKETBALL)
    team = page.total.basketball
    assert team is not None and team.rebounds.partial
    all_games = sample_store.coach_games(page.person.id)
    assert all_games is not None
    by_game = {game.id: _rebounds(sample_store, game.id) for game in all_games.games}
    assert team.rebounds.value == sum(by_game.values())
    best = {found.stat: found for found in page.best_games}
    assert list(best) == [
        "scored",
        "conceded",
        "assists",
        "rebounds",
        "blocks",
        "steals",
        "turnovers",
    ]
    assert best["rebounds"].value == max(by_game.values()) == by_game[best["rebounds"].game.id]
    assert best["scored"].game.score is not None
    assert best["scored"].value == best["scored"].game.score.maccabi


def test_a_stat_known_in_under_half_has_no_sum_and_no_best_game(
    sample_store: Store, monkeypatch: pytest.MonkeyPatch
) -> None:
    rows = sample_store.model.coach_rows(
        Sport.BASKETBALL, _id(sample_store, Sport.BASKETBALL, BIG_BASKETBALL)
    )
    assert rows is not None
    order = {game.id: at for at, game in enumerate(rows.games)}
    half = (len(rows.games) + 1) // 2

    def numbers(facts: object, game: Game) -> TeamGame:
        # assists: recorded in one game; rebounds: in half. Every game stores a value.
        recorded = {"assists"} if order[game.id] == 0 else set()
        if order[game.id] < half:
            recorded.add("rebounds")
        stored = {stat: 10 for stat in ("assists", "rebounds", "blocks", "steals")}
        stored["rebounds"] += order[game.id]
        return TeamGame({**stored, "turnovers": 0, "fouls": 0}, frozenset(recorded))

    monkeypatch.setattr(coach, "team_numbers", numbers)
    page = coach.build_page(rows)
    team = page.total.basketball
    assert team is not None
    assert team.assists == TeamSum(value=None, partial=False)
    # The sum adds every stored value; the best game is of the recorded ones only.
    all_stored = sum(10 + at for at in order.values())
    assert team.rebounds == TeamSum(value=all_stored, partial=True)
    best = {found.stat: found for found in page.best_games}
    assert list(best) == ["scored", "conceded", "rebounds"]
    assert (best["rebounds"].value, best["rebounds"].partial) == (10 + half - 1, True)
    assert not best["scored"].partial


def test_an_awarded_or_unscored_game_is_no_points_record(sample_store: Store) -> None:
    rows = sample_store.model.coach_rows(
        Sport.BASKETBALL, _id(sample_store, Sport.BASKETBALL, BIG_BASKETBALL)
    )
    assert rows is not None
    first, second, *rest = rows.games
    awarded = {"awarded": Awarded.WIN, "awarded_maccabi": 800, "awarded_opponent": 800}
    huge = first.model_copy(update={"score_maccabi": 900, "score_opponent": 900, **awarded})
    unscored = second.model_copy(
        update={"score_maccabi": None, "score_opponent": None, "awarded": None}
    )
    page = coach.build_page(replace(rows, games=(huge, unscored, *rest)))
    best = {found.stat: found for found in page.best_games}
    for stat in ("scored", "conceded"):
        assert best[stat].value < 800 and not best[stat].partial


def test_no_best_games_outside_basketball_or_under_six(sample_store: Store) -> None:
    assert _page(sample_store, Sport.FOOTBALL, REPLACED).best_games == []
    assert _page(sample_store, Sport.BASKETBALL, "רלף קליין").best_games == []
    assert _page(sample_store, Sport.VOLLEYBALL, "נפתלי ולדינגר").total.basketball is None


def test_a_volleyball_coach_has_his_first_win_where_others_have_the_biggest(
    sample_store: Store,
) -> None:
    rows = sample_store.model.coach_rows(
        Sport.VOLLEYBALL, _id(sample_store, Sport.VOLLEYBALL, "נפתלי ולדינגר")
    )
    assert rows is not None
    first = rows.games[0]

    def stops(scores: list[tuple[int, int]]) -> list[tuple[int, list[str]]]:
        games = tuple(
            game.model_copy(update={"score_maccabi": ours, "score_opponent": theirs})
            for game, (ours, theirs) in zip(rows.games, scores, strict=False)
        )
        page = coach.build_page(replace(rows, games=games, shelves={}))
        order = {game.id: at for at, game in enumerate(games)}
        return [(order[m.game.id], list(m.events)) for m in page.moments if "title" not in m.events]

    assert first.awarded is None
    lost, won, big = (1, 3), (3, 2), (3, 0)
    # Lost the debut: the first win (the third game), not the later 3:0.
    assert stops([lost, lost, won, big, lost, lost]) == [
        (0, ["debut"]),
        (2, ["first_win"]),
        (5, ["last"]),
    ]
    # Won the debut: it says so already, and nothing takes the place.
    assert stops([won, big, big, lost, lost, lost]) == [(0, ["debut"]), (5, ["last"])]


def test_coaches_have_pages_and_opponents_coaches_never_link(sample_store: Store) -> None:
    listed = sample_store.pages().coaches
    for sport in Sport:
        facts = sample_store.model.facts(sport)
        assert set(facts.pages.coaches) <= set(listed)
        for game in facts.games:
            detail = sample_store.game(sport, game.id)
            if detail is None or detail.boxscore is None:
                continue
            for side in detail.boxscore.sides:
                if side.coach is None:
                    continue
                if side.side == "opponent":
                    assert not side.coach.has_page
                else:
                    assert side.coach.has_page == (side.coach.id in facts.pages.coaches)


def test_the_routes_answer_for_a_coach_and_404_for_anyone_else(sample_store: Store) -> None:
    person = _id(sample_store, Sport.FOOTBALL, CURRENT)
    with TestClient(create_app(lambda: sample_store)) as client:
        assert client.get(f"/api/coaches/{person}").json()["person"]["name"] == CURRENT
        assert len(client.get(f"/api/coaches/{person}/games").json()["games"]) == 2
        assert client.get("/api/coaches/999999").status_code == 404
        assert client.get("/api/coaches/999999/games").status_code == 404
