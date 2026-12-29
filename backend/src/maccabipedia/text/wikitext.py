"""A small wikitext reader for song pages (T49): a whitelist, never any HTML.

It understands only what song pages use: ``[[page|text]]``, ``[url text]`` and ``[[url text]]``
(http and https), ``'''`` bold, ``{{ש}}`` and a newline as a paragraph break, ``<ref>`` as a
source, comments (dropped). Anything else keeps its text only and is reported through ``warn``
(the message never holds the text, because song words are not ours to copy into logs).

Words are never run through ``canonical_text``: it turns ``''`` into ``"``.
"""

import re
from collections.abc import Callable
from dataclasses import dataclass

from maccabipedia.text.names import canonical_text

Warn = Callable[[str], None]

_COMMENT = re.compile(r"<!--.*?-->", re.DOTALL)
# A self-closing `<noinclude/>` opens nothing: it is a plain tag, never "all the rest".
_NOINCLUDE = re.compile(r"<noinclude\b[^>]*(?<!/)>.*?(?:</noinclude\s*>|$)", re.DOTALL)
_BREAK = re.compile(r"</?br\b[^>]*>", re.IGNORECASE)
_TAG = re.compile(r"</?[A-Za-z][^<>]*>")
# `<ref name="x">text</ref>` and the self-closing `<ref name="x"/>` that points to it.
_REF = re.compile(r"<ref(?P<attrs>\s[^>]*?)?(?:/>|(?<!\/)>(?P<body>.*?)</ref\s*>)", re.DOTALL)
_REF_NAME = re.compile(r'name\s*=\s*["\']?([^"\'\s/>]+)')
_PARAGRAPH_BREAK = re.compile(r"\{\{\s*ש\s*\}\}")
# A footnote stands in the text as this private-use pair around its number, until it is parsed.
_SOURCE_OPEN, _SOURCE_CLOSE = "\ue000", "\ue001"
_TOKEN = re.compile(
    r"""
    (?P<source>\ue000(?P<number>\d+)\ue001)
  | \[\[(?P<wiki>[^\[\]]*)\]\]
  | \[(?P<url>https?://[^\s\[\]]+)(?:[ \t]+(?P<label>[^\[\]]*))?\]
  | (?P<bold>''')
  | (?P<italic>'')
  | \{\{(?P<template>[^{}]*)\}\}
  | </?[A-Za-z][^<>]*>
    """,
    re.VERBOSE,
)


@dataclass(frozen=True)
class Run:
    """A piece of text with one look; the same fields as the static ``SongRun`` (minus chord)."""

    text: str
    bold: bool = False
    url: str | None = None
    link: str | None = None
    source: int | None = None


@dataclass(frozen=True)
class Template:
    """A top-level ``{{name|a|k=v}}``: positional arguments in order, named ones by key."""

    name: str
    positional: tuple[str, ...]
    named: dict[str, str]
    start: int
    end: int


def strip_comments(text: str) -> str:
    return _COMMENT.sub("", text)


def name_list(text: str) -> list[str]:
    """The names of a template page that is a list split by commas (the current squads, T44):
    comments and `<noinclude>` parts dropped, `<br>` splits as a comma does, other tags stripped.
    ``ValueError`` when what is left holds markup, so a page that changed its shape is never read
    as names."""
    text = _NOINCLUDE.sub("", strip_comments(text))
    text = _TAG.sub("", _BREAK.sub(",", text))
    names = [name for part in text.split(",") if (name := canonical_text(part))]
    for name in names:
        if re.search(r"[\[\]{}|=<>#]", name):
            raise ValueError(f"not a plain name: {name[:60]!r}")
    return names


def split_paragraphs(text: str) -> list[str]:
    """``{{ש}}`` and every newline end a paragraph; blank ones are dropped."""
    parts = _PARAGRAPH_BREAK.sub("\n", text).split("\n")
    return [part.strip() for part in parts if part.strip()]


def _is_key(candidate: str) -> bool:
    """A named argument's key: short text with no markup, as ``קטגוריה`` or ``עונת בכורה``."""
    key = candidate.strip()
    return bool(key) and len(key) <= 40 and not re.search(r"[\[\]{}<>/|:]", key)


def templates(text: str, warn: Warn | None = None) -> list[Template]:
    """Every top-level template of the text, in order. One that never closes (an unbalanced
    ``{{`` or ``[[``) ends the list, and ``warn`` is told."""
    found: list[Template] = []
    index = 0
    while (start := text.find("{{", index)) != -1:
        depth, position, end = 0, start, -1
        pieces: list[str] = []
        buffer: list[str] = []
        while position < len(text):
            pair = text[position : position + 2]
            if pair in ("{{", "[["):
                depth += 1
                buffer.append(pair)
                position += 2
            elif pair in ("}}", "]]"):
                depth -= 1
                if depth == 0 and pair == "}}":
                    pieces.append("".join(buffer))
                    end = position + 2
                    break
                buffer.append(pair)
                position += 2
            elif text[position] == "|" and depth == 1:
                pieces.append("".join(buffer))
                buffer = []
                position += 1
            else:
                buffer.append(text[position])
                position += 1
        if end == -1:
            if warn is not None:
                warn("an unclosed template, nothing from it on is read")
            break
        positional: list[str] = []
        named: dict[str, str] = {}
        for piece in pieces[1:]:
            key, equals, value = piece.partition("=")
            if equals and _is_key(key):
                named[key.strip()] = value.strip()
            else:
                positional.append(piece)
        found.append(
            Template(pieces[0].removeprefix("{{").strip(), tuple(positional), named, start, end)
        )
        index = end
    return found


def _same_look(a: Run, b: Run) -> bool:
    return (a.bold, a.url, a.link) == (b.bold, b.url, b.link)


def _tidy(runs: list[Run]) -> list[Run]:
    """Join neighbours with one look, drop empty ones and trim the paragraph's two ends."""
    merged: list[Run] = []
    for run in runs:
        if run.text == "" and run.source is None:
            continue
        if (
            merged
            and run.source is None
            and merged[-1].source is None
            and _same_look(merged[-1], run)
        ):
            merged[-1] = Run(merged[-1].text + run.text, run.bold, run.url, run.link)
        else:
            merged.append(run)
    if merged and merged[0].source is None:
        first = merged[0]
        merged[0] = Run(first.text.lstrip(), first.bold, first.url, first.link)
    if merged and merged[-1].source is None:
        last = merged[-1]
        merged[-1] = Run(last.text.rstrip(), last.bold, last.url, last.link)
    return [run for run in merged if run.text != "" or run.source is not None]


def page_title(target: str) -> str:
    """A wiki link's target as a page title: underscores are spaces, no leading colon."""
    return " ".join(target.replace("_", " ").split()).lstrip(":").strip()


def parse_inline(text: str, warn: Warn) -> list[Run]:
    """One paragraph (no newline) as runs. A footnote placeholder becomes a ``source`` run."""
    runs: list[Run] = []
    bold = False
    position = 0

    def plain(chunk: str) -> None:
        if chunk:
            runs.append(Run(chunk, bold))

    for match in _TOKEN.finditer(text):
        plain(text[position : match.start()])
        position = match.end()
        if match.group("source") is not None:
            runs.append(Run("", source=int(match.group("number"))))
        elif match.group("wiki") is not None:
            _wiki_link(match.group("wiki"), bold, runs, warn)
        elif match.group("url") is not None:
            url = match.group("url")
            label = (match.group("label") or "").strip() or url
            runs.append(Run(label.replace("'''", ""), bold, url=url))
        elif match.group("bold") is not None:
            bold = not bold
        elif match.group("italic") is not None:
            warn("unsupported markup: italics, ignored")
        elif match.group("template") is not None:
            warn("unsupported markup: a template, its arguments kept as text")
            plain(" ".join(part.strip() for part in match.group("template").split("|")[1:]))
        else:
            warn("unsupported markup: a tag, ignored")
    plain(text[position:])
    return _tidy(runs)


def _wiki_link(inner: str, bold: bool, runs: list[Run], warn: Warn) -> None:
    target, pipe, label = inner.partition("|")
    if re.match(r"\s*https?://", target):  # `[[url text]]`
        url, _, rest = inner.strip().partition(" ")
        runs.append(Run((rest.strip() or url).replace("'''", ""), bold, url=url))
        return
    title = page_title(target)
    if re.match(r"(?:קטגוריה|category)\s*:", title, re.IGNORECASE):
        return  # categories are not shown (the owner: a later feature)
    if re.match(r"(?:קובץ|file|image|תמונה)\s*:", title, re.IGNORECASE):
        warn("unsupported markup: a picture inside text, dropped")
        return
    shown = label.strip() if pipe else title
    runs.append(Run(shown.replace("'''", ""), bold, link=title))


def extract_refs(text: str, warn: Warn) -> tuple[str, list[list[Run]]]:
    """Cut every ``<ref>`` out of the text: the footnotes, and the text with a placeholder."""
    sources: list[list[Run]] = []
    named: dict[str, int] = {}

    def cut(match: re.Match[str]) -> str:
        found = _REF_NAME.search(match.group("attrs") or "")
        name = found.group(1) if found else None
        if match.group("body") is None:  # `<ref name="x"/>`: the same source again
            if name is None or name not in named:
                warn("a footnote that points to no source, dropped")
                return ""
            return f"{_SOURCE_OPEN}{named[name]}{_SOURCE_CLOSE}"
        sources.append(parse_inline(" ".join(match.group("body").split()), warn))
        if name is not None:
            named[name] = len(sources)
        return f"{_SOURCE_OPEN}{len(sources)}{_SOURCE_CLOSE}"

    return _REF.sub(cut, text), sources


def parse_text(text: str, warn: Warn) -> tuple[list[list[Run]], list[list[Run]]]:
    """Paragraphs of runs and the footnotes (``<ref>``) they point to, numbered from 1."""
    cut, sources = extract_refs(strip_comments(text), warn)
    paragraphs = [parse_inline(part, warn) for part in split_paragraphs(cut)]
    return [p for p in paragraphs if p], sources


def plain_text(text: str) -> str:
    """A one-line value with its markup removed: ``[[a|b]]`` is ``b``."""
    runs = parse_inline(" ".join(strip_comments(text).split()), lambda _: None)
    return "".join(run.text for run in runs)
