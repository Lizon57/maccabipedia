"""Who may import whom (`docs/api.md` Structure, `.claude/rules/backend.md`), read with `ast`."""

import ast
from collections.abc import Iterator
from pathlib import Path

import pytest

import maccabipedia

PACKAGE = Path(maccabipedia.__file__).parent

# A folder of the package -> what no module in it may import.
FORBIDDEN = {
    "domain": ("api", "dataset", "cargo"),
    "text": ("api", "dataset", "cargo", "domain"),
    "api": ("dataset", "cargo"),
    "api/parts": ("api.pages", "api.store"),
    "api/pages": ("api.store", "api.pages"),  # nor each other
    "dataset": ("api",),
}


def _imported(file: Path, package: str) -> Iterator[str]:
    """Every module the file may import, wherever in it: ``from a import b`` is both ``a`` and
    ``a.b``, since ``b`` can be a module. ``package``: the file's, dotted, for relative ones."""
    for node in ast.walk(ast.parse(file.read_text(encoding="utf-8"))):
        if isinstance(node, ast.Import):
            yield from (alias.name for alias in node.names)
        elif isinstance(node, ast.ImportFrom):
            parts = package.split(".")[: len(package.split(".")) - node.level + 1]
            base = ".".join([*(parts if node.level else []), *filter(None, [node.module])])
            yield base
            yield from (f"{base}.{alias.name}" for alias in node.names)


def broken(root: Path) -> list[str]:
    """Every import under ``root`` (the package's folder) that a rule forbids."""
    found: set[str] = set()
    for folder, banned in FORBIDDEN.items():
        for file in (root / folder).rglob("*.py"):
            name = file.relative_to(root).as_posix()
            package = ".".join(["maccabipedia", *file.relative_to(root).parent.parts])
            for module in _imported(file, package):
                for target in banned:
                    full = f"maccabipedia.{target}"
                    if module == full or module.startswith(f"{full}."):
                        found.add(f"{name} imports {target}")
    return sorted(found)


def test_no_module_imports_what_its_folder_may_not() -> None:
    assert all((PACKAGE / folder).is_dir() for folder in FORBIDDEN)
    assert broken(PACKAGE) == []


@pytest.mark.parametrize(
    ("folder", "line", "target"),
    [
        ("domain", "from maccabipedia.api.parts import facts", "api"),
        ("domain", "import maccabipedia.cargo.config", "cargo"),
        ("text", "from maccabipedia import domain", "domain"),
        ("api/parts", "from maccabipedia.api.pages.song import SongIndex", "api.pages"),
        ("api/parts", "from ..store import store", "api.store"),
        ("api/pages", "from maccabipedia.api.pages import player", "api.pages"),
        ("api/pages", "def late():\n    from maccabipedia.dataset import build", "dataset"),
        ("api/store", "from maccabipedia.cargo import config", "cargo"),
        ("dataset", "from maccabipedia.api import app", "api"),
    ],
)
def test_a_planted_import_is_found(tmp_path: Path, folder: str, line: str, target: str) -> None:
    (tmp_path / folder).mkdir(parents=True)
    (tmp_path / folder / "planted.py").write_text(line + "\n", encoding="utf-8")
    assert f"{folder}/planted.py imports {target}" in broken(tmp_path)
