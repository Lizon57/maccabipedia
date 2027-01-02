"""`GET /library` and `/library/{id}` over the sample (T194); its items: `sample_library.py`."""

from maccabipedia.api.schemas.library import LibraryPage
from maccabipedia.api.store.store import Store
from maccabipedia.domain.enums import Sport


def item(store: Store, wiki_page_id: int) -> LibraryPage:
    row = next(row for row in store.library().items if row.wiki_page_id == wiki_page_id)
    found = store.library_item(row.id)
    assert found is not None
    return found


def test_both_branches_newest_first(sample_store: Store) -> None:
    rows = sample_store.library().items
    assert [row.wiki_page_id - 910000 for row in rows] == [3, 5, 1, 6, 4, 2]
    assert sorted(row.id for row in rows) == sample_store.pages().library


def test_a_biography_leads_to_the_player_else_the_coach(sample_store: Store) -> None:
    book = item(sample_store, 910001)
    assert book.person is not None and (book.person.page, book.person.name) == ("player", "חלוץ")
    assert book.person.id in sample_store.pages().players and book.person.career.games > 0
    assert book.season is None
    coach = item(sample_store, 910002).person
    assert coach is not None and coach.page == "coach" and coach.career.games == 1
    basketball = item(sample_store, 910005).person
    assert basketball is not None and (basketball.page, basketball.name) == ("player", "שחקן 1")


def test_the_text_links_to_pages_and_the_shelf_is_of_its_branch(sample_store: Store) -> None:
    book = item(sample_store, 910001)
    link = book.description[0].runs[1].link
    assert link is not None and link.kind == "player"
    assert [block.kind for block in book.description] == [
        "paragraph",
        "paragraph",
        "quote",
        "paragraph",
    ]
    assert [row.wiki_page_id for row in book.more] == [910002]


def test_a_season_review_leads_to_its_branchs_season(sample_store: Store) -> None:
    for wiki_page_id, sport in ((910004, "football"), (910006, "basketball")):
        page = item(sample_store, wiki_page_id)
        assert page.sport.value == sport and page.person is None and page.more == []
        assert page.season is not None and page.season.slug == "1976-77"
        summaries = sample_store.seasons(page.sport)
        summary = next(s for s in summaries if s.season.slug == "1976-77")
        assert (page.season.games, page.season.titles) == (
            summary.record.games,
            len(summary.titles),
        )


def test_a_text_links_to_a_bare_season_and_to_another_item(sample_store: Store) -> None:
    links = [run.link for run in item(sample_store, 910003).description[0].runs]
    found = [(link.kind, link.slug or link.id) for link in links if link is not None]
    # a year alone is no season
    assert found == [("season", "1976-77"), ("library", item(sample_store, 910001).id)]


def test_a_person_and_a_season_have_their_items(sample_store: Store) -> None:
    writer = item(sample_store, 910001).person
    trainer = item(sample_store, 910002).person
    assert writer is not None and trainer is not None
    player, coach = sample_store.player(writer.id), sample_store.coach(trainer.id)
    assert player is not None and [row.wiki_page_id for row in player.library] == [910001]
    assert coach is not None and [row.wiki_page_id for row in coach.library] == [910002]
    for sport, pages in ((Sport.FOOTBALL, [910004]), (Sport.BASKETBALL, [910006])):
        season = sample_store.season_games(sport, "1976-77")
        assert season is not None and [row.wiki_page_id for row in season.library] == pages


def test_an_unknown_item_is_none(sample_store: Store) -> None:
    assert sample_store.library_item(1) is None
