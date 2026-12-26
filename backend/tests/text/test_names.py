import json
from pathlib import Path

import pytest

from maccabipedia.text.names import (
    canonical_text,
    collapse_whitespace,
    decode_entities,
    fixture_text,
    is_placeholder_name,
    match_key,
)


def test_decodes_named_entity() -> None:
    assert canonical_text("בית&quot;ר") == 'בית"ר'


def test_decodes_numeric_entity() -> None:
    assert canonical_text("צסק&#34;א") == 'צסק"א'


def test_decodes_double_escaped_entity() -> None:
    assert decode_entities("בית&amp;quot;ר") == 'בית"ר'


def test_refuses_entity_left_after_three_passes() -> None:
    with pytest.raises(ValueError):
        decode_entities("a&amp;amp;amp;amp;quot;b")


def test_decode_entities_keeps_quotes() -> None:
    assert decode_entities("בית&quot;ר ׳") == 'בית"ר ׳'


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("בית״ר", 'בית"ר'),
        ("בית”ר", 'בית"ר'),
        ("בית''ר", 'בית"ר'),
        ("ג׳ורג׳", "ג'ורג'"),
        ("ג’ורג’", "ג'ורג'"),
    ],
)
def test_quote_variants(raw: str, expected: str) -> None:
    assert canonical_text(raw) == expected


def test_underscore_is_space() -> None:
    assert canonical_text("מכבי_תל_אביב") == "מכבי תל אביב"


def test_nfc() -> None:
    assert canonical_text("e\u0301") == "\u00e9"


def test_match_key_drops_quotes() -> None:
    assert match_key('בית"ר ירושלים') == match_key("ביתר ירושלים")
    assert match_key("בית&quot;ר_ירושלים") == "ביתר ירושלים"
    assert match_key("ג׳ורג׳") == "גורג"


def test_match_key_drops_niqqud() -> None:
    assert match_key("שָׁלוֹם") == "שלום"


def test_match_key_casefolds_and_collapses() -> None:
    assert match_key("  Hapoel   TLV ") == "hapoel tlv"


def test_collapse_whitespace() -> None:
    assert collapse_whitespace("  חצי \t גמר  ") == "חצי גמר"


def test_canonical_text_trims_and_collapses_whitespace() -> None:
    assert canonical_text("  מכבי \t  תל_אביב  ") == "מכבי תל אביב"
    assert canonical_text("חצי\u00a0 גמר\n") == "חצי גמר"


def test_placeholder_names_are_recognised() -> None:
    assert is_placeholder_name("לא-ידוע-האקן")
    assert is_placeholder_name("לא-ידוע2-אולבורג")
    assert not is_placeholder_name("לאון פרידריך")
    # the bare forms are not a player either (T30): not in a squad
    assert is_placeholder_name("לא ידוע")
    assert is_placeholder_name("(לא ידוע)")
    assert is_placeholder_name("לא-ידוע")
    assert is_placeholder_name("לא-ידוע3")
    assert not is_placeholder_name("(לא ידוע")
    assert not is_placeholder_name("לא ידוע כהן")
    assert not is_placeholder_name("דני כהן")


@pytest.mark.parametrize(
    ("wiki", "ours"),
    [
        ("גמר פלייאוף משחק 2", "גמר פלייאוף - משחק 2"),
        ("פלייאוף - חצי גמר משחק 3", "פלייאוף - חצי גמר - משחק 3"),
        ("פלייאוף אליפות- משחק 3", "פלייאוף אליפות - משחק 3"),
        # Already as we write it.
        ("רבע גמר פלייאוף - משחק 1", "רבע גמר פלייאוף - משחק 1"),
        # No stage before it, or not a game number.
        ("משחק 2", "משחק 2"),
        ("משחק דירוג 5/6", "משחק דירוג 5/6"),
        ("מחזור 11, משחק חוזר", "מחזור 11, משחק חוזר"),
        ("פלייאוף - מחזור 4", "פלייאוף - מחזור 4"),
    ],
)
def test_fixture_text_puts_a_dash_before_the_game_number(wiki: str, ours: str) -> None:
    assert fixture_text(wiki) == ours
    assert fixture_text(ours) == ours


def test_match_key_gives_the_cases_the_web_server_shares() -> None:
    """The same file is read by `frontend/src/lib/search-key.test.ts`: the typed text and the
    stored `search` of a song row must give one key (T50)."""
    path = Path(__file__).parent / "match_key_cases.json"
    cases = json.loads(path.read_text(encoding="utf-8"))
    assert len(cases) > 5
    for case in cases:
        assert match_key(case["raw"]) == case["key"], case["raw"]


@pytest.mark.parametrize(
    "mark",
    ["\u200e", "\u200f", "\u202a", "\u202e", "\u2066", "\u2069", "\u061c", "\u200b", "\ufeff"],
)
def test_invisible_marks_never_split_a_name(mark: str) -> None:
    plain = "ישראל בן ציון"
    assert canonical_text(f"ישראל{mark} בן ציון{mark}") == plain
    assert canonical_text(f"{mark}{plain}") == plain
    assert match_key(f"ישראל בן{mark} ציון") == match_key(plain)
