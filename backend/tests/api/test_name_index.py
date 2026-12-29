"""`NameIndex`: what `find` and `one` answer, over invented rows and over the sample."""

from maccabipedia.api.parts.name_index import Entry, NameIndex
from maccabipedia.api.store.store import Store
from maccabipedia.domain.enums import Sport
from maccabipedia.text.names import match_key, search_text

F, B = Sport.FOOTBALL, Sport.BASKETBALL


def player(person_id: int, name: str, *sports: Sport, foreign: str | None = None) -> Entry:
    keys = frozenset({match_key(name)})
    return Entry("player", sports or (F,), person_id, None, name, keys, search_text(name, foreign))


def club(group_id: int, *names: str) -> Entry:
    keys = frozenset(map(match_key, names))
    return Entry("club", (F,), group_id, None, names[0], keys, search_text(*names))


INDEX = NameIndex(
    [
        player(8, "אבי כהן"),
        player(7, "אבי כהן"),
        player(9, "אבי כהן", B),
        player(5, "ג'ון ד\"ר", F, B, foreign="John Doctor"),
        club(3, "הפועל אבי", "הפועל ישן"),
    ]
)


def found(entries: list[Entry]) -> list[tuple[str, int | None]]:
    return [(entry.kind, entry.id) for entry in entries]


def test_find_keeps_everyone_of_a_name_by_kind_name_and_id() -> None:
    assert found(INDEX.find("אבי")) == [("club", 3), ("player", 7), ("player", 8), ("player", 9)]
    assert found(INDEX.find("אבי", kinds={"player"}, sport=F)) == [("player", 7), ("player", 8)]
    assert found(INDEX.find("אבי", sport=B)) == [("player", 9)]


def test_find_ignores_quotes_and_looks_in_the_other_names() -> None:
    assert found(INDEX.find("גון דר")) == [("player", 5)]
    assert found(INDEX.find("john doc")) == [("player", 5)]
    assert found(INDEX.find("ישן")) == [("club", 3)]
    assert INDEX.find("") == INDEX.find("  '' ") == []


def test_one_is_the_only_holder_of_an_exact_name() -> None:
    assert INDEX.one("אבי כהן", kinds={"player"}, sport=F) is None  # two hold it
    basketball = INDEX.one("אבי כהן", sport=B)
    assert basketball is not None and basketball.id == 9
    old = INDEX.one("הפועל ישן")
    assert old is not None and old.id == 3
    assert INDEX.one("הפועל") is None  # part of a name is no name
    assert INDEX.one("John Doctor") is None  # searched, but not his name


def test_the_loaded_index_has_an_entry_for_every_address_once(sample_store: Store) -> None:
    index = sample_store.model.name_index()
    listed = sample_store.pages()
    entries = index._entries
    assert sorted(e.id for e in entries if e.kind == "player" and e.id) == listed.players
    assert sorted(e.id for e in entries if e.kind == "song" and e.id) == listed.songs
    for sport in listed.sports:
        of_sport = [e for e in entries if sport.sport in e.sports]
        assert sorted(e.id for e in of_sport if e.kind == "club" and e.id) == sport.opponents
        assert sorted(e.slug for e in of_sport if e.slug) == sorted(sport.seasons)
