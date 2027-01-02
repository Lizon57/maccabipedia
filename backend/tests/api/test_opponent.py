"""The opponent page (T19): the counting on made-up rows, the pages on the sample.

The sample's numbers are worked out by hand from its rows (`tests/sample.py`): the club of
`הפועל יהוד` has seven official football games, all in league `ליגה לאומית` but 8273 (State Cup):

    8255  1976-10-02  home  1:1  draw   (old name)      8935  1993-09-11  away  1:0  win  (old)
    8256  1976-10-09  away  2:0  win    (old)           8953  1993-12-25  home  2:3  loss (new)
    8261  1976-11-13  home  1:1  draw   (old)
    8267  1976-12-25  home  1:0  win    (old)
    8273  1977-02-01  away  2:0  win    (new name `יהוד החדשה`, the cup)

Volleyball has a club of 12 games (`sample.LONG_CLUB_GAMES`, T116), more than a page sends.
"""

import json
from datetime import date
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from maccabipedia.api.app import create_app
from maccabipedia.api.pages import opponent
from maccabipedia.api.pages.opponent import OpponentRows
from maccabipedia.api.parts.collectibles import NONE
from maccabipedia.api.parts.facts import Refs
from maccabipedia.api.schemas.common import GameSummary
from maccabipedia.api.schemas.opponent import OpponentPage, OpponentRow
from maccabipedia.api.store.store import Store
from maccabipedia.domain import existence, rules
from maccabipedia.domain.enums import Awarded, HomeAway, Penalties, Sport
from maccabipedia.domain.known import BoxscoreRows
from maccabipedia.domain.models import Competition, Game, Lineup, Person, Season, Team
from maccabipedia.text.names import UNKNOWN, match_key
from tests.api.facts import facts_of, venue_of
from tests.dataset.helpers import found_of
from tests.sample import (
    LONG_CLUB_GAMES,
    LONG_LIST_GAME,
    LONG_LIST_PLAYERS,
    NEW_NAME,
    NEW_NAME_GAMES,
    OLD_NAME,
    OLD_NAME_GAMES,
)

# --- The counting, on made-up rows -------------------------------------------------------------


def _ids(*games: object) -> list[int | None]:
    return [getattr(game, "id", None) for game in games]


SEASON = Season(id=5, label="1976/77", start_year=1976)


def _team(id: int, name: str, group_id: int = 1, country: str | None = None) -> Team:
    return Team(
        id=id, name=name, country=country, wiki_group=None, group_id=group_id, group_name="חדש"
    )


def _competition(id: int, name: str, group_id: int, *, official: bool = True) -> Competition:
    return Competition(
        id=id,
        name=name,
        current_name=None,
        is_league=True,
        is_cup=False,
        is_international=False,
        is_official=official,
        is_second_tier=False,
        shelf_rank=None,
        group_id=group_id,
    )


REFS = Refs(
    seasons={5: SEASON},
    teams={1: _team(1, "ישן", country="ישראל"), 2: _team(2, "חדש", country=None)},
    # 20 and 21 are one league under two names (group 20); 22 is a friendly
    competitions={
        20: _competition(20, "ליגה ישנה", 20),
        21: _competition(21, "ליגה חדשה", 20),
        22: _competition(22, "ידידות", 22, official=False),
        23: _competition(23, "גביע", 23),
    },
    venues={30: venue_of(30, "בלומפילד")},
)


def _game(
    id: int,
    day: int,
    score: tuple[int, int] | None,
    *,
    team: int = 1,
    competition: int = 20,
    place: HomeAway | None = HomeAway.HOME,
    penalties: Penalties | None = None,
    awarded: Awarded | None = None,
    fixture: str | None = None,
    won_title: bool = False,
) -> Game:
    return Game(
        id=id,
        season_id=5,
        played_on=date(1976, 9, day),
        kickoff=None,
        competition_id=competition,
        fixture=fixture,
        opponent_id=team,
        home_away=place,
        venue_id=None,
        crowd=None,
        score_maccabi=None if score is None else score[0],
        score_opponent=None if score is None else score[1],
        penalties=penalties,
        awarded=awarded,
        awarded_maccabi=None,
        awarded_opponent=None,
        won_title=won_title,
        wiki_page_id=9000 + id,
        wiki_page_name=f"משחק:{id}",
    )


def _page(
    games: list[Game],
    sport: Sport = Sport.FOOTBALL,
    boxes: dict[int, BoxscoreRows] | None = None,
    people: dict[int, Person] | None = None,
) -> OpponentPage:
    facts = facts_of(
        sport,
        refs=REFS,
        boxes=boxes or {},
        found=found_of(sport, games, boxes or {}),
        people=people or {},
    )
    rows = OpponentRows(facts, 1, list(REFS.teams.values()), games, NONE)
    return opponent.build_opponent(rows)


def test_a_club_with_one_name_has_only_the_view_of_all_names() -> None:
    page = _page([_game(1, 1, (1, 0))])
    assert [view.name for view in page.views] == [None]
    assert page.country == "ישראל" and page.name == "חדש"


def test_each_name_has_a_view_latest_game_first_and_the_country_follows_the_latest_name() -> None:
    page = _page([_game(1, 1, (1, 0)), _game(2, 2, (0, 0), team=2)])
    assert [view.name for view in page.views] == [None, "חדש", "ישן"]
    assert [view.record.games for view in page.views] == [2, 1, 1]
    assert page.country == "ישראל"  # the row with the latest name has none: any row's


def test_a_club_with_no_game_or_an_unknown_name_has_no_page() -> None:
    assert existence.club_games([], REFS.teams) == {}
    unknown = Team(id=3, name="x", country=None, wiki_group=None, group_id=3, group_name=UNKNOWN)
    refs = Refs(REFS.seasons, {3: unknown}, REFS.competitions, REFS.venues)
    games = [_game(1, 1, (1, 0), team=3)]
    assert existence.club_games(games, refs.teams) == {}


def test_the_index_has_official_games_only_and_no_page_for_friendlies_only() -> None:
    games = [_game(1, 1, (1, 0), competition=22), _game(2, 2, (1, 0), team=2)]
    official = rules.official_games(games, REFS.competitions)
    clubs = existence.club_games(official, REFS.teams)
    assert list(clubs) == [1]  # both teams are group 1 here
    assert [game.id for game in clubs[1]] == [2]
    friendlies = rules.official_games(games[:1], REFS.competitions)
    assert existence.club_games(friendlies, REFS.teams) == {}


def _box(game_id: int, *people: int) -> BoxscoreRows:
    return BoxscoreRows(
        season_start=2000,
        lineups=[
            Lineup.model_validate(
                {
                    "game_id": game_id,
                    "line": line,
                    "side": "maccabi",
                    "person_id": person,
                    "number": None,
                    "starter": True,
                    "captain": False,
                    "goalkeeper": None,
                    "played": None,
                }
            )
            for line, person in enumerate(people, start=1)
        ],
    )


def test_each_name_has_the_leaders_of_its_own_games_and_a_view_with_none_has_null() -> None:
    # Game 1 (name `ישן`): players 1 and 2; game 2 (name `חדש`): player 1 only; game 3 (`ישן`) has
    # no rows.
    games = [_game(1, 1, (1, 0)), _game(2, 2, (1, 0), team=2), _game(3, 3, (1, 0))]
    people = {n: Person(id=n, name=f"שחקן {n}") for n in (1, 2)}
    page = _page(games, boxes={1: _box(1, 1, 2), 2: _box(2, 1)}, people=people)

    def appearances(view: int) -> list[tuple[int, int]]:
        found = page.views[view].leaders
        assert found is not None
        item = next(i for i in found.kinds[0].lists if i.stat == "appearances")
        return [(row.person_id, row.value) for row in item.rows]

    assert appearances(0) == [(1, 2), (2, 1)]  # every name: 1 played twice, 2 once
    assert [view.name for view in page.views] == [None, "ישן", "חדש"]
    assert appearances(1) == [(1, 1), (2, 1)]  # `ישן`: games 1 and 3; a tie by name
    assert page.views[1].leaders is not None and page.views[2].leaders is not None
    assert [p.id for p in page.views[2].leaders.people] == [1]  # `חדש`: only the people shown
    assert _page([_game(1, 1, (1, 0))]).views[0].leaders is None  # no boxscore rows: null


def test_a_renamed_competition_is_one_row_with_its_latest_name_and_most_games_first() -> None:
    games = [
        _game(1, 1, (1, 0), competition=23),
        _game(2, 2, (0, 1), competition=20),
        _game(3, 3, (2, 2), competition=20),
        _game(4, 4, (2, 2), competition=21),  # the same league under its new name, the latest
    ]
    competitions = _page(games).views[0].competitions
    assert [(c.id, c.name, c.record.games) for c in competitions] == [
        (20, "ליגה חדשה", 3),
        (23, "גביע", 1),
    ]


def test_radius_joins_neutral_and_an_unknown_place_is_only_in_the_total() -> None:
    games = [
        _game(1, 1, (1, 0), place=HomeAway.RADIUS),
        _game(2, 2, (1, 0), place=HomeAway.NEUTRAL),
        _game(3, 3, (1, 0), place=None),
        _game(4, 4, (1, 0), place=HomeAway.HOME),
    ]
    view = _page(games).views[0]
    assert [(p.place, p.record.games) for p in view.places] == [("home", 1), ("neutral", 2)]
    assert view.record.games == 4


def test_a_game_with_no_result_counts_in_games_only() -> None:
    view = _page([_game(1, 1, None), _game(2, 2, (1, 0))]).views[0]
    assert (view.record.games, view.record.no_result, view.record.wins) == (2, 1, 1)


def test_five_games_have_no_memory_and_six_have() -> None:
    games = [_game(n, n, (1, 0)) for n in range(1, 7)]
    assert _page(games[:5]).views[0].memory is None
    assert _page(games).views[0].memory is not None


def test_a_name_with_few_games_has_no_memory_while_the_club_has() -> None:
    games = [_game(n, n, (1, 0)) for n in range(1, 7)] + [_game(7, 7, (1, 0), team=2)]
    old, new = _page(games).views[1], _page(games).views[2]
    assert (old.name, new.name) == ("חדש", "ישן")
    assert old.memory is None and new.memory is not None  # 1 game, 6 games


def test_the_biggest_win_goes_by_margin_then_our_score_then_the_latest() -> None:
    games = [
        _game(1, 1, (3, 1)),  # margin 2, we scored 3
        _game(2, 2, (2, 0)),  # margin 2, we scored 2
        _game(3, 3, (3, 1)),  # margin 2, we scored 3, later: the biggest
        _game(4, 4, (1, 0)),
        _game(5, 5, (0, 4)),  # margin 4, they scored 4
        _game(6, 6, (1, 3)),  # margin 2
    ]
    memory = _page(games).views[0].memory
    assert memory is not None
    assert _ids(memory.biggest_win, memory.biggest_loss) == [3, 5]
    assert _ids(memory.first, memory.last) == [1, 6]


def test_a_loss_ties_on_the_opponents_score_then_the_latest() -> None:
    games = [_game(1, 1, (0, 2)), _game(2, 2, (1, 3)), _game(3, 3, (0, 2))] + [
        _game(n, n, (1, 0)) for n in range(4, 7)
    ]
    memory = _page(games).views[0].memory
    assert memory is not None
    assert _ids(memory.biggest_loss) == [2]  # margin 2 each, they scored 3 in 2


def test_technical_results_unknown_scores_and_penalty_wins_are_no_biggest_games() -> None:
    games = [
        _game(1, 1, (1, 0)),
        _game(2, 2, None),
        _game(3, 3, (0, 0), awarded=Awarded.WIN),  # the technical 3:0 would be the biggest win
        _game(4, 4, (0, 0), awarded=Awarded.LOSS),
        _game(5, 5, (1, 1), penalties=Penalties.WON),
        _game(6, 6, (1, 1), penalties=Penalties.LOST),
    ]
    memory = _page(games).views[0].memory
    assert memory is not None
    assert _ids(memory.biggest_win, memory.biggest_loss) == [1, None]  # no loss: no card


def _listed(games: list[Game]) -> OpponentRow:
    """The club's row in the list."""
    facts = facts_of(Sport.FOOTBALL, refs=REFS, boxes={}, found=found_of(Sport.FOOTBALL, games, {}))
    rows = OpponentRows(facts, 1, list(REFS.teams.values()), games, NONE)
    return opponent.build_list(facts, [rows]).opponents[0]


def _listed_win(games: list[Game]) -> tuple[int, int, date] | None:
    won = _listed(games).biggest_win
    return None if won is None else (won.score.maccabi, won.score.opponent, won.played_on)


def test_the_lists_biggest_win_follows_the_pages_rule_even_with_few_games() -> None:
    tie = [_game(1, 1, (3, 1)), _game(2, 2, (2, 0)), _game(3, 3, (3, 1))]
    assert _listed_win(tie) == (3, 1, date(1976, 9, 3))  # the margin, our score, the latest
    assert _listed_win([_game(1, 1, (0, 1)), _game(2, 2, (1, 1))]) is None  # never won
    technical = [_game(1, 1, (0, 0), awarded=Awarded.WIN), _game(2, 2, None)]
    assert _listed_win(technical) is None


@pytest.mark.parametrize(
    ("game", "moments"),
    [
        (_game(1, 1, (1, 0), fixture="גמר", won_title=True), ["final", "title"]),
        (_game(1, 1, (0, 1), fixture="גמר"), ["final"]),
        (_game(1, 1, (1, 0), fixture="מחזור 30", won_title=True), ["title"]),  # a league's
        (_game(1, 1, (1, 0), fixture="חצי גמר"), []),
    ],
)
def test_the_list_says_a_final_and_a_title_won(game: Game, moments: list[str]) -> None:
    assert _listed([_game(2, 2, (1, 0)), game]).big_moments == moments


def test_the_list_says_where_they_met() -> None:
    places = [HomeAway.RADIUS, None, HomeAway.HOME]
    games = [_game(n, n, (1, 0), place=place) for n, place in enumerate(places, 1)]
    assert _listed(games).places == ["home", "neutral"]


def test_the_games_are_newest_first_with_the_season_and_the_competition_group() -> None:
    page = _page([_game(1, 1, (1, 0)), _game(2, 2, (1, 0), competition=21)])
    assert [game.id for game in page.games] == [2, 1]
    assert page.games[0].season.slug == "1976-77"
    assert page.games[0].competition_group_id == 20 and page.games[0].competition.id == 21


def test_the_page_sends_the_ten_newest_games_of_each_view_joined() -> None:
    # 11 games of `ישן` (1..11) then 11 of `חדש` (12..22): all views' newest 10 are 13..22, `ישן`'s
    # are 2..11, `חדש`'s are 13..22. Game 1 and game 12 are in no view's newest 10.
    games = [_game(n, n, (1, 0), team=1 if n <= 11 else 2) for n in range(1, 23)]
    page = _page(games)
    assert [game.id for game in page.games] == [*range(22, 12, -1), *range(11, 1, -1)]
    assert page.views[0].record.games == 22
    # 11 games of two names: each view has 10 or fewer of its own, so each sends all of them
    two = [_game(n, n, (1, 0), team=1 if n <= 3 else 2) for n in range(1, 12)]
    assert [game.id for game in _page(two).games] == [*range(11, 0, -1)]


# --- The pages, on the sample ------------------------------------------------------------------


def _group_of(store: Store, wiki_page: int) -> int:
    facts = store.model.facts(Sport.FOOTBALL)
    game = next(g for g in facts.games if g.wiki_page_id == wiki_page)
    return facts.refs.teams[game.opponent_id].group_id


def _club(store: Store) -> OpponentPage:
    page = store.opponent(Sport.FOOTBALL, _group_of(store, 8255))
    assert page is not None
    return page


def _numbers(view: object) -> tuple[int, int, int, int, int, int]:
    from maccabipedia.api.schemas.opponent import OpponentView

    assert isinstance(view, OpponentView)
    r = view.record
    return r.games, r.wins, r.draws, r.losses, r.scored, r.conceded


def test_the_club_of_two_names_has_its_seven_games(sample_store: Store) -> None:
    page = _club(sample_store)
    assert page.name == NEW_NAME and page.country == "ישראל"
    assert [view.name for view in page.views] == [None, NEW_NAME, OLD_NAME]
    # All: 4 wins (8256 8267 8273 8935), 2 draws (8255 8261), 1 loss (8953); goals
    # 1+2+1+1+2+1+2 = 10, conceded 1+0+1+0+0+0+3 = 5. The old name: 5 games, 3 wins, 2 draws,
    # goals 1+2+1+1+1 = 6, conceded 1+0+1+0+0 = 2. The new name: 8273 won 2:0, 8953 lost 2:3.
    assert _numbers(page.views[0]) == (7, 4, 2, 1, 10, 5)
    assert _numbers(page.views[2]) == (5, 3, 2, 0, 6, 2)
    assert _numbers(page.views[1]) == (2, 1, 0, 1, 4, 3)
    assert len(OLD_NAME_GAMES) + len(NEW_NAME_GAMES) == len(page.games) == 7


def test_the_competitions_and_places_of_the_club(sample_store: Store) -> None:
    view = _club(sample_store).views[0]
    # League 6 games (3 wins, 2 draws, 1 loss), the State Cup 1 (a win).
    assert [(c.name, c.record.games, c.record.wins) for c in view.competitions] == [
        ("ליגה לאומית", 6, 3),
        ("גביע המדינה", 1, 1),
    ]
    # Home: 8255 8261 8267 8953 (1 win, 2 draws, 1 loss); away: 8256 8273 8935 (3 wins).
    assert [(p.place, p.record.games, p.record.wins) for p in view.places] == [
        ("home", 4, 1),
        ("away", 3, 3),
    ]


def test_the_memory_games_of_the_club(sample_store: Store) -> None:
    page = _club(sample_store)
    by_page = {g.id: g for g in page.games}
    memory = page.views[0].memory
    assert memory is not None

    def wiki(found_game: GameSummary | None) -> int:
        assert found_game is not None
        game = sample_store.game(Sport.FOOTBALL, found_game.id)
        assert game is not None
        return game.wiki_page_id

    # 8256 and 8273 are both 2:0: the latest is the biggest win. One loss: 8953.
    assert wiki(memory.biggest_win) == 8273 and wiki(memory.biggest_loss) == 8953
    assert (wiki(memory.first), wiki(memory.last)) == (8255, 8953)
    assert set(by_page) >= set(_ids(memory.first, memory.last))
    assert page.views[2].memory is None  # the old name has 5 games


def test_the_games_are_all_official_and_newest_first(sample_store: Store) -> None:
    page = _club(sample_store)
    assert [game.played_on for game in page.games] == sorted(
        (game.played_on for game in page.games), reverse=True
    )
    assert all(game.competition.official for game in page.games)


def test_a_radius_game_is_a_neutral_place(sample_store: Store) -> None:
    page = sample_store.opponent(Sport.FOOTBALL, _group_of(sample_store, 8963))
    assert page is not None and page.views[0].record.games == 1
    assert [(p.place, p.record.games) for p in page.views[0].places] == [("neutral", 1)]


def test_a_member_id_is_no_page_and_nor_are_friendlies_unknown_or_other_sports(
    sample_store: Store, sample: Path
) -> None:
    store = sample_store
    teams = json.loads((sample / "static" / "football" / "teams.json").read_text("utf-8"))
    member = next(t for t in teams if t["name"] == NEW_NAME)
    assert member["id"] != member["group_id"]
    assert store.opponent(Sport.FOOTBALL, member["id"]) is None
    assert store.opponent(Sport.FOOTBALL, member["group_id"]) is not None
    assert store.opponent(Sport.FOOTBALL, _group_of(store, 23837)) is None  # a friendly only
    assert store.opponent(Sport.FOOTBALL, -5) is None
    assert store.opponent(Sport.BASKETBALL, member["group_id"]) is None
    assert store.opponent(Sport.VOLLEYBALL, 10**9) is None


def test_the_page_list_and_the_game_say_who_has_a_page(sample_store: Store) -> None:
    club = _group_of(sample_store, 8255)
    football = next(s for s in sample_store.pages().sports if s.sport is Sport.FOOTBALL)
    assert club in football.opponents
    assert _group_of(sample_store, 23837) not in football.opponents
    assert football.opponents == sorted(football.opponents)
    games = sample_store.model.facts(Sport.FOOTBALL).games
    flags = {g.wiki_page_id: sample_store.game(Sport.FOOTBALL, g.id) for g in games}
    assert flags[8273] is not None and flags[8273].opponent_has_page
    assert flags[23837] is not None and not flags[23837].opponent_has_page


def test_a_long_list_is_cut_on_the_page_and_whole_in_its_own_answer(sample_store: Store) -> None:
    facts = sample_store.model.facts(Sport.VOLLEYBALL)
    ids = {game.wiki_page_id: game.id for game in facts.games}
    newest_first = [ids[page] for page in reversed(LONG_CLUB_GAMES)]
    club = facts.refs.teams[
        next(g for g in facts.games if g.wiki_page_id == LONG_CLUB_GAMES[0]).opponent_id
    ].group_id
    page = sample_store.opponent(Sport.VOLLEYBALL, club)
    every = sample_store.opponent_games(Sport.VOLLEYBALL, club)
    assert page is not None and every is not None
    assert page.views[0].record.games == 12
    assert [game.id for game in every.games] == newest_first
    assert page.games == every.games[:10]
    # the two cup games are the oldest: the page sends neither
    assert [game.competition.kind for game in every.games[10:]] == ["cup", "cup"]
    assert [row.record.games for row in page.views[0].competitions] == [10, 2]
    assert sample_store.opponent_games(Sport.FOOTBALL, -5) is None


@pytest.mark.parametrize("sport", [Sport.BASKETBALL, Sport.VOLLEYBALL])
def test_the_other_sports_answer_for_their_listed_clubs(sample_store: Store, sport: Sport) -> None:
    listed = next(s for s in sample_store.pages().sports if s.sport is sport).opponents
    assert listed
    for club in listed:
        page = sample_store.opponent(sport, club)
        assert page is not None and page.sport is sport and page.id == club
        view = page.views[0]
        assert sum(c.record.games for c in view.competitions) == view.record.games


# --- The list of every club (T58) ---------------------------------------------------------------


@pytest.mark.parametrize("sport", list(Sport))
def test_the_list_has_every_club_with_a_page_and_its_own_numbers(
    sample_store: Store, sport: Sport
) -> None:
    listed = sample_store.opponents(sport)
    pages = next(s for s in sample_store.pages().sports if s.sport is sport).opponents
    assert listed.sport is sport and sorted(row.id for row in listed.opponents) == pages
    assert [row.record.games for row in listed.opponents] == sorted(
        (row.record.games for row in listed.opponents), reverse=True
    )
    for row in listed.opponents:
        page = sample_store.opponent(sport, row.id)
        every = sample_store.opponent_games(sport, row.id)
        assert page is not None and every is not None
        games = every.games
        assert (row.name, row.country, row.record) == (
            page.name,
            page.country,
            page.views[0].record,
        )
        assert row.first_year == games[-1].played_on.year
        assert row.last_game == games[0].played_on
        assert set(row.kinds) == {game.competition.kind for game in games}
        assert row.decades == sorted({g.season.start_year // 10 * 10 for g in games})
        newest = sample_store.seasons(sport)[-1].season.id
        assert row.this_season == any(game.season.id == newest for game in games)


def test_the_club_of_two_names_is_one_row_found_by_both(sample_store: Store) -> None:
    rows = sample_store.opponents(Sport.FOOTBALL).opponents
    club = next(row for row in rows if row.id == _group_of(sample_store, 8255))
    assert club.name == NEW_NAME and club.kinds == ["league", "cup"]
    assert club.search == f"{match_key(NEW_NAME)} {match_key(OLD_NAME)}"
    assert _group_of(sample_store, 23837) not in {row.id for row in rows}  # a friendly only
    assert any(row.this_season for row in rows) and not all(row.this_season for row in rows)


# The full list of a card (T97): the sample's club of the one game 23940, where 33 Maccabi players
# have one appearance each (`sample.LONG_LIST_PLAYERS`).
def _long_list_path(store: Store) -> str:
    return f"/api/sports/football/opponents/{_group_of(store, LONG_LIST_GAME)}/leaders"


def test_the_full_list_is_everyone_and_starts_with_the_pages_rows(
    sample_store: Store,
) -> None:
    club = _group_of(sample_store, LONG_LIST_GAME)
    page = sample_store.opponent(Sport.FOOTBALL, club)
    assert page is not None
    block = page.views[0].leaders
    assert block is not None
    sent = next(i for i in block.kinds[0].lists if i.stat == "appearances")
    assert (sent.count, len(sent.rows)) == (33, 30)
    full = sample_store.opponent_leaders(Sport.FOOTBALL, club, "all", "appearances", None)
    assert full is not None
    assert (full.list.count, len(full.list.rows)) == (33, 33)
    assert full.list.rows[:30] == sent.rows
    assert [person.id for person in full.people] == sorted(row.person_id for row in full.list.rows)
    names = {person.id: person.name for person in full.people}
    assert [names[row.person_id] for row in full.list.rows] == list(LONG_LIST_PLAYERS)


def test_the_full_list_of_one_name_is_of_its_games_only(sample_store: Store) -> None:
    club = _group_of(sample_store, 8255)
    every = sample_store.opponent_leaders(Sport.FOOTBALL, club, "all", "goals", None)
    old = sample_store.opponent_leaders(Sport.FOOTBALL, club, "all", "goals", OLD_NAME)
    assert every is not None and old is not None
    assert [row.value for row in every.list.rows] == [3]
    assert [row.value for row in old.list.rows] == [1]


def test_the_full_list_route_answers_and_refuses(sample_store: Store) -> None:
    path = _long_list_path(sample_store)
    with TestClient(create_app(lambda: sample_store)) as client:
        good = client.get(f"{path}/all/appearances")
        assert good.status_code == 200 and len(good.json()["list"]["rows"]) == 33
        for bad in (
            f"{path.replace('/football/', '/tennis/')}/all/appearances",
            "/api/sports/football/opponents/999999/leaders/all/appearances",
            f"{path}/friendly/appearances",
            f"{path}/all/salary",
            f"{path}/all/rebounds",  # a list of another sport
            f"{path}/international/appearances",  # a kind with no game
            f"{path}/all/appearances?name=אין כזה",
        ):
            assert client.get(bad).status_code == 404, bad
