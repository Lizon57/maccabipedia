import json
import urllib.parse
from collections.abc import Mapping

import pytest

from maccabipedia.cargo import config
from maccabipedia.cargo.client import CargoClient, CargoError, Response

JSON = "application/json; charset=utf-8"


class FakeOpener:
    def __init__(self, responses: list[Response | OSError]) -> None:
        self.responses = responses
        self.calls: list[tuple[str, Mapping[str, str], float]] = []

    def __call__(self, url: str, headers: Mapping[str, str], timeout: float) -> Response:
        self.calls.append((url, headers, timeout))
        item = self.responses.pop(0)
        if isinstance(item, OSError):
            raise item
        return item


def ok(value: object) -> Response:
    return Response(200, JSON, json.dumps(value).encode())


def make(responses: list[Response | OSError], **kwargs: int) -> tuple[CargoClient, FakeOpener]:
    opener = FakeOpener(responses)
    return CargoClient(opener, sleep=lambda _: None, **kwargs), opener


def query(url: str) -> dict[str, list[str]]:
    return urllib.parse.parse_qs(urllib.parse.urlparse(url).query)


def test_html_error_page_raises_with_body() -> None:
    html = Response(200, "text/html", b"<html>Cargo error: bad table</html>")
    client, opener = make([html, html, html])
    with pytest.raises(CargoError, match="Cargo error: bad table"):
        client.export("Football_Games", ["Season"])
    assert len(opener.calls) == 3


def test_non_200_raises() -> None:
    bad = Response(500, JSON, b"{}")
    client, _ = make([bad, bad, bad])
    with pytest.raises(CargoError, match="status 500"):
        client.export("T", ["a"])


def test_invalid_json_raises() -> None:
    bad = Response(200, JSON, b"not json")
    client, _ = make([bad, bad, bad])
    with pytest.raises(CargoError, match="not valid JSON"):
        client.export("T", ["a"])


def test_non_list_raises() -> None:
    client, _ = make([ok({"error": "x"})])
    with pytest.raises(CargoError, match="expected a list"):
        client.export("T", ["a"])


def test_paging_stops_on_short_page() -> None:
    client, opener = make([ok([{"a": 1}, {"a": 2}]), ok([{"a": 3}])], page_size=2)
    rows = client.export("T", ["a"], where="Season='1976/77'")
    assert rows == [{"a": 1}, {"a": 2}, {"a": 3}]
    first, second = (query(call[0]) for call in opener.calls)
    assert first["offset"] == ["0"]
    assert second["offset"] == ["2"]
    assert first["limit"] == ["2"]
    assert first["order by"] == [config.ORDER_BY]
    assert first["where"] == ["Season='1976/77'"]
    assert first["tables"] == ["T"]


def test_empty_result_is_one_request() -> None:
    client, opener = make([ok([])])
    assert client.export("T", ["a"]) == []
    assert len(opener.calls) == 1


def test_sends_user_agent_and_timeout() -> None:
    client, opener = make([ok([])])
    client.export("T", ["a"])
    _, headers, timeout = opener.calls[0]
    assert headers["User-Agent"].startswith("maccabipedia-new-site-exporter/")
    assert timeout == 60.0


def test_retries_then_succeeds() -> None:
    client, opener = make([OSError("boom"), Response(200, "text/html", b"x"), ok([{"a": 1}])])
    assert client.export("T", ["a"]) == [{"a": 1}]
    assert len(opener.calls) == 3


def test_sleeps_between_requests() -> None:
    sleeps: list[float] = []
    opener = FakeOpener([ok([{"a": 1}]), ok([])])
    client = CargoClient(opener, sleep=sleeps.append, page_size=1)
    client.export("T", ["a"])
    assert sleeps == [1.0]


def test_fields() -> None:
    client, opener = make([ok({"cargofields": {"Date": "Date", "Opponent": {"type": "String"}}})])
    assert client.fields("Football_Games") == ["Date", "Opponent"]
    assert query(opener.calls[0][0])["table"] == ["Football_Games"]


def test_fields_unexpected_answer() -> None:
    client, _ = make([ok({"error": {"code": "x"}})])
    with pytest.raises(CargoError, match="unexpected answer"):
        client.fields("T")
