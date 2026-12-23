"""Console output shared by the commands."""

import sys


def use_utf8_output() -> None:
    """Make stdout and stderr UTF-8: the warnings and errors hold Hebrew, and a Windows
    console or pipe may be cp1252. A stream with no `reconfigure` is left as it is."""
    for stream in (sys.stdout, sys.stderr):
        reconfigure = getattr(stream, "reconfigure", None)
        if callable(reconfigure):
            reconfigure(encoding="utf-8", errors="replace")
