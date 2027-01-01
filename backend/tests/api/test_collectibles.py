"""The collectible numbers (T57): the counting on made-up rows, the pages on the sample.

The sample's items and their games are in `tests/sample_items.py`; the numbers here are worked out
from that table by hand.

Football seasons: 1976/77 4 tickets and 2 posters; 2021/22 2 tickets and 1 poster; 1993/94 1
poster, 3 programmes and 1 scarf; 1947/48 none. Season cards:
1976/77 1, 1993/94 1 (one picture of two seasons), 2011/12 2, volleyball 2022/23 1.
Clubs (by one of their games): `הפועל יהוד` (8255)
2 tickets, 2 programmes, 1 scarf; `מכבי חיפה` (8254) 1 ticket, 1 poster, 1 programme;
`הפועל ירושלים` (23940) 1 ticket; `נאק ברדה` (23837, a friendly only) has no page.
"""

from datetime import date

import pytest

from maccabipedia.api.parts import collectibles
from maccabipedia.api.parts.facts import Refs
from maccabipedia.api.schemas.common import Collectibles
from maccabipedia.api.schemas.game import GameItem
from maccabipedia.api.store.store import Store
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import Game, Item, Season, Team
from tests.api.facts import venue_of
from tests.dataset.helpers import make_game


def item(kind: str, seasons: list[int], games: list[int], page: int = 1) -> Item:
    return Item.model_validate(
        {
            "kind": kind,
            "season_ids": seasons,
            "game_ids": games,
            "file_date": None,
            "files": [{"wiki_page_id": page, "wiki_page_name": f"קובץ:{page}"}],
        }
    )


def club(id: int, group: int) -> Team:
    return Team(id=id, name=f"c{id}", country=None, wiki_group=None, group_id=group, group_name="x")


REFS = Refs(
    seasons={1: Season(id=1, label="2000/01", start_year=2000)},
    teams={1: club(1, 1), 2: club(2, 1), 3: club(3, 3)},  # 1 and 2 are one club under two names
    competitions={},
    venues={9: venue_of(9, "v")},
)


def played(id: int, team: int) -> Game:
    return make_game(
        id=id, opponent_id=team, wiki_page_id=id, played_on=date(2000, 9, 1).isoformat()
    )


GAMES = {1: played(1, 1), 2: played(2, 2), 3: played(3, 3)}


def test_a_games_items_are_by_kind_then_by_page() -> None:
    rows = [
        item("scarf", [1], [1], 2),
        item("poster", [1], [1], 3),
        item("ticket", [1], [1, 2], 9),  # one ticket for two games is on both pages
        item("ticket", [1], [1], 4),
        item("ticket", [1], [], 5),  # no known game: on no page
    ]
    ticket = GameItem(kind="ticket", wiki_page_id=9)
    assert collectibles.by_game(rows) == {
        1: [
            GameItem(kind="ticket", wiki_page_id=4),
            ticket,
            GameItem(kind="poster", wiki_page_id=3),
            GameItem(kind="scarf", wiki_page_id=2),
        ],
        2: [ticket],
    }


def test_an_item_counts_once_in_each_of_its_seasons() -> None:
    rows = [
        item("ticket", [1, 2], [], 1),
        item("ticket", [1], [], 2),
        item("scarf", [2], [], 3),
        item("program", [1, 1], [], 4),  # a season twice in a row is still one season
        item("season_card", [2], [], 5),
    ]
    assert collectibles.by_season(rows) == {
        1: Collectibles(poster=0, ticket=2, program=1, scarf=0, season_card=0),
        2: Collectibles(poster=0, ticket=1, program=0, scarf=1, season_card=1),
    }
    assert collectibles.by_season([]) == {}


def test_an_item_counts_once_for_a_club_under_all_its_names_and_once_for_each_club() -> None:
    rows = [
        item("ticket", [1], [1, 2, 3], 1),  # two names of club 1, and club 3: once each
        item("poster", [1], [2], 2),
        item("ticket", [1], [], 3),  # no game: no club
        item("ticket", [1], [99], 4),  # a game of another sport: no club
    ]
    assert collectibles.by_club(rows, GAMES, REFS) == {
        1: Collectibles(poster=1, ticket=1, program=0, scarf=0, season_card=0),
        3: Collectibles(poster=0, ticket=1, program=0, scarf=0, season_card=0),
    }


# --- the sample ------------------------------------------------------------------------------


def numbers(page: Collectibles) -> tuple[int, int, int, int]:
    return page.poster, page.ticket, page.program, page.scarf


@pytest.mark.parametrize(
    ("sport", "slug", "poster", "ticket", "program", "scarf"),
    [
        (Sport.FOOTBALL, "1976-77", 2, 4, 0, 0),
        (Sport.FOOTBALL, "2021-22", 1, 2, 0, 0),
        (Sport.FOOTBALL, "1993-94", 1, 0, 3, 1),
        (Sport.FOOTBALL, "1947-48", 0, 0, 0, 0),  # a season with games and no item
        (Sport.BASKETBALL, "2011-12", 0, 4, 0, 0),
        (Sport.BASKETBALL, "2025-26", 0, 1, 0, 0),
        (Sport.BASKETBALL, "1976-77", 1, 0, 0, 0),
        (Sport.VOLLEYBALL, "1997-98", 0, 1, 0, 0),
        (Sport.VOLLEYBALL, "2022-23", 0, 1, 1, 0),
        (Sport.VOLLEYBALL, "1976-77", 1, 0, 0, 0),
        (Sport.VOLLEYBALL, "1972-73", 0, 0, 0, 0),
    ],
)
def test_the_season_pages_of_the_sample(
    sample_store: Store,
    sport: Sport,
    slug: str,
    poster: int,
    ticket: int,
    program: int,
    scarf: int,
) -> None:
    page = sample_store.season_games(sport, slug)
    assert page is not None
    assert numbers(page.collectibles) == (poster, ticket, program, scarf)


def group_of(store: Store, sport: Sport, wiki_page: int) -> int:
    facts = store.model.facts(sport)
    found = next(g for g in facts.games if g.wiki_page_id == wiki_page)
    return facts.refs.teams[found.opponent_id].group_id


@pytest.mark.parametrize(
    ("sport", "wiki_page", "poster", "ticket", "program", "scarf"),
    [
        (Sport.FOOTBALL, 8255, 0, 2, 2, 1),  # `הפועל יהוד` and `יהוד החדשה`, one club
        (Sport.FOOTBALL, 8254, 1, 1, 1, 0),
        (Sport.FOOTBALL, 23940, 0, 1, 0, 0),
        (Sport.FOOTBALL, 8963, 0, 0, 0, 0),  # a page, and no item
        (Sport.BASKETBALL, 53932, 0, 1, 0, 0),
        (Sport.BASKETBALL, 53944, 0, 1, 0, 0),
        (Sport.BASKETBALL, 52229, 1, 0, 0, 0),
        (Sport.VOLLEYBALL, 38287, 0, 2, 1, 0),  # two names, `הפועל מטה אשר` and `.../עכו`
    ],
)
def test_the_opponent_pages_of_the_sample(
    sample_store: Store,
    sport: Sport,
    wiki_page: int,
    poster: int,
    ticket: int,
    program: int,
    scarf: int,
) -> None:
    page = sample_store.opponent(sport, group_of(sample_store, sport, wiki_page))
    assert page is not None
    assert numbers(page.collectibles) == (poster, ticket, program, scarf)


def test_a_club_of_friendlies_only_has_no_page_though_its_ticket_is_counted(
    sample_store: Store,
) -> None:
    club_id = group_of(sample_store, Sport.FOOTBALL, 23837)
    assert sample_store.opponent(Sport.FOOTBALL, club_id) is None
    page = sample_store.season_games(Sport.FOOTBALL, "2021-22")
    assert page is not None and page.collectibles.ticket == 2  # the friendly's ticket is in it


@pytest.mark.parametrize(
    ("sport", "slug", "cards"),
    [
        (Sport.FOOTBALL, "1976-77", 1),  # one picture, so each of its two seasons has it
        (Sport.FOOTBALL, "1993-94", 1),
        (Sport.FOOTBALL, "2021-22", 0),
        (Sport.BASKETBALL, "2011-12", 2),
        (Sport.VOLLEYBALL, "2022-23", 1),
    ],
)
def test_the_season_cards_of_the_samples_season_pages(
    sample_store: Store, sport: Sport, slug: str, cards: int
) -> None:
    page = sample_store.season_games(sport, slug)
    assert page is not None
    assert page.collectibles.season_card == cards
