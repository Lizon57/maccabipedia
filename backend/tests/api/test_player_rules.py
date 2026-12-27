"""`api/player.py` over small hand-made careers (T29): the rules the sample cannot reach."""

from datetime import date, timedelta

from maccabipedia.api.assemble import Refs
from maccabipedia.api.player import SportView, build_player, player_appearances
from maccabipedia.domain.appearances import Found
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.known import BoxscoreRows
from maccabipedia.domain.models import (
    Achievement,
    Competition,
    Game,
    Lineup,
    Person,
    Season,
    Team,
    Venue,
)
from maccabipedia.domain.season_slug import season_years
from tests.dataset.helpers import found_of, make_game

PLAYER = 1
LEAGUE = Competition(
    id=1,
    name="ליגה",
    current_name=None,
    is_league=True,
    is_cup=False,
    is_international=False,
    is_official=True,
    is_second_tier=False,
    shelf_rank=1,
    group_id=1,
)
SEASONS = {
    1: Season(id=1, label="2020/21", start_year=2020),
    2: Season(id=2, label="2021/22", start_year=2021),
    3: Season(id=3, label="2022/23", start_year=2022),
}
REFS = Refs(
    seasons=SEASONS,
    teams={
        1: Team(id=1, name="יריבה", country=None, wiki_group=None, group_id=1, group_name="יריבה")
    },
    competitions={1: LEAGUE},
    venues={1: Venue(id=1, name="אצטדיון", group_id=1)},
)
PERSON = Person(id=PLAYER, name="שחקן", is_stub=False, stub_sport=None)


def career(captain_games: dict[int, int]) -> tuple[list[Game], dict[int, BoxscoreRows]]:
    """A football player who starts every game: ``captain_games`` season id -> games, the first
    ``n`` of which he captains (the rest he plays as a plain player)."""
    games: list[Game] = []
    boxes: dict[int, BoxscoreRows] = {}
    for season_id, count in {1: 6, 2: 6, 3: 1}.items():
        for index in range(count):
            game_id = len(games) + 1
            played = date(2019 + season_id, 9, 1) + timedelta(days=7 * index)
            games.append(
                make_game(
                    id=game_id,
                    season_id=season_id,
                    played_on=played.isoformat(),
                    score_maccabi=1,
                    score_opponent=0,
                )
            )
            boxes[game_id] = BoxscoreRows(
                season_start=2000,
                lineups=[
                    Lineup(
                        game_id=game_id,
                        line=1,
                        side="maccabi",
                        person_id=PLAYER,
                        number=7,
                        starter=True,
                        captain=index < captain_games[season_id],
                        goalkeeper=False,
                        played=None,
                    )
                ],
            )
    return games, boxes


def view(found: Found, stored: dict[str, set[int]]) -> SportView:
    return SportView(
        refs=REFS,
        found=found,
        profiles={},
        known_seasons={season_years(s.label) for s in SEASONS.values()},
        shelves={
            1: [
                Achievement(
                    season_id=1,
                    competition_id=1,
                    edition=None,
                    result="זכיה",
                    wiki_page_id=1,
                    wiki_page_name="x",
                )
            ]
        },
        captains=stored,
        pages={PLAYER},
    )


def test_a_captain_is_the_season_pages_or_a_lineup_captain_in_more_than_five_games() -> None:
    games, boxes = career({1: 6, 2: 5, 3: 0})
    stored = {"2022-23": {PLAYER}}  # the third season's page names him; the first has 6 games
    found = found_of(Sport.FOOTBALL, games, boxes)
    page = build_player(
        Sport.FOOTBALL,
        PERSON,
        player_appearances(PLAYER, games, found),
        view(found, stored),
        [],
        None,
    )
    assert page is not None
    seasons = [s for period in page.periods for s in period.seasons]
    # 6 captain games: yes; 5: no (the rule is "more than 5"); 0 but on the page: yes
    assert [(s.season.label, s.captain) for s in seasons] == [
        ("2020/21", True),
        ("2021/22", False),
        ("2022/23", True),
    ]
    assert page.captain
    assert [s.titles for s in seasons] == [1, 0, 0]  # the league title of the first season
    assert len(page.periods) == 1 and page.periods[0].current
    assert (page.total.games, page.total.wins, page.numbers) == (13, 13, [7])

    plain_games, plain_boxes = career({1: 5, 2: 5, 3: 0})
    plain = found_of(Sport.FOOTBALL, plain_games, plain_boxes)
    nobody = build_player(
        Sport.FOOTBALL,
        PERSON,
        player_appearances(PLAYER, plain_games, plain),
        view(plain, {}),
        [],
        None,
    )
    assert nobody is not None and not nobody.captain
