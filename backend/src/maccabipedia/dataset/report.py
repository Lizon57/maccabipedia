"""What a build says: its report, and the error that lists every problem it found."""

from collections.abc import Sequence
from dataclasses import dataclass, field

from maccabipedia.dataset.refusals import Refusal


class BuildError(Exception):
    """The build found problems; ``problems`` lists them all."""

    def __init__(self, problems: Sequence[str]) -> None:
        self.problems = list(problems)
        shown = "\n".join(f"  {problem}" for problem in self.problems[:100])
        more = len(self.problems) - 100
        suffix = f"\n  ... and {more} more" if more > 0 else ""
        super().__init__(f"build failed with {len(self.problems)} problem(s):\n{shown}{suffix}")


@dataclass
class BuildReport:
    row_counts: dict[str, int] = field(default_factory=dict)
    result_checks_skipped: int = 0
    warnings: list[str] = field(default_factory=list)
    refusals: list[Refusal] = field(default_factory=list)  # every refusal and warning
    season_lines: list[str] = field(default_factory=list)  # seasons with captains / staff
    check_summary: str = ""  # the check's one line, when it passed
    notes: list[str] = field(default_factory=list)  # lines that are no warning: what was compared
    page_lines: list[str] = field(default_factory=list)  # pages gone and new IDs, printed last
