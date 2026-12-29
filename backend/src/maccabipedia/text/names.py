"""Name normalisation, in one place (D45).

- ``decode_entities``: HTML entities only (for text that must stay the wiki's exact title).
- ``canonical_text``: the stored and shown form of a name.
- ``match_key``: the form used only to match names against each other.
- ``search_text``: the keys a list row is searched by.
- ``fixture_text``: a game's stage, with one dash before its game number.
"""

import html
import re
import unicodedata
from functools import lru_cache

# The words the wiki and the site share, written once.
UNKNOWN = "לא ידוע"
MACCABI_NAME = "מכבי תל אביב"

_MAX_DECODE_PASSES = 3

# Every quote variant folds to an ASCII apostrophe (geresh-like) or double quote (gershayim-like).
_SINGLE_QUOTES = "\u05f3\u2019\u2018\u201b\u02bc\u00b4`"
_DOUBLE_QUOTES = "\u05f4\u201d\u201c\u201f\u2033"
_QUOTE_TABLE = str.maketrans(
    {**dict.fromkeys(_SINGLE_QUOTES, "'"), **dict.fromkeys(_DOUBLE_QUOTES, '"')}
)

# Hebrew points and cantillation marks (U+0591-U+05BD, U+05BF, U+05C1-U+05C2, U+05C4-U+05C7).
_NIQQUD = re.compile("[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4-\u05c7]")
_SPACES = re.compile(r"\s+")
# Invisible marks that split one name in two (T32: `ישראל בן ציון` with a left-to-right mark): the
# bidi controls (U+200E, U+200F, U+202A-U+202E, U+2066-U+2069, U+061C), the zero width space
# (U+200B), the word joiner (U+2060) and the byte order mark (U+FEFF). Measured on the whole wiki:
# 200E, 200F, 200B and FEFF occur. U+200C and U+200D are real letters' joiners and stay.
_INVISIBLE = re.compile("[\u200e\u200f\u202a-\u202e\u2066-\u2069\u061c\u200b\u2060\ufeff]")


def decode_entities(text: str) -> str:
    """Decode HTML entities until the text is stable (at most three passes).

    Raises ``ValueError`` if an entity is still left after three passes.
    """
    for _ in range(_MAX_DECODE_PASSES):
        decoded = html.unescape(text)
        if decoded == text:
            return text
        text = decoded
    if html.unescape(text) != text:
        raise ValueError(f"HTML entity left after {_MAX_DECODE_PASSES} passes: {text!r}")
    return text


def collapse_whitespace(text: str) -> str:
    """Trim the text and turn every run of whitespace into one space."""
    return _SPACES.sub(" ", text).strip()


def canonical_text(text: str) -> str:
    """The stored and shown form: entities decoded, quotes folded, invisible marks removed, NFC,
    ``_`` as a space, whitespace trimmed and collapsed."""
    text = decode_entities(text).translate(_QUOTE_TABLE).replace("''", '"')
    text = _INVISIBLE.sub("", text)
    text = text.replace("_", " ")
    return collapse_whitespace(unicodedata.normalize("NFC", text))


def match_key(text: str) -> str:
    """The comparison form: canonical, minus quotes and niqqud, spaces collapsed, casefolded."""
    text = canonical_text(text)
    text = unicodedata.normalize("NFD", text)
    text = _NIQQUD.sub("", text)
    text = unicodedata.normalize("NFC", text)
    text = text.replace("'", "").replace('"', "")
    return collapse_whitespace(text).casefold()


def search_text(*names: str | None) -> str:
    """What a list's search box looks in: the key of each name given, a repeat once."""
    return " ".join(dict.fromkeys(match_key(name) for name in names if name))


# What stands between a stage and its game number: a space, or a dash with any spaces.
_BEFORE_GAME_NUMBER = re.compile(r"(?:\s*-\s*|\s+)(?=משחק \d)")


def fixture_text(text: str) -> str:
    """A game's stage as we write it: ``גמר פלייאוף משחק 2`` is ``גמר פלייאוף - משחק 2`` (D121).

    The wiki writes both. A bare ``משחק 2`` and ``משחק דירוג 5/6`` stay as they are.
    """
    return _BEFORE_GAME_NUMBER.sub(" - ", text)


# The wiki's stand-in for a player nobody knows: `לא-ידוע-<team>`, `לא-ידוע2-<team>` ..., and the
# bare `לא ידוע` / `(לא ידוע)` / `לא-ידוע` (T30).
_PLACEHOLDER = re.compile(r"^(?:לא-ידוע\d*(?:-.+)?|לא ידוע|\(לא ידוע\))$")


@lru_cache(maxsize=65_536)  # a pure function of the text, asked again for every game and page
def is_placeholder_name(text: str) -> bool:
    """True for the wiki's stand-in names for an unknown player (shown as `לא ידוע`)."""
    return _PLACEHOLDER.fullmatch(canonical_text(text)) is not None
