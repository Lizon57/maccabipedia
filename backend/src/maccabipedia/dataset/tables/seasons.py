"""The ``seasons.json`` table."""

from collections.abc import Iterable

from maccabipedia.dataset.ids import IdRegistry, season_key
from maccabipedia.domain.models import Season


def rows(labels: Iterable[str], registry: IdRegistry) -> list[Season]:
    season_rows = [
        Season(id=registry.id_of(season_key(label)), label=label, start_year=int(label[:4]))
        for label in labels
    ]
    return sorted(season_rows, key=lambda r: r.id)
