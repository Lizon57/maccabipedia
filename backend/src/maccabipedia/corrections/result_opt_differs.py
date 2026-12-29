"""Games whose ``ResultOpt`` is known to differ (read by the game checks)."""

from maccabipedia.domain.enums import Sport

# Games where the wiki's ``ResultOpt`` differs from the result the played score gives, known and
# kept (T12, Q3): volleyball 37467 lost the sets 1:3 and won the golden set; the golden set is
# a tie-breaker outside the game (D96), so the game is a loss here and a win on the wiki.
RESULT_OPT_DIFFERS: frozenset[tuple[Sport, int]] = frozenset({(Sport.VOLLEYBALL, 37467)})
