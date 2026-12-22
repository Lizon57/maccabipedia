import pytest

from maccabipedia.dataset.tables.common import unescape_row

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
