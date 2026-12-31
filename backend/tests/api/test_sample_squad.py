"""The season squads over the sample (T30): the numbers the owner's design shows.

Every number is worked out by hand from the raw fixture rows and the sample's additions
(``tests/sample.py``); the rules over the committed data are in ``tests/test_real_data.py``.
"""

from datetime import date
from typing import Any

from maccabipedia.api.schemas.season import SeasonGames, SquadPlayer
from maccabipedia.api.store.store import Store
from maccabipedia.domain.enums import Sport
from tests.sample import LONG_LIST_PLAYERS, SECOND_COACH


def season(store: Store, sport: Sport, slug: str) -> SeasonGames:
    found = store.season_games(sport, slug)
    assert found is not None
    return found


def facts(player: SquadPlayer) -> tuple[Any, ...]:
    return (player.person.name, player.number, player.position, player.games, player.scored)


def test_football_1976_77_squad(sample_store: Store) -> None:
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
    assert (keeper.height_cm, striker.height_cm) == (185, None)  # the striker's profile has none
    assert (keeper.clean_sheets, striker.clean_sheets) == (1, 0)
    assert (keeper.home_player, keeper.naturalized, keeper.foreign) == (True, False, False)
    assert (striker.home_player, striker.naturalized, striker.foreign) == (False, True, False)
    # No top scorer: goals are known in under 80% of the season's games (T32), so the page says
    # there is not enough data. The striker's 6 are a floor: a game of his does not add up.
    assert (keeper.top_scorer, striker.top_scorer) == (False, False)
    assert not page.squad.scorers_ranked
    assert not any(p.captain for p in page.squad.players)
    assert page.squad.staff == []


def test_football_1947_48_goals_are_a_floor_or_unknown(sample_store: Store) -> None:
    page = season(sample_store, Sport.FOOTBALL, "1947-48")
    # Goals known in 2 of the 4 games (9301001 2:0 added up, 9301003 0:0): `ותיק א` plays 4
    # games, known in 2 (half is enough) so the sum shows with `*`: every stored goal counts, the
    # 2 of the known games and the 1 stored in 9301002 (3:1, one scorer): 3, a floor.
    # `ותיק ב` played 9301002 and
    # 9301004, both unknown: under half, no number.
    by_name = {p.person.name: p for p in page.squad.players}
    assert (by_name["ותיק א"].scored, by_name["ותיק א"].scored_partial) == (3, True)
    assert by_name["ותיק ב"].scored is None
    assert not page.squad.scorers_ranked and not any(p.top_scorer for p in page.squad.players)


def test_football_2021_22_leaves_out_the_friendly(sample_store: Store) -> None:
    page = season(sample_store, Sport.FOOTBALL, "2021-22")
    # `ידידותי` scored in the friendly 23838 (unofficial); only 23936's lineup is counted.
    # 23936 has no goal event for its score: his goals are not known, not 0
    # The 33 of `LONG_LIST_PLAYERS` (T97) are in 23940's lineup, one game each.
    others = [p for p in page.squad.players if p.person.name not in LONG_LIST_PLAYERS]
    assert [facts(p) for p in others] == [
        ("חלוץ", 9, "attacker", 1, None),
        ("ספסל", 12, None, 0, 0),  # 23936 lists him on the bench
    ]
    assert len(page.squad.players) == 2 + len(LONG_LIST_PLAYERS)
    assert not others[0].top_scorer
    assert page.squad.coaches[0].games == 2  # 23936 and 23940, not the two friendlies


def test_football_1993_94_has_only_a_bench_line(sample_store: Store) -> None:
    page = season(sample_store, Sport.FOOTBALL, "1993-94")
    # 8935 lists one player on the bench: in the squad with 0 games, and never on the pitch
    assert [facts(p) for p in page.squad.players] == [("ספסל", None, None, 0, 0)]
    assert not page.squad.players[0].person.has_page


def test_basketball_1976_77_squad(sample_store: Store) -> None:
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


def test_basketball_2025_26_squad(sample_store: Store) -> None:
    page = season(sample_store, Sport.BASKETBALL, "2025-26")
    # 55558 (three overtimes): one Maccabi line, number 0 (real in basketball), 20 points, no
    # profile; the opponent's line is not in the squad. 56169: `שחקן 1`, number 11, 7 points.
    # One Maccabi line a game is no record of points, so a card shows none (T73: the player page's
    # rule, "–" there too).
    assert [facts(p) for p in page.squad.players] == [
        ("אפס", 0, None, 1, None),
        ("שחקן 1", 11, None, 1, None),
    ]
    # one Maccabi line a game is no record of points (T32): nobody is named
    assert not page.squad.scorers_ranked and not any(p.top_scorer for p in page.squad.players)
    assert not any(p.captain for p in page.squad.players)


def test_volleyball_1976_77_has_names_only(sample_store: Store) -> None:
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


def test_volleyball_2022_23_squad_and_staff(sample_store: Store) -> None:
    page = season(sample_store, Sport.VOLLEYBALL, "2022-23")
    # 36517: `א א` number 3 with 20 points; `ג ג` is the opponent's.
    assert [facts(p) for p in page.squad.players] == [("א א", 3, None, 1, 20)]
    assert [p.person.name for p in page.squad.players if p.captain] == ["א א"]
    assert not page.squad.players[0].top_scorer and not page.squad.scorers_ranked  # 1 line
    # The page names `ב` (chair) and `ג` (head coach): the head coach comes from the games.
    assert [(s.name, s.role) for s in page.squad.staff] == [("ב", "יושב ראש")]


def test_the_coaches_in_date_order_with_their_records(sample_store: Store) -> None:
    # The sample names a second coach for 8958 (1:1, lost on penalties) and 8963 (2:1).
    coaches = season(sample_store, Sport.FOOTBALL, "1993-94").squad.coaches
    got = [
        (c.person.name, c.first_game, c.last_game, c.games, c.wins, c.draws, c.losses)
        for c in coaches
    ]
    assert got == [
        ("אברהם גרנט", date(1993, 9, 11), date(1993, 12, 25), 2, 1, 0, 1),
        (SECOND_COACH, date(1994, 1, 18), date(1994, 2, 19), 2, 1, 0, 1),
    ]


def test_a_played_game_with_a_score_and_no_lineup_makes_the_lineups_partial(
    sample_store: Store,
) -> None:
    # 8256 has a score and no lineup; the size rule itself is in `dataset/test_squad_rules.py`.
    assert season(sample_store, Sport.FOOTBALL, "1976-77").squad.lineups_partial is True


def test_a_season_has_the_articles_of_its_page_in_order(sample_store: Store) -> None:
    found = season(sample_store, Sport.BASKETBALL, "1976-77").articles
    assert [(a.title, a.source, a.url) for a in found] == [
        ("סיפור העונה", "הלב הצהוב", "https://example.com/a?x=1&y=2"),
        ("כתבה בלי שם אתר", None, "https://example.com/b"),
    ]
    assert season(sample_store, Sport.FOOTBALL, "1976-77").articles == []


def test_song_count_is_the_songs_of_that_sport_and_season(sample_store: Store) -> None:
    # Songs of 1976/77 in the sample (tests/sample_songs.py): 11, only 900004 basketball,
    # so football has 10 and basketball 1; a season no song names has 0.
    assert season(sample_store, Sport.FOOTBALL, "1976-77").song_count == 10
    assert season(sample_store, Sport.BASKETBALL, "1976-77").song_count == 1
    assert season(sample_store, Sport.FOOTBALL, "2021-22").song_count == 0
