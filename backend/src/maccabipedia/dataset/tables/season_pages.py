"""The season pages' text (T30): the captains, the staff and the outside articles (T80).

Only basketball and volleyball pages are exported (football's have no captain or staff). The parts
we read are template parameters: ``קפטן`` / ``קפטנים`` (names, commas), ``צוות מקצועי``
(``name^role`` items, commas) and ``כתבה1`` to ``כתבה10`` (one ``[url title]`` each). The first two
are names only: a captain is matched to a person who is in that season's lineups; staff stay names
(no person until a page needs one).
"""

import re
from collections.abc import Collection, Mapping, Sequence
from dataclasses import dataclass

from maccabipedia.cargo.config import SEASON_PAGES_TABLE
from maccabipedia.dataset.ids import IdRegistry, person_key
from maccabipedia.dataset.tables.common import RawFile, page_id_of
from maccabipedia.domain.enums import Sport
from maccabipedia.domain.models import SeasonArticle, SeasonCaptain, SeasonStaff
from maccabipedia.domain.season_slug import season_page_label
from maccabipedia.text.names import canonical_text, is_placeholder_name, match_key
from maccabipedia.text.wikitext import parse_inline, strip_comments, templates

CAPTAIN_PARAMETERS = ("קפטן", "קפטנים")
STAFF_PARAMETER = "צוות מקצועי"
ARTICLE_PARAMETERS = tuple(f"כתבה{n}" for n in range(1, 11))  # those the wiki's template shows
# `title באתר site`, maybe with a dash before it and the archive's name after it.
ARTICLE_TITLE = re.compile(
    r"(?P<title>.+?)(?:\s+[-–])?\s+באתר\s+(?P<source>[^()]+?)(?:\s*\(ארכיון[^()]*\))?"
)


@dataclass(frozen=True)
class StaffDraft:
    line: int
    name: str
    role: str | None


@dataclass(frozen=True)
class ArticleDraft:
    title: str
    source: str | None
    url: str


@dataclass(frozen=True)
class SeasonText:
    """What one season page names."""

    season_label: str
    captains: tuple[str, ...]
    staff: tuple[StaffDraft, ...]
    articles: tuple[ArticleDraft, ...]


@dataclass
class SeasonTextParts:
    texts: dict[Sport, list[SeasonText]]
    captains: dict[Sport, list[tuple[str, str]]]  # (season label, person key), kept ones
    warnings: list[str]


ITEM_SEPARATOR = re.compile(r"[,\n]")  # a line break separates items like a comma


def parameter(wikitext: str, names: Sequence[str]) -> str:
    """The first non-empty value of these parameters of the page's templates, in the order of
    ``names``: an empty one does not hide a filled one of another name. ``""`` when none. A
    parameter written twice in a template takes the last value, as MediaWiki does."""
    calls = templates(strip_comments(wikitext))
    return next((value for name in names for call in calls if (value := call.named.get(name))), "")


def parse_captains(wikitext: str) -> list[str]:
    """The captains' names, in the page's order (``קפטנים=א, ב``); stand-ins left out."""
    value = parameter(wikitext, CAPTAIN_PARAMETERS)
    names = [canonical_text(item) for item in ITEM_SEPARATOR.split(value)]
    return [name for name in names if name and not is_placeholder_name(name)]


def parse_staff(wikitext: str) -> list[tuple[str, str | None]]:
    """The staff as (name, role), in the page's order (``name^role, name^role``). An item with
    no ``^`` has no role; an item with no name is skipped."""
    value = parameter(wikitext, (STAFF_PARAMETER,))
    staff: list[tuple[str, str | None]] = []
    for item in ITEM_SEPARATOR.split(value):
        name, _, role = item.partition("^")
        name, role = canonical_text(name), canonical_text(role)
        if name:
            staff.append((name, role or None))
    return staff


def parse_articles(wikitext: str) -> tuple[list[ArticleDraft], list[str]]:
    """The outside articles in the page's order, and the parameters that are not one link."""
    articles: list[ArticleDraft] = []
    unread: list[str] = []
    for name in ARTICLE_PARAMETERS:
        value = parameter(wikitext, (name,))
        if not value:
            continue
        runs = parse_inline(" ".join(value.split()), lambda _: None)
        url = runs[0].url if len(runs) == 1 else None
        if url is None or runs[0].text == url:  # not a link alone, or one with no title
            unread.append(name)
            continue
        text = canonical_text(runs[0].text)
        parts = ARTICLE_TITLE.fullmatch(text)
        articles.append(
            ArticleDraft(text, None, url)
            if parts is None
            else ArticleDraft(parts["title"], parts["source"], url)
        )
    return articles, unread


def collect(
    raw_files: Sequence[RawFile],
    season_labels: Mapping[Sport, Collection[str]],
    lineup_people: Mapping[tuple[Sport, str], Collection[str]],
    problems: list[str],
) -> SeasonTextParts:
    """The texts of the seasons the build has, and the captains who are in that season's lineups.

    ``lineup_people``: (sport, season label) -> the Maccabi ``person:`` keys in its official or
    unofficial lineups. A captain the lineups do not have is a warning and left out.
    """
    parts = SeasonTextParts({sport: [] for sport in Sport}, {sport: [] for sport in Sport}, [])
    for sport in (Sport.BASKETBALL, Sport.VOLLEYBALL):
        rows = [
            row
            for raw_file in raw_files
            if raw_file.sport == sport and raw_file.table == SEASON_PAGES_TABLE
            for row in raw_file.rows
        ]
        seen: set[str] = set()
        for row in sorted(rows, key=lambda r: page_id_of(r) or 0):
            title = canonical_text(str(row.get("_pageName", "")))
            label = season_page_label(title)
            text = row.get("wikitext")
            if label is None or not isinstance(text, str):
                problems.append(
                    f"{sport.value} season page {row.get('_pageID')} {title!r}: not a season page"
                )
                continue
            if label in seen:
                problems.append(f"{sport.value} season {label} has two season pages")
                continue
            seen.add(label)
            if label not in season_labels[sport]:
                continue  # a season the wiki has no games for
            unclosed: list[str] = []
            templates(strip_comments(text), unclosed.append)
            parts.warnings.extend(
                f"{page_id_of(row)}: {sport.value} season page {title}: {why}" for why in unclosed
            )
            staff = tuple(StaffDraft(i, n, r) for i, (n, r) in enumerate(parse_staff(text), 1))
            captains = parse_captains(text)
            articles, unread = parse_articles(text)
            parts.warnings.extend(
                f"{page_id_of(row)}: {sport.value} season page {title}: {name} is not one titled "
                "link, left out"
                for name in unread
            )
            parts.texts[sport].append(SeasonText(label, tuple(captains), staff, tuple(articles)))
            here = set(lineup_people.get((sport, label), ()))
            for name in captains:
                key = person_key(sport, match_key(name))
                if key in here:
                    parts.captains[sport].append((label, key))
                else:
                    parts.warnings.append(
                        f"{sport.value} {label}: captain {name!r} is not in the season's "
                        "lineups, left out"
                    )
    return parts


def staff_rows(texts: Sequence[SeasonText], season_id: Mapping[str, int]) -> list[SeasonStaff]:
    found = [
        SeasonStaff(season_id=season_id[text.season_label], line=m.line, name=m.name, role=m.role)
        for text in texts
        for m in text.staff
    ]
    return sorted(found, key=lambda row: (row.season_id, row.line))


def article_rows(texts: Sequence[SeasonText], season_id: Mapping[str, int]) -> list[SeasonArticle]:
    found = [
        SeasonArticle(
            season_id=season_id[text.season_label],
            line=line,
            title=article.title,
            source=article.source,
            url=article.url,
        )
        for text in texts
        for line, article in enumerate(text.articles, 1)
    ]
    return sorted(found, key=lambda row: (row.season_id, row.line))


def captain_rows(
    captains: Sequence[tuple[str, str]], season_id: Mapping[str, int], registry: IdRegistry
) -> list[SeasonCaptain]:
    unique = {(season_id[label], registry.id_of(key)) for label, key in captains}
    return [SeasonCaptain(season_id=s, person_id=p) for s, p in sorted(unique)]
