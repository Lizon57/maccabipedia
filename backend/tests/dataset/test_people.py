"""The shared people table: which spelling of one person is shown (T32)."""

from maccabipedia.dataset.ids import IdRegistry
from maccabipedia.dataset.tables.people import People
from maccabipedia.domain.enums import Sport


def names(people: People) -> list[str]:
    registry = IdRegistry()
    registry.assign(people.keys())
    return [person.name for person in people.rows(registry)]


def test_the_spelling_with_a_geresh_wins_whichever_comes_first() -> None:
    first = People()
    first.note(Sport.FOOTBALL, "opponent", "רוני מוסקוביץ")
    first.note(Sport.FOOTBALL, "opponent", "רוני מוסקוביץ'")
    second = People()
    second.note(Sport.FOOTBALL, "opponent", "רוני מוסקוביץ'")
    second.note(Sport.FOOTBALL, "opponent", "רוני מוסקוביץ")
    assert names(first) == names(second) == ["רוני מוסקוביץ'"]
    assert len(first.keys()) == 1  # one person


def test_other_differences_keep_the_first_spelling_met() -> None:
    people = People()
    people.note(Sport.FOOTBALL, "maccabi", "Danny Cohen")
    people.note(Sport.FOOTBALL, "maccabi", "danny cohen")  # the same key, no quote more
    assert names(people) == ["Danny Cohen"]


def test_a_stuck_bracket_gets_its_space_and_the_key_stays() -> None:
    people = People()
    key = people.note(Sport.FOOTBALL, "opponent", "אלי כהן(החיפאי)")
    people.note(Sport.FOOTBALL, "opponent", "(לא ידוע)")
    assert sorted(names(people)) == ["(לא ידוע)", "אלי כהן (החיפאי)"]
    assert key.endswith("אלי כהן(החיפאי)")
