"""The tickets portal's answer (T183), on the sample: its items are in `tests/sample_items.py`."""

from datetime import date

from maccabipedia.api.schemas.tickets import TicketItem, TicketList
from maccabipedia.api.store.store import Store
from maccabipedia.domain.enums import Sport


def by_page(found: TicketList) -> dict[int, TicketItem]:
    return {item.wiki_page_id: item for item in found.items}


def test_every_ticket_and_season_card_newest_first(sample_store: Store) -> None:
    found = sample_store.tickets(Sport.FOOTBALL)
    # 22-08-2021, 10-07-2021, 15-07-1977, 01-02-1977, 09-10-1976, 18-09-1976; the card of 1993/94
    # (and 1976/77) stands at 01-08-1993. No poster, programme or scarf.
    assert [item.wiki_page_id for item in found.items] == [
        23948, 92005, 64383, 92007, 92004, 59485, 92002,
    ]  # fmt: skip


def test_a_ticket_with_no_game_one_of_two_games_and_a_card_of_two_seasons(
    sample_store: Store,
) -> None:
    items = by_page(sample_store.tickets(Sport.FOOTBALL))
    alone = items[92004]
    assert (alone.played_on, alone.seasons, alone.games) == (date(1977, 2, 1), ["1976/77"], [])
    assert "1.2.1977" in alone.search and "1 בפברואר 1977" in alone.search
    two = items[92002]
    assert [game.played_on for game in two.games] == [date(1976, 9, 18), date(1976, 10, 2)]
    assert two.played_on == date(1976, 9, 18)
    card = items[64383]
    assert (card.kind, card.played_on, card.seasons) == (
        "season_card",
        None,
        ["1976/77", "1993/94"],
    )


def test_the_posters_are_a_list_of_their_own(sample_store: Store) -> None:
    found = sample_store.posters(Sport.FOOTBALL)
    # 01-08-2021 and 20-09-1993 have no game: their file's date. 13-11-1976 and 18-09-1976 (game
    # 8254, whose day stands for the file's 20-08-1976). The poster of 1930 is in no season: not
    # held.
    assert [item.wiki_page_id for item in found.items] == [92032, 92035, 92034, 20746]
    assert {item.kind for item in found.items} == {"poster"}
    assert [len(item.games) for item in found.items] == [0, 0, 0, 1]


def test_a_friendly_is_in_no_group_and_an_official_game_in_its_own(sample_store: Store) -> None:
    items = by_page(sample_store.tickets(Sport.FOOTBALL))
    assert items[92005].games[0].group is None  # the friendly of 10-07-2021
    assert items[59485].games[0].group == "league"


def test_the_clubs_are_those_of_the_items_games_by_name(sample_store: Store) -> None:
    found = sample_store.tickets(Sport.FOOTBALL)
    used = {game.club_id for item in found.items for game in item.games}
    assert {club.id for club in found.clubs} == used
    assert [club.name for club in found.clubs] == sorted(club.name for club in found.clubs)


def test_every_season_of_an_item_is_found_by_its_short_spelling(sample_store: Store) -> None:
    items = by_page(sample_store.tickets(Sport.FOOTBALL))
    words = items[64383].search.split()  # the card of 1976/77 and 1993/94
    assert {"76/77", "93/94"} <= set(words)
    ticket = items[59485].search.split()  # 09-10-1976
    assert "76/77" in ticket and "93/94" not in ticket
