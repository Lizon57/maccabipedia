"""The static files as the API start reads them: the manifest, the format version, the hashes and
the one parser of a row file. No build or check code: the API imports it (T65)."""

import hashlib
import json
from collections.abc import Sequence
from functools import cache
from pathlib import Path
from typing import Any

from pydantic import BaseModel, TypeAdapter

FORMAT_VERSION = 12
_MANIFEST_KEYS = {"format_version", "row_counts", "file_sha256"}


class CheckError(Exception):
    """The static files have problems; ``problems`` lists them all."""

    def __init__(self, problems: Sequence[str]) -> None:
        self.problems = list(problems)
        shown = "\n".join(f"  {problem}" for problem in self.problems[:100])
        more = len(self.problems) - 100
        suffix = f"\n  ... and {more} more" if more > 0 else ""
        super().__init__(f"check failed with {len(self.problems)} problem(s):\n{shown}{suffix}")


@cache
def _adapter[M: BaseModel](model: type[M]) -> TypeAdapter[list[M]]:
    """One list adapter per model: building one per file would cost 0.4 s on the whole wiki."""
    return TypeAdapter(list[model])  # type: ignore[valid-type]


@cache
def _all_fields(model: type[BaseModel]) -> set[str]:
    """One "fields given" set per model, shared by its rows: nothing may change it."""
    return set(model.model_fields)


def read_rows[M: BaseModel](path: Path, model: type[M]) -> list[M]:
    """The one parser of a static file (raises ``ValidationError``); field order is the hash's.

    Each row gets its model's one shared "fields given" set: pydantic gives every row its own,
    266 MB on the whole wiki (T124). A row model has no defaults (a test holds that),
    so a row's set is always all the fields and nothing is lost.
    """
    rows = _adapter(model).validate_json(path.read_bytes())
    given = _all_fields(model)
    for row in rows:
        object.__setattr__(row, "__pydantic_fields_set__", given)  # the rows are frozen
    return rows


def _check_file_hashes(static: Path, expected: dict[str, str], problems: list[str]) -> None:
    """Every file under ``static/`` except the manifest is listed, and its bytes match."""
    on_disk = {
        path.relative_to(static).as_posix(): path
        for path in static.rglob("*")
        if path.is_file() and path != static / "manifest.json"
    }
    problems += [
        f"{name}: file is not in manifest.json" for name in sorted(on_disk.keys() - expected.keys())
    ]
    problems += [f"{name}: file is missing" for name in sorted(expected.keys() - on_disk.keys())]
    for name in sorted(on_disk.keys() & expected.keys()):
        if hashlib.sha256(on_disk[name].read_bytes()).hexdigest() != expected[name]:
            problems.append(f"{name}: sha256 differs from manifest.json")


def data_version(static: Path) -> str:
    """The version of the data in ``static/``: its manifest's hash."""
    return hashlib.sha256((static / "manifest.json").read_bytes()).hexdigest()


def check_manifest(static: Path, problems: list[str]) -> dict[str, Any]:
    """The manifest, its format version and every file's hash; raises when there is no manifest."""
    manifest_path = static / "manifest.json"
    if not manifest_path.exists():
        raise CheckError([f"{manifest_path}: missing (run `mp-data build`)"])
    manifest: dict[str, Any] = json.loads(manifest_path.read_text(encoding="utf-8"))
    if manifest.get("format_version") != FORMAT_VERSION:
        problems.append(f"manifest.json: format_version is not {FORMAT_VERSION}")
    if unknown := manifest.keys() - _MANIFEST_KEYS:
        raise CheckError([*problems, f"manifest.json: unknown fields: {sorted(unknown)}"])
    _check_file_hashes(static, manifest.get("file_sha256", {}), problems)
    return manifest
