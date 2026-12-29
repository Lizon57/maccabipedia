"""The API's log lines (T62): their shape, the request ID, one line a request, the 500."""

import asyncio
import io
import json
import logging
import uuid
from collections.abc import Iterator, MutableMapping
from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from maccabipedia.api.app import create_app
from maccabipedia.api.logs import (
    JsonFormatter,
    RequestLog,
    TextFormatter,
    configure_logging,
    is_request_id,
    log_event,
    request_id_var,
)
from maccabipedia.api.store.store import Store
from tests.api.conftest import SampleIds

GIVEN = "3f9c2a1b-5d4e-4f60-8a7b-9c0d1e2f3a4b"
SECRET = "do-not-log"


class Capture:
    def __init__(self, formatter: logging.Formatter) -> None:
        self.stream = io.StringIO()
        self.handler = logging.StreamHandler(self.stream)
        self.handler.setFormatter(formatter)

    def lines(self) -> list[str]:
        return [line for line in self.stream.getvalue().splitlines() if line]

    def json(self) -> list[dict[str, Any]]:
        return [json.loads(line) for line in self.lines()]


@pytest.fixture
def capture() -> Iterator[Capture]:
    captured = Capture(JsonFormatter())
    logger = logging.getLogger("maccabipedia.api")
    logger.addHandler(captured.handler)
    logger.setLevel(logging.DEBUG)
    logger.propagate = False
    yield captured
    logger.removeHandler(captured.handler)
    logger.setLevel(logging.NOTSET)
    logger.propagate = True


def _app(store: Store) -> FastAPI:
    app = create_app(lambda: store)

    def boom() -> None:
        raise RuntimeError("it broke")

    app.add_api_route("/api/boom", boom)
    return app


@pytest.fixture
def client(sample_store: Store) -> Iterator[TestClient]:
    with TestClient(_app(sample_store), raise_server_exceptions=False) as test_client:
        yield test_client


def _requests(capture: Capture) -> list[dict[str, Any]]:
    return [line for line in capture.json() if line["event"] == "request"]


def test_a_request_line_has_the_fields(
    client: TestClient, capture: Capture, sample_ids: SampleIds
) -> None:
    path = f"/api/sports/football/games/{sample_ids.football_game}"
    assert client.get(f"{path}?q={SECRET}").status_code == 404  # an unknown query (T124)
    (line,) = _requests(capture)
    assert list(line)[:5] == ["time", "level", "service", "event", "message"]
    assert list(line)[5:] == ["request_id", "method", "path", "status", "ms"]
    assert line["time"].endswith("Z") and line["time"][10] == "T"
    assert (line["level"], line["service"], line["event"]) == ("info", "api", "request")
    assert (line["method"], line["path"], line["status"]) == ("GET", path, 404)
    assert isinstance(line["ms"], int)
    assert uuid.UUID(line["request_id"]).version == 4
    assert SECRET not in "".join(capture.lines())


def test_a_given_id_is_used_and_returned(client: TestClient, capture: Capture) -> None:
    response = client.get("/api/sports", headers={"x-request-id": GIVEN.upper()})
    assert response.headers["x-request-id"] == GIVEN
    assert _requests(capture)[0]["request_id"] == GIVEN


@pytest.mark.parametrize(
    "given", ["nope", "\r\nforged", "3f9c2a1b5d4e4f608a7b9c0d1e2f3a4b", "{" + GIVEN + "}"]
)
def test_a_malformed_id_is_replaced_by_a_new_one(
    client: TestClient, capture: Capture, given: str
) -> None:
    sent = client.get("/api/sports", headers={"x-request-id": given}).headers["x-request-id"]
    assert sent != given
    assert is_request_id(sent)
    assert _requests(capture)[0]["request_id"] == sent


def test_a_request_with_no_id_gets_one(client: TestClient, capture: Capture) -> None:
    sent = client.get("/api/sports").headers["x-request-id"]
    assert _requests(capture)[0]["request_id"] == sent


def test_the_id_is_on_a_404_and_one_line_a_request(client: TestClient, capture: Capture) -> None:
    response = client.get("/api/sports/cricket/games/1")
    assert response.status_code == 404
    (line,) = capture.json()
    assert line["status"] == 404
    assert line["request_id"] == response.headers["x-request-id"]


def test_an_exception_is_logged_once_with_its_stack_and_answers_500(
    client: TestClient, capture: Capture
) -> None:
    response = client.get("/api/boom?q=secret", headers={"x-request-id": GIVEN})
    assert response.status_code == 500
    assert response.json() == {"detail": "Internal Server Error"}
    assert response.headers["x-request-id"] == GIVEN
    assert response.headers["cache-control"] == "no-store"
    error, request = capture.json()
    assert (error["level"], error["event"], error["request_id"]) == ("error", "error", GIVEN)
    assert error["error"]["type"] == "RuntimeError"
    assert "raise RuntimeError" in error["error"]["stack"]
    assert error["path"] == "/api/boom"
    assert (request["event"], request["status"], request["request_id"]) == ("request", 500, GIVEN)
    assert "secret" not in "".join(capture.lines())


def test_good_health_is_debug(client: TestClient, capture: Capture) -> None:
    client.get("/api/health")
    (line,) = capture.json()
    assert (line["level"], line["path"]) == ("debug", "/api/health")


def test_the_path_stays_encoded_and_is_cut(client: TestClient, capture: Capture) -> None:
    client.get("/api/%0Afake%0A" + "a" * 400)
    (line,) = capture.json()
    assert "\n" not in capture.lines()[0]
    assert line["path"].startswith("/api/%0Afake%0A")
    assert len(line["path"]) == 300


def test_text_format_is_one_short_line() -> None:
    captured = Capture(TextFormatter())
    logger = logging.getLogger("maccabipedia.api")
    logger.addHandler(captured.handler)
    logger.setLevel(logging.INFO)
    token = request_id_var.set(GIVEN)
    try:
        log_event(logging.INFO, "request", "x", method="GET", path="/a", status=200, ms=41)
        log_event(logging.ERROR, "error", "bad")
    finally:
        request_id_var.reset(token)
        logger.removeHandler(captured.handler)
        logger.setLevel(logging.NOTSET)
    assert captured.lines() == ["info request GET /a 200 41ms 3f9c2a1b", "error error bad 3f9c2a1b"]


def test_configure_logging_reads_the_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    root = logging.getLogger()
    before, level = list(root.handlers), root.level
    try:
        monkeypatch.setenv("LOG_FORMAT", "text")
        monkeypatch.setenv("LOG_LEVEL", "warning")
        configure_logging()
        assert isinstance(root.handlers[0].formatter, TextFormatter)
        assert root.level == logging.WARNING
        monkeypatch.delenv("LOG_FORMAT")
        monkeypatch.delenv("LOG_LEVEL")
        configure_logging()
        assert isinstance(root.handlers[0].formatter, JsonFormatter)
        assert root.level == logging.INFO
    finally:
        root.handlers[:] = before
        root.setLevel(level)


class _SilentFailure(Exception):
    def __str__(self) -> str:
        raise ValueError("no text")


def test_an_exception_whose_text_fails_still_gives_our_line_and_the_500(
    capture: Capture, sample_store: Store
) -> None:
    app = create_app(lambda: sample_store)

    def boom() -> None:
        raise _SilentFailure

    app.add_api_route("/api/silent", boom)
    with TestClient(app, raise_server_exceptions=False) as test_client:
        response = test_client.get("/api/silent")
    assert response.status_code == 500
    error, request = capture.json()
    assert (error["event"], error["error"]["type"]) == ("error", "_SilentFailure")
    assert request["status"] == 500


def test_text_mode_turns_control_characters_of_a_message_into_spaces() -> None:
    captured = Capture(TextFormatter())
    logger = logging.getLogger("maccabipedia.api")
    logger.addHandler(captured.handler)
    logger.setLevel(logging.INFO)
    try:
        log_event(logging.WARNING, "kept_answer_used", "a\nb\rc\x1b[0md\u2028e")
    finally:
        logger.removeHandler(captured.handler)
        logger.setLevel(logging.NOTSET)
    assert captured.lines() == ["warning kept_answer_used a b c [0md e"]


def test_the_path_without_a_raw_path_is_quoted(capture: Capture) -> None:
    sent: list[MutableMapping[str, Any]] = []

    async def app(scope: Any, receive: Any, send: Any) -> None:
        await send({"type": "http.response.start", "status": 200, "headers": []})
        await send({"type": "http.response.body", "body": b""})

    async def collect(message: MutableMapping[str, Any]) -> None:
        sent.append(message)

    scope = {"type": "http", "method": "GET", "path": "/api/a\nb é", "headers": []}
    asyncio.run(RequestLog(app)(scope, _no_receive, collect))
    assert capture.json()[0]["path"] == "/api/a%0Ab%20%C3%A9"


async def _no_receive() -> dict[str, Any]:
    return {"type": "http.disconnect"}


MARKERS = {
    "query": "qrymark",
    "cookie": "cookiemark",
    "user-agent": "agentmark",
    "referer": "refmark",
    "x-forwarded-for": "fwdmark",
}


@pytest.mark.parametrize("format_name", ["json", "text"])
@pytest.mark.parametrize("path", ["/api/sports", "/api/sports/cricket/games/1", "/api/boom"])
def test_nothing_private_reaches_a_line(sample_store: Store, path: str, format_name: str) -> None:
    captured = Capture(JsonFormatter() if format_name == "json" else TextFormatter())
    logger = logging.getLogger("maccabipedia.api")
    logger.addHandler(captured.handler)
    logger.setLevel(logging.DEBUG)
    logger.propagate = False
    try:
        with TestClient(
            _app(sample_store), raise_server_exceptions=False, client=("203.0.113.77", 4242)
        ) as c:
            c.get(
                f"{path}?q={MARKERS['query']}",
                headers={
                    "Cookie": f"a={MARKERS['cookie']}",
                    "User-Agent": MARKERS["user-agent"],
                    "Referer": f"http://x/{MARKERS['referer']}",
                    "X-Forwarded-For": MARKERS["x-forwarded-for"],
                },
            )
    finally:
        logger.removeHandler(captured.handler)
        logger.setLevel(logging.NOTSET)
        logger.propagate = True
    text = captured.stream.getvalue()
    assert text
    for marker in [*MARKERS.values(), "203.0.113.77", "testclient"]:
        assert marker not in text
