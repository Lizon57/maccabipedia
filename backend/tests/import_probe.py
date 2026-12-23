"""Imports the API command in a fresh interpreter and prints, as JSON, which of the modules it
must not need were loaded (run by ``test_paths.py``)."""

import json
import sys

import maccabipedia.api.cli  # noqa: F401

FORBIDDEN = ("maccabipedia.cli", "maccabipedia.cargo", "maccabipedia.dataset.build")
print(json.dumps([name for name in sorted(sys.modules) if name.startswith(FORBIDDEN)]))
