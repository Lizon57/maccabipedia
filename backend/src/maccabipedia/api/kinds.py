"""The kinds of competition the season page's tabs name (T42, T79): which kinds there are, their
order and the kind of a competition. "שיאנים" and the season numbers read them here, so their
tabs always agree. A kind with no tab (the super cup, the Toto cup) counts only in `all`."""

from collections.abc import Mapping

from maccabipedia.api.schemas.leaders import LeaderKindName
from maccabipedia.domain import rules
from maccabipedia.domain.enums import CompetitionKind
from maccabipedia.domain.models import Competition

ALL: LeaderKindName = "all"
KINDS: Mapping[CompetitionKind, LeaderKindName] = {
    CompetitionKind.LEAGUE: "league",
    CompetitionKind.CUP: "cup",
    CompetitionKind.INTERNATIONAL: "international",
}
ORDER: tuple[LeaderKindName, ...] = (ALL, *KINDS.values())


def kind_of(competition: Competition) -> LeaderKindName | None:
    """The tab of a competition; null when no tab names its kind."""
    return KINDS.get(rules.competition_kind(competition))
