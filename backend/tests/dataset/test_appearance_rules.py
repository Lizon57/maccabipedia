"""What a player did in a game, and the totals (T29): the rules over hand-made rows."""

from typing import Any

import pytest

from maccabipedia.domain import known as known_rules
from maccabipedia.domain.appearances import (
    Appearance,
    Totals,
    appearances,
    participants,
)
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.known import (
    ASSISTS_FROM,
    CARDS_FROM,
    PAGE_STATS,
    BoxscoreRows,
    points_recorded,
    recorded_stats,
    shown_goals,
)
from maccabipedia.domain.models import (
    BasketballLine,
    FootballEvent,
    Lineup,
    VolleyballLine,
)
from tests.dataset.helpers import make_game

PLAYER, OTHER, KEEPER = 1, 2, 3


def lineup(line: int, person: int, **fields: Any) -> Lineup:
    values: dict[str, Any] = {
        "game_id": 1,
        "line": line,
        "side": "maccabi",
        "person_id": person,
        "number": None,
        "starter": None,
        "captain": False,
        "goalkeeper": None,
        "played": None,
    }
    return Lineup.model_validate({**values, **fields})


def event(line: int, name: str, how: str | None = None) -> FootballEvent:
    return FootballEvent.model_validate(
        {"game_id": 1, "line": line, "event": name, "how": how, "minute": 5}
    )


def stats(line: int, **fields: int | None) -> BasketballLine:
    values: dict[str, Any] = {name: 0 for name in BasketballLine.model_fields}
    values.update(game_id=1, line=line)
    return BasketballLine.model_validate({**values, **fields})


def football_of(person: int, lines: list[Lineup], events: list[FootballEvent]) -> Appearance:
    game = make_game(score_maccabi=2, score_opponent=0)
    rows = BoxscoreRows(lineups=lines, events=events, season_start=2000)
    return appearances(Sport.FOOTBALL, game, rows)[person]


def test_football_counts_goals_penalties_assists_and_cards_and_never_an_own_goal() -> None:
    lines = [lineup(1, PLAYER, starter=True, number=9), lineup(2, OTHER, starter=True)]
    events = [
        event(1, "goal"),
        event(1, "goal", "penalty"),
        event(1, "goal", "header"),
        event(1, "goal", "own_goal"),  # nobody's goal
        event(1, "assist"),
        event(1, "yellow"),
        event(1, "second_yellow"),  # a red as well
        event(1, "red"),
        event(2, "goal"),  # somebody else's
    ]
    got = football_of(PLAYER, lines, events)
    assert (got.goals, got.penalties, got.assists, got.yellow, got.red) == (3, 1, 1, 1, 2)
    # the own goal is not in `goals`, and the second yellow is a red and not a yellow
    assert got.took_part and got.started and got.numbers == (9,)
    assert got.points == 3  # the goals reach the score: known


def rows_of(season_start: int | None, events: list[FootballEvent]) -> BoxscoreRows:
    return BoxscoreRows(
        lineups=[lineup(1, PLAYER, starter=True)], events=events, season_start=season_start
    )


def football_game(
    season_start: int, score: int, events: list[FootballEvent], played_on: str = "1950-01-01"
) -> Appearance:
    game = make_game(played_on=played_on, score_maccabi=score, score_opponent=0)
    return appearances(Sport.FOOTBALL, game, rows_of(season_start, events))[PLAYER]


def test_goals_are_known_when_the_events_that_count_for_maccabi_reach_the_score() -> None:
    goal = event(1, "goal")
    assert football_game(1950, 1, [goal]).goals_known
    assert football_game(1950, 0, []).goals_known  # a score of 0 needs no event
    assert not football_game(1950, 2, [goal]).goals_known  # one scorer of two goals
    assert not football_game(1950, 1, []).goals_known
    # an own goal of a Maccabi player counts for the opponent, so it is no Maccabi goal
    assert not football_game(1950, 1, [event(1, "goal", "own_goal")]).goals_known
    no_score = make_game(played_on="1950-01-01")
    assert not known_rules.goals_known(no_score, rows_of(1950, []))


def test_an_awarded_game_with_a_maccabi_lineup_has_its_goals_known() -> None:
    rows = rows_of(1950, [])  # the award is 3:0, no goal events
    assert known_rules.goals_known(make_game(awarded=1), rows)
    assert not known_rules.goals_known(make_game(awarded=1), BoxscoreRows(lineups=[]))
    assert not known_rules.goals_known(make_game(), rows)  # not awarded, no score


def test_an_opponents_own_goal_counts_for_maccabi() -> None:
    game = make_game(score_maccabi=1, score_opponent=0)
    rows = BoxscoreRows(
        lineups=[lineup(1, PLAYER), lineup(2, OTHER, side="opponent")],
        events=[event(2, "goal", "own_goal")],
    )
    assert known_rules.goals_known(game, rows)


def test_assists_and_cards_follow_the_seasons_start_year_not_the_date() -> None:
    events = [event(1, "assist"), event(1, "yellow")]
    old = football_game(min(ASSISTS_FROM, CARDS_FROM) - 1, 0, events)
    assert (old.assists_known, old.cards_known) == (False, False)
    assert (old.assists, old.yellow) == (1, 1)  # still stored: a game page shows every event
    assert football_game(ASSISTS_FROM, 0, events).assists_known
    assert football_game(ASSISTS_FROM - 1, 0, events).assists_known is False
    assert football_game(CARDS_FROM, 0, events).cards_known
    assert football_game(CARDS_FROM - 1, 0, events).cards_known is False
    # A September game of the season before is not known, though its date is after 1 July of the
    # year; the first game of the season is.
    september = football_game(ASSISTS_FROM - 1, 0, events, played_on=f"{ASSISTS_FROM}-09-01")
    assert not september.assists_known
    assert football_game(ASSISTS_FROM, 0, events, played_on=f"{ASSISTS_FROM}-08-20").assists_known


def test_a_football_game_without_its_season_fails_never_reads_as_known() -> None:
    game = make_game(score_maccabi=0, score_opponent=0)
    with pytest.raises(ValueError, match="season"):
        appearances(Sport.FOOTBALL, game, rows_of(None, []))


def known_totals(played: list[tuple[int, int, list[FootballEvent]]]) -> Totals:
    totals = Totals(Sport.FOOTBALL)
    for season_start, score, events in played:
        game = make_game(score_maccabi=score, score_opponent=0)
        totals.add(game, appearances(Sport.FOOTBALL, game, rows_of(season_start, events))[PLAYER])
    return totals


def test_a_football_goals_total_is_null_under_half_known_and_counts_the_known_games() -> None:
    goal = event(1, "goal")
    none_known = known_totals([(1950, 2, [goal]), (1950, 1, [])])
    assert none_known.scored == 1 and none_known.scored_or_none is None
    half = known_totals([(1950, 2, [goal]), (1950, 1, [goal])])
    assert (half.scored, half.scored_games, half.scored_or_none) == (2, 1, 2)
    assert half.games == 2 and half.penalties_or_none == 0  # known 1 of 2: a partial row
    full = known_totals([(1950, 1, [goal])])
    assert full.scored_or_none == 1 and full.scored_games == full.games
    assert shown_goals(5, 1, 3) is None and shown_goals(5, 2, 4) == 5


def test_assists_and_cards_sum_the_known_games_only_and_are_null_with_none() -> None:
    events = [event(1, "assist"), event(1, "yellow"), event(1, "red")]
    old = min(ASSISTS_FROM, CARDS_FROM) - 1
    recent = max(ASSISTS_FROM, CARDS_FROM)
    only_old = known_totals([(old, 0, events)])
    assert (only_old.assists_or_none, only_old.yellow_or_none, only_old.red_or_none) == (
        None,
        None,
        None,
    )
    both = known_totals([(old, 0, events), (recent, 0, events)])
    assert (both.assists_or_none, both.yellow_or_none, both.red_or_none) == (1, 1, 1)
    assert (both.games, both.assist_games, both.card_games) == (2, 1, 1)  # partial rows
    merged = Totals(Sport.FOOTBALL)
    merged.merge(both)
    merged.merge(both)
    assert (merged.assists, merged.assist_games, merged.card_games) == (2, 2, 2)


def test_a_person_with_two_lines_is_one_appearance_with_their_sum() -> None:
    lines = [
        lineup(1, PLAYER, starter=False, number=4),
        lineup(2, PLAYER, starter=False, number=5, captain=True),
    ]
    got = football_of(PLAYER, lines, [event(1, "sub_in"), event(2, "goal"), event(2, "goal")])
    assert got.took_part and not got.started and got.captain
    assert got.goals == 2 and got.numbers == (4, 5)


def test_a_substitute_who_never_came_on_took_part_in_nothing() -> None:
    lines = [lineup(1, PLAYER, starter=False, captain=True)]
    got = football_of(PLAYER, lines, [event(1, "yellow")])
    assert not got.took_part and got.captain  # the captain flag is the squad's rule, played or not
    assert got.yellow == 1


def test_a_clean_sheet_goes_to_the_goalkeeper_who_started() -> None:
    lines = [
        lineup(1, KEEPER, starter=True, goalkeeper=True),
        lineup(2, OTHER, starter=False, goalkeeper=True),  # the substitute keeper
        lineup(3, PLAYER, starter=True),
    ]
    got = {
        person: appearances(
            Sport.FOOTBALL,
            make_game(score_maccabi=2, score_opponent=0),
            BoxscoreRows(lineups=lines, season_start=2000),
        )[person].clean_sheet
        for person in (KEEPER, OTHER, PLAYER)
    }
    assert got == {KEEPER: True, OTHER: False, PLAYER: False}
    conceded = appearances(
        Sport.FOOTBALL,
        make_game(score_maccabi=2, score_opponent=1),
        BoxscoreRows(lineups=lines, season_start=2000),
    )
    assert not conceded[KEEPER].clean_sheet


def test_the_opponents_lines_are_nobodys() -> None:
    lines = [lineup(1, PLAYER, starter=True), lineup(2, OTHER, starter=True, side="opponent")]
    rows = BoxscoreRows(lineups=lines, season_start=2000)
    game = make_game(score_maccabi=1, score_opponent=0)
    assert set(appearances(Sport.FOOTBALL, game, rows)) == {PLAYER}
    assert participants(Sport.FOOTBALL, rows) == {PLAYER}
    assert set(appearances(Sport.FOOTBALL, game, rows, only={OTHER})) == set()


def basketball_game(*per_line: BasketballLine) -> tuple[Any, BoxscoreRows]:
    """A game whose lines 1.. are Maccabi players who all played (line 1 is PLAYER)."""
    game = make_game(score_maccabi=80, score_opponent=70)
    lines = [
        lineup(row.line, PLAYER if row.line == 1 else 10 + row.line, played=True)
        for row in per_line
    ]
    return game, BoxscoreRows(lineups=lines, basketball={row.line: row for row in per_line})


def test_a_basketball_stat_is_recorded_when_two_players_have_it() -> None:
    game, rows = basketball_game(
        # points and 2-pointers recorded for several players; rebounds for two of them
        # (PLAYER and one more); assists for one player only: known too, because the game's
        # rebounds are recorded (a stat with no second line stays unknown only in a game
        # that has no recorded rebounds, see the test below)
        stats(1, points=12, two_made=5, two_att=9, rebounds=4, assists=3),
        stats(2, points=8, two_made=4, two_att=6, rebounds=2),
        stats(3, points=6, two_made=2, two_att=3),
    )
    got = appearances(Sport.BASKETBALL, game, rows)[PLAYER]
    assert got.points == 12
    assert got.recorded == {"two_made", "two_att", "rebounds", "assists"}
    # every stored value is in the sum, a stray assist too
    assert got.stats["two_made"] == 5 and got.stats["rebounds"] == 4 and got.stats["assists"] == 3
    assert got.stats["steals"] == 0  # nothing stored


def test_a_stat_of_one_player_is_not_a_record_even_if_he_is_the_only_value() -> None:
    game, rows = basketball_game(
        stats(1, points=2, steals=7), stats(2, points=3), stats(3, points=4)
    )
    got = appearances(Sport.BASKETBALL, game, rows)[PLAYER]
    assert "steals" not in got.recorded and got.stats["steals"] == 7


def test_the_opponents_values_do_not_make_a_record() -> None:
    game = make_game(score_maccabi=80, score_opponent=70)
    rows = BoxscoreRows(
        lineups=[
            lineup(1, PLAYER, played=True),
            lineup(2, OTHER, played=True, side="opponent"),
            lineup(3, KEEPER, played=True, side="opponent"),
        ],
        basketball={
            1: stats(1, points=2, rebounds=5),
            2: stats(2, rebounds=3),
            3: stats(3, rebounds=1),
        },
    )
    assert "rebounds" not in appearances(Sport.BASKETBALL, game, rows)[PLAYER].recorded


def test_a_shot_count_is_recorded_by_its_attempts_even_at_0_made() -> None:
    game, rows = basketball_game(
        # 3-point attempts recorded, nobody scored one: made is recorded (0), not unknown
        stats(1, points=2, three_att=3, three_made=0),
        stats(2, points=3, three_att=2, three_made=0),
    )
    got = appearances(Sport.BASKETBALL, game, rows)[PLAYER]
    assert {"three_att", "three_made"} <= got.recorded
    # and the other way: made shots with no attempts column recorded are not recorded
    odd_game, odd = basketball_game(stats(1, points=2, two_made=1), stats(2, points=3, two_made=1))
    odd_got = appearances(Sport.BASKETBALL, odd_game, odd)[PLAYER]
    assert "two_made" not in odd_got.recorded and odd_got.stats["two_made"] == 1


def test_basketball_points_nobody_recorded_are_unknown() -> None:
    game, rows = basketball_game(stats(1), stats(2))  # every stat 0 on every line
    got = appearances(Sport.BASKETBALL, game, rows)[PLAYER]
    assert got.points is None  # a game where nobody has points is not a known game (T73)
    assert got.recorded == frozenset()


def test_a_basketball_line_with_no_stat_row_is_unknown_and_a_bench_line_is_not_a_game() -> None:
    game = make_game(score_maccabi=80, score_opponent=70)
    rows = BoxscoreRows(
        lineups=[lineup(1, PLAYER, played=True), lineup(2, OTHER, played=False)],
        basketball={2: stats(2)},
    )
    got = appearances(Sport.BASKETBALL, game, rows)
    assert got[PLAYER].took_part and got[PLAYER].points is None
    assert not got[OTHER].took_part


def test_volleyball_points_are_known_per_line() -> None:
    game = make_game(score_maccabi=3, score_opponent=1)
    rows = BoxscoreRows(
        lineups=[lineup(1, PLAYER, played=True), lineup(2, OTHER, played=True)],
        volleyball={
            1: VolleyballLine(game_id=1, line=1, points=0),  # a recorded 0
            2: VolleyballLine(game_id=1, line=2, points=None),
        },
    )
    got = appearances(Sport.VOLLEYBALL, game, rows)
    assert (got[PLAYER].points, got[OTHER].points) == (0, None)


def appearance(**fields: Any) -> Appearance:
    values: dict[str, Any] = {
        "took_part": True,
        "started": False,
        "captain": False,
        "clean_sheet": False,
        "numbers": (),
        "goals": 0,
        "penalties": 0,
        "assists": 0,
        "yellow": 0,
        "red": 0,
        "points": None,
        "stats": dict.fromkeys(PAGE_STATS, 0),
        "recorded": frozenset(),
    }
    return Appearance(**{**values, **fields})


def test_totals_count_results_by_the_sites_rule_and_sum_known_points_only() -> None:
    won = make_game(score_maccabi=3, score_opponent=1)
    shootout = make_game(score_maccabi=1, score_opponent=1, penalties=2)  # lost on penalties
    unscored = make_game()  # no score: only a game
    totals = Totals(Sport.VOLLEYBALL)
    totals.add(won, appearance(points=12))
    totals.add(shootout, appearance(points=0))
    totals.add(unscored, appearance(points=None))
    assert (totals.games, totals.wins, totals.draws, totals.losses) == (3, 1, 0, 1)
    assert (totals.scored, totals.scored_games) == (12, 2)  # the third game is unknown
    assert (totals.best, totals.ten_plus) == (12, 1)
    assert totals.scored_or_none == 12
    assert Totals(Sport.VOLLEYBALL).scored_or_none is None  # nothing known: null, not 0


def basketball_totals(recorded_games: int, games: int) -> Totals:
    """`games` games with 2 rebounds stored each, recorded in the first `recorded_games`."""
    totals = Totals(Sport.BASKETBALL)
    game = make_game(score_maccabi=1, score_opponent=0)
    for index in range(games):
        totals.add(
            game,
            appearance(
                stats={**dict.fromkeys(PAGE_STATS, 0), "rebounds": 2},
                recorded=frozenset({"rebounds"}) if index < recorded_games else frozenset(),
            ),
        )
    return totals


def test_a_stat_shows_when_recorded_in_at_least_half_the_games() -> None:
    assert basketball_totals(2, 4).sum_of("rebounds") == 8  # exactly half: shown
    assert basketball_totals(1, 4).sum_of("rebounds") is None  # a quarter
    assert basketball_totals(3, 5).sum_of("rebounds") == 10
    assert basketball_totals(2, 5).sum_of("rebounds") is None  # just under half: 2 of 5
    assert basketball_totals(0, 1).sum_of("rebounds") is None
    assert basketball_totals(4, 4).sum_of("rebounds") == 8


def test_a_value_of_an_unrecorded_game_is_still_in_the_sum() -> None:
    totals = basketball_totals(2, 3)  # recorded in 2 of 3 games, 2 rebounds stored in each
    assert totals.sum_of("rebounds") == 6  # the third game's 2 are in the sum
    assert totals.partial  # and the page says the stat is not in every game
    assert totals.sum_of("steals") is None  # never recorded: null, whatever is stored


def test_merged_totals_keep_the_recorded_counts() -> None:
    first, second = basketball_totals(1, 2), basketball_totals(2, 2)
    first.merge(second)
    assert first.known["rebounds"] == 3 and first.games == 4
    assert first.sum_of("rebounds") == 8


def test_merged_totals_equal_totals_added_in_one_go() -> None:
    games = [
        (make_game(score_maccabi=2, score_opponent=0), appearance(points=10, red=1)),
        (make_game(score_maccabi=0, score_opponent=1), appearance(points=25, yellow=2)),
        (make_game(score_maccabi=1, score_opponent=1), appearance(points=None)),
    ]
    whole = Totals(Sport.VOLLEYBALL)
    first, second = Totals(Sport.VOLLEYBALL), Totals(Sport.VOLLEYBALL)
    for index, (game, app) in enumerate(games):
        whole.add(game, app)
        (first if index < 1 else second).add(game, app)
    first.merge(second)
    assert first == whole
    assert (whole.best, whole.ten_plus, whole.red, whole.yellow) == (25, 2, 1, 2)


def test_blocks_turnovers_and_fouls_are_summed_and_recorded_but_not_a_page_stat() -> None:
    game, rows = basketball_game(
        # blocks on two lines (recorded), turnovers on one (a stray value), fouls on two
        stats(1, points=2, blocks=1, turnovers=4, fouls=2),
        stats(2, points=3, blocks=2, fouls=1),
    )
    got = appearances(Sport.BASKETBALL, game, rows)[PLAYER]
    assert (got.stats["blocks"], got.stats["turnovers"], got.stats["fouls"]) == (1, 4, 2)
    assert got.recorded == {"blocks", "fouls"}
    # the player page's totals do not move: its stats and its "partial" star are PAGE_STATS only
    totals = Totals(Sport.BASKETBALL)
    totals.add(game, got)
    assert set(totals.sums) == set(PAGE_STATS) and "blocks" not in totals.known
    assert totals.partial  # steals, as before, were never recorded; blocks play no part in it


def test_points_are_recorded_in_a_game_when_two_played_maccabi_lines_have_some() -> None:
    _, rows = basketball_game(stats(1, points=7), stats(2, points=0), stats(3))
    assert not points_recorded(Sport.BASKETBALL, rows)  # one stray value
    _, rows = basketball_game(stats(1, points=7), stats(2, points=2))
    assert points_recorded(Sport.BASKETBALL, rows)
    volley = BoxscoreRows(
        lineups=[lineup(1, PLAYER, played=True), lineup(2, OTHER, played=True)],
        volleyball={
            1: VolleyballLine(game_id=1, line=1, points=5),
            2: VolleyballLine(game_id=1, line=2, points=1),
        },
    )
    assert points_recorded(Sport.VOLLEYBALL, volley)


def test_a_stat_one_line_has_is_known_when_the_games_rebounds_are_recorded() -> None:
    # blocks on one line only: a stray value while rebounds are not recorded...
    _, rows = basketball_game(stats(1, points=7, blocks=2), stats(2, points=2), stats(3))
    assert "blocks" not in recorded_stats(rows)
    # ...but known once rebounds are recorded on two lines (the box was really kept)
    _, rows = basketball_game(
        stats(1, points=7, rebounds=3, blocks=2), stats(2, points=2, rebounds=1), stats(3)
    )
    got = recorded_stats(rows)
    assert {"rebounds", "blocks", "points"} <= got and "steals" not in got
    # a shot count is judged by its attempts column
    _, rows = basketball_game(
        stats(1, rebounds=3, two_att=4, two_made=2), stats(2, rebounds=1), stats(3)
    )
    assert {"two_att", "two_made"} <= recorded_stats(rows) and "three_made" not in recorded_stats(
        rows
    )


def test_the_recorded_stats_of_a_game_are_worked_out_once(monkeypatch: pytest.MonkeyPatch) -> None:
    # T76: the API asks several times per game (each line, the total, the leaders).
    _, rows = basketball_game(stats(1, points=7), stats(2, points=2))
    worked_out = []
    real = known_rules._recorded_stats

    def counting(game_rows: BoxscoreRows) -> frozenset[str]:
        worked_out.append(game_rows)
        return real(game_rows)

    monkeypatch.setattr(known_rules, "_recorded_stats", counting)
    first = recorded_stats(rows)
    assert recorded_stats(rows) is first and points_recorded(Sport.BASKETBALL, rows)
    assert first == real(rows) and len(worked_out) == 1


def test_points_are_those_of_the_lines_he_played_in_a_game_whose_points_are_known() -> None:
    # T73, player 841 in 1960: a line that says he did not play carries 5 points; they are nobody's
    game = make_game(score_maccabi=80, score_opponent=70)
    rows = BoxscoreRows(
        lineups=[
            lineup(1, PLAYER, played=True),
            lineup(2, 12, played=True),
            lineup(3, 13, played=True),
            lineup(4, PLAYER, played=False),
        ],
        basketball={
            1: stats(1, points=7),
            2: stats(2, points=9),
            3: stats(3, points=4),
            4: stats(4, points=5),
        },
    )
    assert appearances(Sport.BASKETBALL, game, rows)[PLAYER].points == 7


def test_football_points_are_its_goals_when_they_are_known() -> None:
    lines = [lineup(1, PLAYER, starter=True)]
    game = make_game(score_maccabi=2, score_opponent=0)
    known = BoxscoreRows(
        lineups=lines, events=[event(1, "goal"), event(1, "goal")], season_start=2000
    )
    assert appearances(Sport.FOOTBALL, game, known)[PLAYER].points == 2
    unknown = BoxscoreRows(lineups=lines, events=[event(1, "goal")], season_start=2000)
    assert appearances(Sport.FOOTBALL, game, unknown)[PLAYER].points is None


def test_starters_are_known_when_some_maccabi_line_started() -> None:
    # T73: a game with nobody marked as a starter says nothing about who started
    nobody = football_of(PLAYER, [lineup(1, PLAYER), lineup(2, OTHER)], [])
    assert nobody.starters_known is False and not nobody.started
    # the opponent's starter is not Maccabi's
    rival = football_of(
        PLAYER, [lineup(1, PLAYER), lineup(2, OTHER, starter=True, side="opponent")], []
    )
    assert rival.starters_known is False
    sub = football_of(
        PLAYER, [lineup(1, PLAYER), lineup(2, OTHER, starter=True)], [event(1, "sub_in")]
    )
    assert sub.starters_known is True and not sub.started


def test_starts_and_clean_sheets_are_null_until_some_game_says_who_started() -> None:
    game = make_game(score_maccabi=1, score_opponent=0)
    totals = Totals(Sport.FOOTBALL)
    totals.add(game, appearance(starters_known=False))
    assert (totals.starts, totals.starts_or_none, totals.clean_sheets_or_none) == (0, None, None)
    totals.add(game, appearance(started=True, clean_sheet=True, starters_known=True))
    other = Totals(Sport.FOOTBALL)
    other.add(game, appearance(starters_known=True))  # a real 0
    assert (totals.starts_or_none, totals.clean_sheets_or_none) == (1, 1)
    assert (other.starts_or_none, other.clean_sheets_or_none) == (0, 0)
    other.merge(totals)
    assert other.starter_games == 2


def test_volleyball_points_are_those_of_the_lines_he_played() -> None:
    game = make_game(score_maccabi=3, score_opponent=1)
    rows = BoxscoreRows(
        lineups=[lineup(1, PLAYER, played=True), lineup(2, OTHER, played=False)],
        volleyball={
            1: VolleyballLine(game_id=1, line=1, points=7),
            2: VolleyballLine(game_id=1, line=2, points=3),  # a line that says he did not play
        },
    )
    got = appearances(Sport.VOLLEYBALL, game, rows)
    assert got[PLAYER].points == 7 and got[OTHER].points is None
