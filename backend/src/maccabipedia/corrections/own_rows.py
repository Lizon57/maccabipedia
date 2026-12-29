"""Our own competition lookup rows."""

from dataclasses import dataclass

from maccabipedia.domain.enums import Sport


@dataclass(frozen=True)
class OwnRow:
    """A competition the wiki has no lookup row for: what we say about it (T32)."""

    name: str
    flags: tuple[bool, bool, bool, bool]  # league, cup, international, official
    is_second_tier: bool = False


_UNOFFICIAL = (False, False, False, False)
_LEAGUE = (True, False, False, True)

# Our own lookup rows (owner, 2026-12-26): competitions that games or title entries name and the
# wiki's lookup has no row for. A unique wiki row always wins; two or more wiki rows are still a
# refusal. Any other name with no unique row refuses its games and its title entry.
# - Football: friendlies and the first-games cup are unofficial (D100). The Emergency League
#   (`ליגת החירום`, 1948) has a wiki row now (official, no other flag), so it needs none of ours.
# - Volleyball: `ליגה א`, `ליגה ב`, `ליגה ארצית` are official second-tier leagues (winning one is a
#   promotion); `מגן ההתאחדות` is an unofficial cup. `הליגה הארצית` is not here: it is another
#   league, an old name of the top one.
OWN_ROWS: dict[Sport, tuple[OwnRow, ...]] = {
    Sport.FOOTBALL: (
        OwnRow("ידידות", _UNOFFICIAL),
        OwnRow("משחקי הבכורה", _UNOFFICIAL),
    ),
    Sport.VOLLEYBALL: (
        OwnRow("ליגה א", _LEAGUE, is_second_tier=True),
        OwnRow("ליגה ב", _LEAGUE, is_second_tier=True),
        OwnRow("ליגה ארצית", _LEAGUE, is_second_tier=True),
        OwnRow("מגן ההתאחדות", (False, True, False, False)),
    ),
}
