"""The API's log lines (T62): a JSON object on one line, the same names as the web server's.

Always stdout, so stdout is pure JSON. `LOG_FORMAT=json|text` (JSON by default), `LOG_LEVEL`
(default `info`). Never logged: IP address, headers, cookies, the query string, bodies.
"""

import json
import logging
import os
import re
import sys
import time
import traceback
import uuid
from contextvars import ContextVar
from datetime import UTC, datetime
from typing import Any
from urllib.parse import quote

from starlette.datastructures import MutableHeaders
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

__all__ = [
    "REQUEST_ID_HEADER",
    "JsonFormatter",
    "RequestLog",
    "TextFormatter",
    "configure_logging",
    "log_event",
    "request_id_var",
]

REQUEST_ID_HEADER = "x-request-id"
MAX_PATH = 300
SERVICE = "api"
_CONTROL = re.compile(r"[\x00-\x1f\x7f-\x9f\u2028\u2029]")
_LOGGER = logging.getLogger("maccabipedia.api")

#: The current request's ID, set by `RequestLog` for the code that runs under it.
request_id_var: ContextVar[str | None] = ContextVar("request_id", default=None)


def _level(record: logging.LogRecord) -> str:
    if record.levelno >= logging.ERROR:
        return "error"
    if record.levelno >= logging.WARNING:
        return "warning"
    return "info" if record.levelno >= logging.INFO else "debug"


def _error_field(record: logging.LogRecord) -> dict[str, str] | None:
    info = record.exc_info
    if not isinstance(info, tuple) or info[1] is None:
        return None
    stack = "".join(traceback.format_exception(*info)).rstrip()
    return {"type": type(info[1]).__name__, "stack": stack}


def _fields(record: logging.LogRecord) -> dict[str, Any]:
    fields: dict[str, Any] = getattr(record, "fields", {})
    return {key: value for key, value in fields.items() if value is not None}


class JsonFormatter(logging.Formatter):
    """One JSON object a line: always time, level, service, event, message; then what is known."""

    def format(self, record: logging.LogRecord) -> str:
        moment = datetime.fromtimestamp(record.created, UTC)
        line: dict[str, Any] = {
            "time": moment.isoformat(timespec="milliseconds").replace("+00:00", "Z"),
            "level": _level(record),
            "service": SERVICE,
            "event": getattr(record, "event", "server"),
            "message": record.getMessage(),
        }
        request_id = request_id_var.get()
        if request_id is not None:
            line["request_id"] = request_id
        line.update(_fields(record))
        error = _error_field(record)
        if error is not None:
            line["error"] = error
        return json.dumps(line, ensure_ascii=False)


class TextFormatter(logging.Formatter):
    """`info request GET /football/seasons/1976-77 200 41ms 3f9c2a1b`, for a person."""

    def format(self, record: logging.LogRecord) -> str:
        event = getattr(record, "event", "server")
        fields = _fields(record)
        parts = [_level(record), event]
        if event == "request":
            parts += [str(fields.get("method")), str(fields.get("path")), str(fields.get("status"))]
            parts.append(f"{fields.get('ms')}ms")
        else:
            parts.append(_CONTROL.sub(" ", record.getMessage()))
        request_id = request_id_var.get()
        if request_id is not None:
            parts.append(request_id[:8])
        text = " ".join(parts)
        error = _error_field(record)
        return text if error is None else f"{text}\n{error['stack']}"


def configure_logging() -> None:
    """Our handler on the root logger, so uvicorn's own lines (`server`) come in the same shape."""
    text = os.environ.get("LOG_FORMAT", "").strip().lower() == "text"
    level = os.environ.get("LOG_LEVEL", "").strip().upper()
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(TextFormatter() if text else JsonFormatter())
    root = logging.getLogger()
    root.handlers[:] = [handler]
    root.setLevel(level if level in {"DEBUG", "INFO", "WARNING", "ERROR"} else "INFO")


def log_event(
    level: int, event: str, message: str, *, exc: BaseException | None = None, **fields: Any
) -> None:
    """One line. `event` is a fixed English name; `message` is for a person."""
    _LOGGER.log(
        level,
        message,
        exc_info=None if exc is None else (type(exc), exc, exc.__traceback__),
        extra={"event": event, "fields": fields},
    )


def is_request_id(value: str) -> bool:
    """A well-formed UUID: the only shape an ID may have in a log line."""
    try:
        return str(uuid.UUID(value)) == value.lower()
    except ValueError:
        return False


def _describe(error: BaseException) -> str:
    """`str(error)`, which an exception of our own or a library may make fail."""
    try:
        return str(error)
    except Exception:
        return "(its text could not be made)"


def _clean_path(raw: bytes) -> str:
    # Still encoded (a `%0A` stays text), so no reader can fake a line.
    return raw.decode("ascii", errors="replace")[:MAX_PATH]


class RequestLog:
    """Plain ASGI middleware: the request's ID and its one line; an exception is answered here."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        started = time.perf_counter()
        given = MutableHeaders(scope=scope).get(REQUEST_ID_HEADER, "")
        request_id = given.lower() if is_request_id(given) else str(uuid.uuid4())
        token = request_id_var.set(request_id)
        status = 0
        begun = False

        async def send_with_id(message: Message) -> None:
            nonlocal status, begun
            if message["type"] == "http.response.start":
                begun = True
                status = message["status"]
                MutableHeaders(scope=message)[REQUEST_ID_HEADER] = request_id
            await send(message)

        path = _clean_path(scope.get("raw_path") or quote(scope["path"]).encode())
        method = str(scope["method"])
        try:
            try:
                await self.app(scope, receive, send_with_id)
            except Exception as error:
                log_event(
                    logging.ERROR,
                    "error",
                    f"{type(error).__name__}: {_describe(error)}",
                    exc=error,
                    method=method,
                    path=path,
                )
                if begun:
                    raise
                await self._answer_500(scope, receive, send_with_id)
            quiet = path == "/api/health" and status == 200
            log_event(
                logging.DEBUG if quiet else logging.INFO,
                "request",
                f"{method} {path} {status}",
                method=method,
                path=path,
                status=status,
                ms=round((time.perf_counter() - started) * 1000),
            )
        finally:
            request_id_var.reset(token)

    @staticmethod
    async def _answer_500(scope: Scope, receive: Receive, send: Send) -> None:
        answer = JSONResponse(
            status_code=500,
            content={"detail": "Internal Server Error"},
            headers={"cache-control": "no-store"},
        )
        await answer(scope, receive, send)
