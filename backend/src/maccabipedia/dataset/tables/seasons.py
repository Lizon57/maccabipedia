"""The ``seasons.json`` table."""

from collections.abc import Iterable

from maccabipedia.dataset.ids import IdRegistry, season_key
from maccabipedia.domain.models import Season
from maccabipedia.domain.season_slug import season_years


def sort_key(label: str) -> tuple[int, int]:
    """Seasons sort by first year, then last (`1955` before `1955/56`)."""
    return season_years(label)


def rows(labels: Iterable[str], registry: IdRegistry) -> list[Season]:
    """Every label as a row, in season order; a label of an unknown shape raises ``ValueError``."""
    return [
        Season(id=registry.id_of(season_key(label)), label=label, start_year=sort_key(label)[0])
        for label in sorted(labels, key=sort_key)
    ]
