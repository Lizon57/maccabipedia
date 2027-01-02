"""`NameIndex`: what `one` answers, over invented rows."""

from maccabipedia.api.parts.name_index import Entry, NameIndex
from maccabipedia.domain.enums import Sport

F, B = Sport.FOOTBALL, Sport.BASKETBALL


def player(person_id: int, name: str, *sports: Sport) -> Entry:
    return Entry("player", sports or (F,), person_id, None, name)


INDEX = NameIndex(
    [
        player(8, "אבי כהן"),
        player(7, "אבי כהן"),
        player(9, "אבי כהן", B),
        player(5, "ג'ון ד\"ר", F, B),
        Entry("season", (F,), None, "1976-77", "1976/77"),
    ]
)


def test_one_is_the_only_holder_of_an_exact_name() -> None:
    assert INDEX.one("אבי כהן", kinds={"player"}, sport=F) is None  # two hold it
    basketball = INDEX.one("אבי כהן", sport=B)
    assert basketball is not None and basketball.id == 9
    quoted = INDEX.one("גון דר")  # quotes are no part of a name
    assert quoted is not None and quoted.id == 5
    season = INDEX.one("1976/77", kinds={"season"}, sport=F)
    assert season is not None and season.slug == "1976-77"
    assert INDEX.one("אבי") is None  # part of a name is no name
