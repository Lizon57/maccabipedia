"""`api/pages/titles.py` (T75): the titles pages' answer, over the sample and hand-made rows."""

from datetime import date

from maccabipedia.api.pages import players
from maccabipedia.api.pages.players import PlayerFilter
from maccabipedia.api.pages.titles import LATEST, build_titles
from maccabipedia.api.parts.facts import Refs, SportFacts
from maccabipedia.api.schemas.titles import TitlesPage
from maccabipedia.api.store.store import Store
from maccabipedia.domain import titles
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Achievement, Competition, Game, Season, Team
from tests.api.facts import facts_of, venue_of
from tests.dataset.helpers import make_game

SEASONS = {
    1: Season(id=1, label="1937", start_year=1937),
    2: Season(id=2, label="1966/68", start_year=1966),
    3: Season(id=3, label="2020/21", start_year=2020),
    4: Season(id=4, label="2021/22", start_year=2021),
}
TEAM = Team(id=1, name="יריבה", country=None, wiki_group=None, group_id=1, group_name="יריבה")


def competition(
    comp_id: int,
    name: str,
    *,
    group: int | None = None,
    league: bool = False,
    cup: bool = False,
    intl: bool = False,
    second: bool = False,
    official: bool = True,
    current: str | None = None,
    rank: int | None = 1,
) -> Competition:
    return Competition(
        id=comp_id,
        name=name,
        current_name=current,
        is_league=league,
        is_cup=cup,
        is_international=intl,
        is_official=official,
        is_second_tier=second,
        shelf_rank=rank,
        group_id=group or comp_id,
    )


LEAGUE = competition(1, "ליגה", league=True, rank=1)
OLD_LEAGUE = competition(2, "ליגה ישנה", group=1, league=True, rank=1)  # renamed: group of LEAGUE
STATE_CUP = competition(3, "גביע המדינה", cup=True, rank=2)
SUPER_CUP = competition(4, "אלוף האלופים", cup=True, rank=3)
EUROPE = competition(5, "גביע אירופה", intl=True, rank=4)
SMALL = competition(6, "גביע קטן", cup=True, rank=5)
PROMOTION = competition(7, "ליגה ב", league=True, second=True, rank=6)
UNOFFICIAL = competition(8, "גביע ידידות", cup=True, official=False, rank=None)
COMPETITIONS = {c.id: c for c in (LEAGUE, OLD_LEAGUE, STATE_CUP, SUPER_CUP, EUROPE, SMALL)} | {
    PROMOTION.id: PROMOTION,
    UNOFFICIAL.id: UNOFFICIAL,
}


def won(season: int, comp: Competition, edition: str | None = None) -> Achievement:
    return Achievement(
        season_id=season,
        competition_id=comp.id,
        edition=edition,
        result="זכיה",
        wiki_page_id=1,
        wiki_page_name="x",
    )


def final(game_id: int, season: int, comp: Competition, played: str, **changes: object) -> Game:
    fields: dict[str, object] = {"score_maccabi": 2, "score_opponent": 1, **changes}
    return make_game(
        id=game_id,
        season_id=season,
        competition_id=comp.id,
        played_on=played,
        won_title=True,
        opponent_id=TEAM.id,
        **fields,
    )


def page(achievements: list[Achievement], games: list[Game]) -> TitlesPage:
    """One football sport of these rows; the other sports have none."""
    refs = Refs(
        seasons=SEASONS,
        teams={TEAM.id: TEAM},
        competitions=COMPETITIONS,
        venues={1: venue_of(1, "אצטדיון")},
    )

    def facts(sport: Sport) -> SportFacts:
        mine = sport is Sport.FOOTBALL
        by_date = sorted(games, key=lambda g: (g.played_on, g.id)) if mine else []
        return facts_of(sport, refs=refs, games=by_date, achievements=achievements if mine else [])

    return build_titles([facts(sport) for sport in Sport])


# --- the rules over hand-made rows ---


def test_a_championship_of_a_renamed_league_is_one_shelf_with_its_game() -> None:
    result = page(
        [won(3, LEAGUE), won(4, OLD_LEAGUE)],
        [final(10, 3, LEAGUE, "2021-05-01"), final(11, 4, OLD_LEAGUE, "2022-05-01")],
    )
    football = result.sports[0]
    assert football.count == 2
    assert [(g.title, g.name, g.cup) for g in football.groups] == [
        ("championship", titles.CHAMPIONSHIP_NAME, "plate")
    ]
    assert [(w.label, w.slug) for w in football.groups[0].wins] == [
        ("2021/22", "2021-22"),
        ("2020/21", "2020-21"),
    ]
    assert [(t.label, t.game.id if t.game else None) for t in result.latest] == [
        ("2021/22", 11),
        ("2020/21", 10),
    ]


def test_the_shelves_have_the_most_wins_first_then_the_player_page_order() -> None:
    result = page(
        [won(1, STATE_CUP), won(3, STATE_CUP), won(4, SMALL), won(4, EUROPE), won(3, LEAGUE)],
        [],
    )
    assert [(g.name, len(g.wins), g.cup) for g in result.sports[0].groups] == [
        ("גביע המדינה", 2, "state_cup"),
        ("אליפות המדינה", 1, "plate"),
        ("גביע קטן", 1, "other"),  # a cup comes before an international one
        ("גביע אירופה", 1, "international"),
    ]


def test_the_super_cup_is_drawn_as_a_super_cup_and_unofficial_titles_are_dropped() -> None:
    result = page([won(1, SUPER_CUP), won(3, UNOFFICIAL)], [])
    assert [(g.name, g.cup) for g in result.sports[0].groups] == [("אלוף האלופים", "super_cup")]
    assert result.sports[0].count == 1


def test_a_promotion_is_listed_apart_and_in_no_count() -> None:
    result = page([won(3, PROMOTION), won(4, PROMOTION), won(4, LEAGUE)], [])
    football = result.sports[0]
    assert football.count == 1
    assert [g.name for g in football.groups] == ["אליפות המדינה"]
    assert [w.label for w in football.promotions] == ["2021/22", "2020/21"]
    assert len(result.latest) == 1


def test_an_edition_is_the_label_and_the_season_page_is_the_slug() -> None:
    result = page([won(2, STATE_CUP, "1966/67")], [])
    win = result.sports[0].groups[0].wins[0]
    assert (win.label, win.slug) == ("1966/67", "1966-68")


def test_a_title_with_no_game_is_placed_by_the_end_of_its_season() -> None:
    # 1937 ends on 31 December 1937, the edition 1966/67 on 30 June 1967: the cup of 2020/21, with
    # a game on 1 May 2021, comes after both, and the one of 2021/22 with no game (30 June 2022)
    # after it.
    result = page(
        [won(1, STATE_CUP), won(2, SMALL, "1966/67"), won(3, EUROPE), won(4, SMALL)],
        [final(10, 3, EUROPE, "2021-05-01")],
    )
    assert [(t.label, t.game is not None) for t in result.latest] == [
        ("2021/22", False),
        ("2020/21", True),
        ("1966/67", False),
        ("1937", False),
    ]
    assert titles.season_end("1937") == date(1937, 12, 31)
    assert titles.season_end("1966/67") == date(1967, 6, 30)
    assert titles.season_end("1966/68") == date(1968, 6, 30)


def test_two_marked_games_give_the_later_one() -> None:
    result = page(
        [won(3, STATE_CUP)],
        [final(10, 3, STATE_CUP, "2021-05-01"), final(11, 3, STATE_CUP, "2021-05-08")],
    )
    assert result.latest[0].game is not None and result.latest[0].game.id == 11


def test_two_editions_won_in_one_season_have_no_game_for_either() -> None:
    result = page(
        [won(2, STATE_CUP, "1966/67"), won(2, STATE_CUP, "1967/68")],
        [final(10, 2, STATE_CUP, "1967-05-01")],
    )
    assert [t.game for t in result.latest] == [None, None]
    assert [w.label for w in result.sports[0].groups[0].wins] == ["1967/68", "1966/67"]


def test_a_draw_a_defeat_and_a_shoot_out_keep_what_the_game_says() -> None:
    result = page(
        [won(3, LEAGUE), won(4, STATE_CUP), won(1, EUROPE)],
        [
            final(10, 3, LEAGUE, "2021-05-01", score_maccabi=1, score_opponent=1),
            final(11, 4, STATE_CUP, "2022-05-01", score_maccabi=0, score_opponent=1),
            final(12, 1, EUROPE, "1937-05-01", score_maccabi=0, score_opponent=0, penalties=1),
        ],
    )
    by_label = {t.label: t.game for t in result.latest}
    draw, defeat, shoot_out = by_label["2020/21"], by_label["2021/22"], by_label["1937"]
    assert draw is not None and (draw.result, draw.penalties) == ("draw", None)
    assert defeat is not None and defeat.result == "loss"
    assert shoot_out is not None and (shoot_out.result, shoot_out.penalties) == ("win", "won")


def test_only_the_newest_titles_are_listed() -> None:
    result = page([won(1, SMALL), won(2, SMALL), won(3, SMALL), won(4, SMALL)] * 3, [])
    assert len(result.latest) == LATEST


# --- the sample ---


def test_the_sample_counts_every_sport(sample_store: Store) -> None:
    result = sample_store.titles()
    assert [(s.sport.value, s.count, len(s.promotions)) for s in result.sports] == [
        # football: league 1976/77, State Cup 1937/38, 1966/67 and 1976/77, tote 2021/22 (the
        # unofficial 1942/43 and 1993/94 cups are no title here)
        ("football", 5, 0),
        # basketball: Europe, State Cup and league of 1976/77, State Cup 2025/26
        ("basketball", 4, 0),
        # volleyball: league 2022/23; the promotion 1972/73 apart (the shield is unofficial)
        ("volleyball", 1, 1),
    ]
    assert all(sum(len(g.wins) for g in sport.groups) == sport.count for sport in result.sports)


def test_the_sample_football_title_won_on_penalties(sample_store: Store) -> None:
    # Football 23940 (22 August 2021): 1:1, won on penalties, marked as the tote cup's title game.
    latest = sample_store.titles().latest
    toto = next(t for t in latest if t.sport.value == "football" and t.label == "2021/22")
    assert toto.name == "גביע הטוטו"
    assert toto.game is not None and toto.game.score is not None
    assert (toto.game.score.maccabi, toto.game.score.opponent) == (1, 1)
    assert (toto.game.result, toto.game.penalties) == ("win", "won")
    # the newest is the basketball State Cup of 2025/26, which has no game marked
    assert (latest[0].sport.value, latest[0].label, latest[0].game) == (
        "basketball",
        "2025/26",
        None,
    )


def test_the_sample_state_cup_of_1966_67_links_to_the_page_of_1966_68(
    sample_store: Store,
) -> None:
    football = sample_store.titles().sports[0]
    cup = next(g for g in football.groups if g.name == "גביע המדינה")
    assert [(w.label, w.slug) for w in cup.wins] == [
        ("1976/77", "1976-77"),
        ("1966/67", "1966-68"),
        ("1937/38", "1937-38"),
    ]


# --- the most titled, filtered (T197) ---


def test_a_chosen_title_ranks_and_counts_by_it_alone(sample_store: Store) -> None:
    cup = sample_store.player_titles(Sport.FOOTBALL, cup="state_cup", everyone=True)
    # the State Cup of 1976/77: both have one, the striker in more games
    assert [(p.name, p.titles) for p in cup.players] == [("חלוץ", 1), ("שוער", 1)]
    assert cup.count == 2
    assert [(c.cup, c.count) for c in cup.players[0].cups] == [
        ("plate", 1),
        ("state_cup", 1),
        ("other", 1),
    ]
    assert cup.cups == [
        "plate",
        "state_cup",
        "other",
    ]  # the legend is the sport's
    assert sample_store.player_titles(Sport.FOOTBALL, cup="other", everyone=False).count == 34
    none = sample_store.player_titles(Sport.FOOTBALL, cup="international", everyone=False)
    assert (none.count, none.players) == (0, [])


def test_the_most_titled_are_those_the_filter_leaves(sample_store: Store) -> None:
    found = sample_store.player_titles(Sport.FOOTBALL, PlayerFilter(origin="home"), everyone=False)
    assert (found.count, [(p.name, p.titles) for p in found.players]) == (1, [("שוער", 2)])
    assert found.decades == [2020, 1970, 1940]


def test_the_other_cups_take_the_super_cup_in() -> None:
    assert players.TITLE_FILTERS["other"] == (titles.Cup.SUPER_CUP, titles.Cup.OTHER)
    assert sorted(cup for each in players.TITLE_FILTERS.values() for cup in each) == sorted(
        titles.Cup
    )
