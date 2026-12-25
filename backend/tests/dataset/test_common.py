import pytest

from maccabipedia.dataset.tables.common import page_id_of, unescape_row

BAD_ENTITY = "x&amp;amp;amp;amp;quot;y"


def test_unescape_row_refuses_an_entity_left_after_three_passes() -> None:
    with pytest.raises(ValueError, match="entity"):
        unescape_row({"Opponent": BAD_ENTITY})
    assert unescape_row({"a": "&quot;", "n": 1, "l": ["&amp;"], "x": None}) == {
        "a": '"',
        "n": 1,
        "l": ["&"],
        "x": None,
    }


def test_a_page_id_is_digits_a_number_or_nothing() -> None:
    assert page_id_of({"_pageID": " 42 "}) == 42
    assert page_id_of({"_pageID": 7}) == 7
    assert page_id_of({"_pageID": "4x"}) is None
    assert page_id_of({"_pageID": "\u00b2"}) is None  # `isdigit` accepts it, `int` does not
