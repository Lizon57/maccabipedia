"""What is a fall (T72): a count that is lower than the one it replaces.

Pure: it compares two ``{name: rows}`` maps and returns lines. The export (raw files against the
old manifest) and the build (static files against the old ``static/manifest.json``) both use it.
A gain is never a fall; a name that is missing from ``new`` is gone.
"""

from collections.abc import Mapping

ANY_LOSS = 100  # percent of the old rows to keep: all of them
NINETY = 90
HALF = 50


def describe(name: str, old: int, new: int | None, unit: str) -> str:
    """One line: ``football 2019/20: gone (was 45 games)`` or ``... : 40 games (was 45)``."""
    if new is None:
        return f"{name}: gone (was {old} {unit})"
    return f"{name}: {new} {unit} (was {old})"


def compare(
    old: Mapping[str, int],
    new: Mapping[str, int],
    keep_percent: int = ANY_LOSS,
    unit: str = "rows",
) -> tuple[list[str], list[str]]:
    """``(falls, notes)``, both sorted by name.

    A fall is a name whose new count is under ``keep_percent`` of the old one (or gone, which is
    0). With ``keep_percent`` under 100 a smaller loss is a note, not a fall. Names the old map
    does not have are gains and are left out.
    """
    falls: list[str] = []
    notes: list[str] = []
    for name in sorted(old):
        before = old[name]
        now = new.get(name)
        if before and (now is None or now < before):  # nothing held, nothing lost
            line = describe(name, before, now, unit)
            if (now or 0) * 100 < before * keep_percent:
                falls.append(line)
            else:
                notes.append(line)
    return falls, notes
