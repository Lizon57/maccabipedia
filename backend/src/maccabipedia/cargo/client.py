"""A small, careful Cargo client: sequential, paged, and strict about what comes back."""

import http.client
import json
import time
import urllib.error
import urllib.parse
import urllib.request
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any

from maccabipedia.cargo import config


class CargoError(RuntimeError):
    """Cargo (or the network) did not give us the JSON we asked for."""


@dataclass(frozen=True)
class Response:
    status: int
    content_type: str
    body: bytes
    retry_after: float | None = None  # the `Retry-After` header, seconds form only


# (url, headers, timeout in seconds) -> Response. Tests pass a fake.
Opener = Callable[[str, Mapping[str, str], float], Response]
Row = dict[str, Any]


def _as_count(table: str, value: object) -> int:
    try:
        return int(str(value))
    except ValueError:
        raise CargoError(f"{table}: COUNT(*) is not a number: {value!r}") from None


MAX_RETRY_AFTER = 120.0  # seconds: the longest wait we take from a `Retry-After`
BACKOFF = 3  # the wait after the n-th failure is delay * BACKOFF ** n


def _seconds(value: str | None) -> float | None:
    """`Retry-After` in its seconds form; the date form (or anything else) is None."""
    if value is None or not value.strip().isdecimal():
        return None
    return float(value.strip())


def urllib_opener(url: str, headers: Mapping[str, str], timeout: float) -> Response:
    request = urllib.request.Request(url, headers=dict(headers))
    try:
        with urllib.request.urlopen(request, timeout=timeout) as reply:
            return Response(reply.status, reply.headers.get("Content-Type", ""), reply.read())
    except urllib.error.HTTPError as error:
        return Response(
            error.code,
            error.headers.get("Content-Type", ""),
            error.read(),
            _seconds(error.headers.get("Retry-After")),
        )


def _merge_file_page(prefix: str, pages: dict[int, Row], page: Any) -> None:
    """Add one page of a ``file_pages`` answer: its text and its file's sha1, kept when a later
    answer of the same page does not repeat them."""
    try:
        page_id, title = int(page["pageid"]), str(page["title"])
    except KeyError, TypeError, ValueError:
        raise CargoError(
            f"files {prefix!r}: a page without id or title: {str(page)[:200]}"
        ) from None
    if not title.split(":", 1)[-1].replace("_", " ").startswith(prefix):
        raise CargoError(f"files {prefix!r}: unexpected title {title!r}")
    row = pages.setdefault(
        page_id, {"_pageID": page_id, "_pageName": title, "wikitext": None, "sha1": None}
    )
    if row["_pageName"] != title:
        raise CargoError(f"files {prefix!r}: page {page_id} has two titles")
    try:
        if page.get("revisions"):
            row["wikitext"] = page["revisions"][0]["slots"]["main"]["content"]
        if page.get("imageinfo"):
            row["sha1"] = page["imageinfo"][0].get("sha1") or None
    except KeyError, IndexError, TypeError, AttributeError:
        raise CargoError(
            f"files {prefix!r}: page {title!r}: unexpected {str(page)[:300]}"
        ) from None


def wiki_timestamp(moment: datetime) -> str:
    """A moment as the wiki's API writes and reads it: `2026-12-29T10:00:00Z`."""
    return moment.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


class CargoClient:
    def __init__(
        self,
        opener: Opener = urllib_opener,
        *,
        sleep: Callable[[float], None] = time.sleep,
        delay: float = 1.0,
        timeout: float = 60.0,
        attempts: int = 4,
        page_size: int = config.PAGE_SIZE,
    ) -> None:
        self._opener = opener
        self._sleep = sleep
        self._delay = delay
        self._timeout = timeout
        self._attempts = attempts
        self._page_size = page_size
        self.request_count = 0

    def _get_json(self, url: str) -> Any:
        """GET and parse; tries up to ``attempts`` times.

        Between good requests the wait is the delay; after the n-th failure it is
        ``delay * 3**n`` or the server's `Retry-After` (at most 120 s), the longer.
        """
        headers = {"User-Agent": config.USER_AGENT, "Accept": "application/json"}
        last_error = CargoError(f"{url}: no attempt made")
        wait = self._delay
        for attempt in range(1, self._attempts + 1):
            if self.request_count:
                self._sleep(wait)
            self.request_count += 1
            wait = self._delay * BACKOFF**attempt
            try:
                response = self._opener(url, headers, self._timeout)
            except (OSError, http.client.HTTPException) as error:
                last_error = CargoError(f"{url}: {error!r}")
                continue
            if response.retry_after is not None:
                wait = max(wait, min(response.retry_after, MAX_RETRY_AFTER))
            body = response.body.decode("utf-8", errors="replace")
            if response.status != 200 or "json" not in response.content_type.lower():
                last_error = CargoError(
                    f"{url}: status {response.status}, content-type "
                    f"{response.content_type!r}, body: {body[:500]}"
                )
                continue
            try:
                return json.loads(body)
            except json.JSONDecodeError:
                last_error = CargoError(f"{url}: not valid JSON, body: {body[:500]}")
        raise last_error

    def _api_query(self, params: Mapping[str, str]) -> tuple[Any, Any]:
        """One ``action=query`` request: its ``query`` part and the whole answer."""
        query = urllib.parse.urlencode(
            {"action": "query", "format": "json", "formatversion": "2", **params}
        )
        data = self._get_json(f"{config.API_ENDPOINT}?{query}")
        part = data.get("query") if isinstance(data, dict) else None
        if not isinstance(part, dict):
            raise CargoError(f"{query}: unexpected answer {str(data)[:500]}")
        return part, data

    def wiki_time(self) -> datetime:
        """The wiki's own clock."""
        part, data = self._api_query({"meta": "siteinfo", "siprop": "general"})
        try:
            return datetime.fromisoformat(part["general"]["time"])
        except KeyError, TypeError, ValueError:
            raise CargoError(f"siteinfo: no time in {str(data)[:500]}") from None

    def _recent_changes(self, params: Mapping[str, str]) -> tuple[list[Row], Any]:
        part, data = self._api_query({"list": "recentchanges", "rctype": "edit|new|log", **params})
        found = part.get("recentchanges")
        if not isinstance(found, list):
            raise CargoError(f"recentchanges: unexpected answer {str(data)[:500]}")
        return found, data.get("continue")

    def oldest_change(self) -> datetime:
        """The time of the oldest change the wiki still lists."""
        found, _ = self._recent_changes({"rcdir": "newer", "rclimit": "1", "rcprop": "timestamp"})
        try:
            return datetime.fromisoformat(found[0]["timestamp"])
        except IndexError, KeyError, TypeError, ValueError:
            raise CargoError(f"recentchanges: no oldest entry in {str(found)[:200]}") from None

    def changed_pages(self, since: datetime) -> set[int]:
        """The IDs of the pages edited, created, moved or deleted (any log entry) since then."""
        ids: set[int] = set()
        carry: dict[str, str] = {}
        while True:
            found, more = self._recent_changes(
                {
                    "rcend": wiki_timestamp(since),  # newest first: the list ends there
                    "rcprop": "title|ids|timestamp|loginfo",
                    "rclimit": "500",
                    **carry,
                }
            )
            try:
                ids.update(int(change["pageid"]) for change in found if change.get("pageid"))
            except AttributeError, KeyError, TypeError, ValueError:
                raise CargoError(f"recentchanges: unexpected entry in {str(found)[:300]}") from None
            if more is None:
                return ids
            if not isinstance(more, dict):
                raise CargoError(f"recentchanges: unexpected continue {str(more)[:200]}")
            carry = {str(key): str(value) for key, value in more.items()}

    def fields(self, table: str) -> list[str]:
        """Every column name of a Cargo table (``action=cargofields``)."""
        query = urllib.parse.urlencode({"action": "cargofields", "table": table, "format": "json"})
        data = self._get_json(f"{config.API_ENDPOINT}?{query}")
        if not isinstance(data, dict) or not isinstance(data.get("cargofields"), dict):
            raise CargoError(f"cargofields for {table}: unexpected answer {str(data)[:500]}")
        return list(data["cargofields"])

    def season_pages(self, titles: Sequence[str]) -> list[Row]:
        """The wikitext of the pages with these titles (at most ``SEASON_PAGES_CHUNK``).

        One row per page that exists: ``_pageID``, ``_pageName``, ``wikitext``; a missing page
        has no row. Rows come back sorted by ``_pageID``.
        """
        if len(titles) > config.SEASON_PAGES_CHUNK:
            raise CargoError(f"at most {config.SEASON_PAGES_CHUNK} titles a request")
        query = urllib.parse.urlencode(
            {
                "action": "query",
                "prop": "revisions",
                "rvprop": "content",
                "rvslots": "main",
                "titles": "|".join(titles),
                "format": "json",
                "formatversion": "2",
            }
        )
        return self._page_rows(
            f"{len(titles)} page title(s)", self._get_json(f"{config.API_ENDPOINT}?{query}")
        )

    def _page_rows(self, what: str, data: Any) -> list[Row]:
        pages = data.get("query", {}).get("pages") if isinstance(data, dict) else None
        if not isinstance(pages, list):
            raise CargoError(f"revisions of {what}: unexpected answer {str(data)[:500]}")
        rows: list[Row] = []
        for page in pages:
            if page.get("missing") or page.get("invalid"):
                continue
            try:
                content = page["revisions"][0]["slots"]["main"]["content"]
                rows.append(
                    {"_pageID": page["pageid"], "_pageName": page["title"], "wikitext": content}
                )
            except KeyError, IndexError, TypeError:
                raise CargoError(
                    f"page {page.get('title')!r}: no wikitext in {str(page)[:300]}"
                ) from None
        return sorted(rows, key=lambda row: row["_pageID"])

    def pages_by_id(self, page_ids: Sequence[int]) -> list[Row]:
        """The wikitext of the pages with these IDs (at most `SEASON_PAGES_CHUNK`): one row per
        page that exists, as `season_pages` gives, sorted by `_pageID`."""
        if len(page_ids) > config.SEASON_PAGES_CHUNK:
            raise CargoError(f"at most {config.SEASON_PAGES_CHUNK} pages a request")
        query = urllib.parse.urlencode(
            {
                "action": "query",
                "prop": "revisions",
                "rvprop": "content",
                "rvslots": "main",
                "pageids": "|".join(str(page_id) for page_id in page_ids),
                "format": "json",
                "formatversion": "2",
            }
        )
        return self._page_rows(
            f"{len(page_ids)} page ID(s)", self._get_json(f"{config.API_ENDPOINT}?{query}")
        )

    def template_ids(self, prefix: str) -> list[int]:
        """The IDs of the template pages whose title starts with ``prefix`` (``list=allpages``,
        Template namespace, redirects left out), following ``continue``, sorted.

        An empty list is an error (a wrong prefix also answers with none), and so is a title that
        does not start with the prefix.
        """
        found: list[Row] = []
        carry: dict[str, str] = {}
        while True:
            query = urllib.parse.urlencode(
                {
                    "action": "query",
                    "list": "allpages",
                    "apnamespace": str(config.TEMPLATE_NAMESPACE),
                    "apprefix": prefix,
                    "apfilterredir": "nonredirects",
                    "aplimit": "500",
                    "format": "json",
                    "formatversion": "2",
                    **carry,
                }
            )
            data = self._get_json(f"{config.API_ENDPOINT}?{query}")
            pages = data.get("query", {}).get("allpages") if isinstance(data, dict) else None
            if not isinstance(pages, list):
                raise CargoError(f"templates {prefix!r}: unexpected answer {str(data)[:500]}")
            found.extend(pages)
            more = data.get("continue")
            if more is None:
                break
            if not isinstance(more, dict):
                raise CargoError(f"templates {prefix!r}: unexpected continue {str(more)[:200]}")
            carry = {str(key): str(value) for key, value in more.items()}
        if not found:
            raise CargoError(f"templates {prefix!r}: none listed (is the prefix right?)")
        ids: set[int] = set()
        for page in found:
            try:
                page_id, title = int(page["pageid"]), str(page["title"])
            except KeyError, TypeError, ValueError:
                raise CargoError(f"templates {prefix!r}: a page without id: {page}") from None
            if not title.split(":", 1)[-1].replace("_", " ").startswith(prefix):
                raise CargoError(f"templates {prefix!r}: unexpected title {title!r}")
            ids.add(page_id)
        return sorted(ids)

    def file_pages(self, prefix: str) -> list[Row]:
        """The file pages whose name (after `קובץ:`) starts with ``prefix``, redirects left out
        (``generator=allpages``, 50 a request, following ``continue``): ``_pageID``, ``_pageName``,
        ``wikitext`` and the file's ``sha1`` (``None`` when the page has no file), sorted by
        ``_pageID``. A page that comes in two answers (its file's data may be continued) is merged.

        An empty list is an error (a wrong prefix also answers with none), and so is a title that
        does not start with the prefix or a page with no text.
        """
        pages: dict[int, Row] = {}
        carry: dict[str, str] = {}
        while True:
            query = urllib.parse.urlencode(
                {
                    "action": "query",
                    "generator": "allpages",
                    "gapnamespace": str(config.FILE_NAMESPACE),
                    "gapprefix": prefix,
                    "gapfilterredir": "nonredirects",
                    "gaplimit": str(config.SEASON_PAGES_CHUNK),
                    "prop": "revisions|imageinfo",
                    "rvprop": "content",
                    "rvslots": "main",
                    "iiprop": "sha1",
                    "format": "json",
                    "formatversion": "2",
                    **carry,
                }
            )
            data = self._get_json(f"{config.API_ENDPOINT}?{query}")
            query_part = data.get("query") if isinstance(data, dict) else None
            found = query_part.get("pages") if isinstance(query_part, dict) else None
            if not isinstance(found, list):
                raise CargoError(f"files {prefix!r}: unexpected answer {str(data)[:500]}")
            for page in found:
                _merge_file_page(prefix, pages, page)
            more = data.get("continue")
            if more is None:
                break
            if not isinstance(more, dict):
                raise CargoError(f"files {prefix!r}: unexpected continue {str(more)[:200]}")
            carry = {str(key): str(value) for key, value in more.items()}
        if not pages:
            raise CargoError(f"files {prefix!r}: none listed (is the prefix right?)")
        for row in pages.values():
            if row["wikitext"] is None:
                raise CargoError(f"files {prefix!r}: page {row['_pageName']!r} came with no text")
        return [pages[page_id] for page_id in sorted(pages)]

    def category_members(self, title: str) -> list[Row]:
        """The pages of a category (``list=categorymembers``), following ``continue``.

        One row per member: ``_pageID``, ``_pageName``, sorted by ``_pageID``. A missing
        category also answers with an empty list, so no members is an error, and so is a
        member that is not a page (a subcategory would hide its games quietly).
        """
        members: list[Row] = []
        carry: dict[str, str] = {}
        while True:
            query = urllib.parse.urlencode(
                {
                    "action": "query",
                    "list": "categorymembers",
                    "cmtitle": title,
                    "cmprop": "ids|title|type",
                    "cmlimit": "500",
                    "format": "json",
                    "formatversion": "2",
                    **carry,
                }
            )
            data = self._get_json(f"{config.API_ENDPOINT}?{query}")
            found = data.get("query", {}).get("categorymembers") if isinstance(data, dict) else None
            if not isinstance(found, list):
                raise CargoError(f"category {title}: unexpected answer {str(data)[:500]}")
            members.extend(found)
            more = data.get("continue")
            if more is None:
                break
            if not isinstance(more, dict):
                raise CargoError(f"category {title}: unexpected continue {str(more)[:200]}")
            carry = {str(key): str(value) for key, value in more.items()}
        if not members:
            raise CargoError(f"category {title}: no members (does the category exist?)")
        rows: list[Row] = []
        for member in members:
            if not isinstance(member, dict) or member.get("type") != "page":
                raise CargoError(f"category {title}: a member is not a page: {str(member)[:200]}")
            try:
                rows.append({"_pageID": member["pageid"], "_pageName": member["title"]})
            except KeyError:
                raise CargoError(f"category {title}: member without id: {member}") from None
        return sorted(rows, key=lambda row: row["_pageID"])

    def categories(self) -> list[Row]:
        """The album categories of the whole wiki (``list=allcategories``, 500 a request, following
        ``continue``): the titles that start with ``STICKERS_PREFIX`` or end with ``PHOTOS_SUFFIX``,
        as ``_pageName`` (with `קטגוריה:`) and ``files`` (the number of files in it), sorted by
        name. Every other category is dropped here; a category with no files is kept (the build
        decides). An empty answer is an error, and so is a category without a name or a count."""
        kept: dict[str, int] = {}
        seen = 0
        carry: dict[str, str] = {}
        while True:
            query = urllib.parse.urlencode(
                {
                    "action": "query",
                    "list": "allcategories",
                    "acprop": "size",
                    "aclimit": str(config.CATEGORIES_CHUNK),
                    "format": "json",
                    "formatversion": "2",
                    **carry,
                }
            )
            data = self._get_json(f"{config.API_ENDPOINT}?{query}")
            found = data.get("query", {}).get("allcategories") if isinstance(data, dict) else None
            if not isinstance(found, list):
                raise CargoError(f"categories: unexpected answer {str(data)[:500]}")
            for category in found:
                try:
                    name, files = str(category["category"]), int(category["files"])
                except KeyError, TypeError, ValueError:
                    raise CargoError(
                        f"categories: unexpected entry {str(category)[:200]}"
                    ) from None
                seen += 1
                if name.startswith(config.STICKERS_PREFIX) or name.endswith(config.PHOTOS_SUFFIX):
                    kept[config.CATEGORY_PREFIX + name] = files
            more = data.get("continue")
            if more is None:
                break
            if not isinstance(more, dict):
                raise CargoError(f"categories: unexpected continue {str(more)[:200]}")
            carry = {str(key): str(value) for key, value in more.items()}
        if not seen:
            raise CargoError("categories: the wiki listed none")
        return [{"_pageName": name, "files": kept[name]} for name in sorted(kept)]

    def export(self, table: str, fields: list[str], where: str | None = None) -> list[Row]:
        """All rows of a table, paged by ``limit``/``offset`` until a short page."""
        return self._paged(table, fields, where, config.ORDER_BY, None)

    def count(self, table: str, where: str | None = None) -> int:
        """The wiki's own ``COUNT(*)`` of a table, optionally filtered."""
        rows = self._paged(table, ["COUNT(*)=n"], where, None, None)
        if len(rows) != 1:
            raise CargoError(f"{table}: COUNT(*) gave {len(rows)} rows: {str(rows)[:500]}")
        return _as_count(table, rows[0].get("n"))

    def season_counts(self, table: str) -> dict[str, int]:
        """Every ``Season`` label of a table with its row count (labels read as text)."""
        rows = self._paged(table, ["Season", "COUNT(*)=n"], None, "Season", "Season")
        counts: dict[str, int] = {}
        for row in rows:
            # Cargo sends numeric text ("1937") as a number: a season label is text.
            label = str(row.get("Season", ""))
            if label in counts:
                raise CargoError(f"{table}: season {label!r} listed twice")
            counts[label] = _as_count(table, row.get("n"))
        return counts

    def _paged(
        self,
        table: str,
        fields: list[str],
        where: str | None,
        order_by: str | None,
        group_by: str | None,
    ) -> list[Row]:
        rows: list[Row] = []
        offset = 0
        while True:
            params = {
                "title": "Special:CargoExport",
                "format": "json",
                "tables": table,
                "fields": ",".join(fields),
            }
            if order_by:
                params["order by"] = order_by
            if group_by:
                params["group by"] = group_by
            params["limit"] = str(self._page_size)
            params["offset"] = str(offset)
            if where:
                params["where"] = where
            data = self._get_json(f"{config.ENDPOINT}?{urllib.parse.urlencode(params)}")
            if not isinstance(data, list):
                raise CargoError(f"{table}: expected a list, got {str(data)[:500]}")
            rows.extend(data)
            if len(data) < self._page_size:
                return rows
            offset += self._page_size
