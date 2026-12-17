"""A small, careful Cargo client: sequential, paged, and strict about what comes back."""

import json
import time
import urllib.error
import urllib.parse
import urllib.request
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from typing import Any

from maccabipedia.cargo import config


class CargoError(RuntimeError):
    """Cargo (or the network) did not give us the JSON we asked for."""


@dataclass(frozen=True)
class Response:
    status: int
    content_type: str
    body: bytes


# (url, headers, timeout in seconds) -> Response. Tests pass a fake.
Opener = Callable[[str, Mapping[str, str], float], Response]
Row = dict[str, Any]


def urllib_opener(url: str, headers: Mapping[str, str], timeout: float) -> Response:
    request = urllib.request.Request(url, headers=dict(headers))
    try:
        with urllib.request.urlopen(request, timeout=timeout) as reply:
            return Response(reply.status, reply.headers.get("Content-Type", ""), reply.read())
    except urllib.error.HTTPError as error:
        return Response(error.code, error.headers.get("Content-Type", ""), error.read())


class CargoClient:
    def __init__(
        self,
        opener: Opener = urllib_opener,
        *,
        sleep: Callable[[float], None] = time.sleep,
        delay: float = 1.0,
        timeout: float = 60.0,
        attempts: int = 3,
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
        """GET and parse; tries up to ``attempts`` times, with the delay between requests."""
        headers = {"User-Agent": config.USER_AGENT, "Accept": "application/json"}
        last_error = CargoError(f"{url}: no attempt made")
        for _ in range(self._attempts):
            if self.request_count:
                self._sleep(self._delay)
            self.request_count += 1
            try:
                response = self._opener(url, headers, self._timeout)
            except OSError as error:
                last_error = CargoError(f"{url}: {error}")
                continue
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

    def fields(self, table: str) -> list[str]:
        """Every column name of a Cargo table (``action=cargofields``)."""
        query = urllib.parse.urlencode({"action": "cargofields", "table": table, "format": "json"})
        data = self._get_json(f"{config.API_ENDPOINT}?{query}")
        if not isinstance(data, dict) or not isinstance(data.get("cargofields"), dict):
            raise CargoError(f"cargofields for {table}: unexpected answer {str(data)[:500]}")
        return list(data["cargofields"])

    def export(self, table: str, fields: list[str], where: str | None = None) -> list[Row]:
        """All rows of a table, paged by ``limit``/``offset`` until a short page."""
        rows: list[Row] = []
        offset = 0
        while True:
            params = {
                "title": "Special:CargoExport",
                "format": "json",
                "tables": table,
                "fields": ",".join(fields),
                "order by": config.ORDER_BY,
                "limit": str(self._page_size),
                "offset": str(offset),
            }
            if where:
                params["where"] = where
            data = self._get_json(f"{config.ENDPOINT}?{urllib.parse.urlencode(params)}")
            if not isinstance(data, list):
                raise CargoError(f"{table}: expected a list, got {str(data)[:500]}")
            rows.extend(data)
            if len(data) < self._page_size:
                return rows
            offset += self._page_size
