"""Finished answers kept as bytes, and the cache headers (T124).

One loaded data never changes, so the same address always gets the same bytes: the second ask
needs no store. This is for load; D183 turned a cache down as a cure for a slow first ask, which
it is not. The kept answers are part of `Loaded`, beside their store, so new data comes with an
empty set of them (T132).
"""

import hashlib
import re
from collections import OrderedDict
from dataclasses import dataclass, field
from urllib.parse import parse_qsl

from starlette.datastructures import Headers
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from maccabipedia.api.store.store import Store

__all__ = [
    "CACHE_CONTROL",
    "ENTRY_BYTES",
    "KEPT_BYTES",
    "Answer",
    "Answers",
    "KeptAnswers",
    "Loaded",
]

#: All season answers are about 15 MB and all player answers about 22 MB: what is asked for fits.
KEPT_BYTES = 64 * 1024 * 1024
CACHE_CONTROL = b"public, max-age=60"
#: What an entry holds besides its body and address (headers, objects): about 700 bytes measured.
ENTRY_BYTES = 1024
_HEALTH = "/api/health"
# 8,729 games at 2 ms each, and a search of them for every mix of filters (T13), would push out
# the slow answers, so these are built every time: a game, the search, a list of its choices.
_GAMES = re.compile(r"/api/sports/[^/]+/games(/[^/]+){0,2}")
# The headers this layer writes itself; any other header of the inner answer is kept.
_OURS = frozenset({b"etag", b"cache-control"})

#: The path and the query as it is read, sorted: spellings of one query are one entry.
Key = tuple[str, tuple[tuple[str, str], ...]]
RawHeaders = tuple[tuple[bytes, bytes], ...]


@dataclass(frozen=True)
class Answer:
    """A 200: its body, the inner answer's headers (type and length among them) and its ETag."""

    body: bytes
    headers: RawHeaders
    etag: str


class Answers:
    """The kept answers, at most `limit` bytes (`ENTRY_BYTES` counted for each besides its body
    and address); the least recently asked goes out first. No lock: only the ASGI layer uses it,
    which runs on the event loop alone and never awaits between reading and writing here."""

    def __init__(self, limit: int = KEPT_BYTES) -> None:
        self.limit = limit
        self.size = 0
        self._kept: OrderedDict[Key, Answer] = OrderedDict()

    @staticmethod
    def _cost(key: Key, answer: Answer) -> int:
        path, query = key
        address = len(path) + sum(len(name) + len(value) for name, value in query)
        return len(answer.body) + address + ENTRY_BYTES

    def __len__(self) -> int:
        return len(self._kept)

    def get(self, key: Key) -> Answer | None:
        answer = self._kept.get(key)
        if answer is not None:
            self._kept.move_to_end(key)
        return answer

    def keep(self, key: Key, answer: Answer) -> None:
        cost = self._cost(key, answer)
        if cost > self.limit:
            return
        old = self._kept.pop(key, None)  # two first asks of one address can both get here
        if old is not None:
            self.size -= self._cost(key, old)
        self._kept[key] = answer
        self.size += cost
        while self.size > self.limit:
            gone, dropped = self._kept.popitem(last=False)
            self.size -= self._cost(gone, dropped)


@dataclass(frozen=True)
class Loaded:
    """One data: its store and the answers built from it. `app.state.loaded` is replaced whole."""

    store: Store
    answers: Answers = field(default_factory=Answers)


def _matches(if_none_match: list[str], etag: str) -> bool:
    """The weak comparison of `If-None-Match`: any of a comma list, or `*`."""
    for given in ",".join(if_none_match).split(","):
        tag = given.strip()
        if tag == "*" or tag.removeprefix("W/") == etag:
            return True
    return False


class KeptAnswers:
    """Plain ASGI middleware for `GET` and `HEAD` under `/api/`: keeps each 200 (not the games'
    addresses, not health), sends `ETag` and `Cache-Control`, answers 304, and `HEAD` as `GET`
    without a body."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if (
            scope["type"] != "http"
            or scope["method"] not in ("GET", "HEAD")
            or not scope["path"].startswith("/api/")
        ):
            await self.app(scope, receive, send)
            return
        # Taken once: the route reads this same one, so an answer built from old data is kept
        # with the old data, also when new data is swapped in meanwhile.
        loaded: Loaded = scope["app"].state.loaded
        answers = loaded.answers
        path: str = scope["path"]
        # As Starlette reads a query: `?name=a`, `?name=%61` and `?name=a&` are one.
        query = parse_qsl(scope.get("query_string", b"").decode("latin-1"), keep_blank_values=True)
        key = (path, tuple(sorted(query)))
        answer = answers.get(key)
        if answer is None:
            status, headers, body = await self._ask(scope, receive, loaded)
            if status != 200 or path == _HEALTH:
                headers = (*headers, (b"cache-control", b"no-store"))
                await self._send(scope, send, status, headers, body)
                return
            etag = f'"{hashlib.sha256(body).hexdigest()[:32]}"'
            answer = Answer(body=body, headers=headers, etag=etag)
            if _GAMES.fullmatch(path) is None:
                answers.keep(key, answer)
        cache = ((b"etag", answer.etag.encode("ascii")), (b"cache-control", CACHE_CONTROL))
        if _matches(Headers(scope=scope).getlist("if-none-match"), answer.etag):
            await self._send(scope, send, 304, cache, b"")
            return
        await self._send(scope, send, 200, (*answer.headers, *cache), answer.body)

    async def _ask(
        self, scope: Scope, receive: Receive, loaded: Loaded
    ) -> tuple[int, RawHeaders, bytes]:
        """The inner app's whole answer to a `GET` of this address."""
        status = 0
        headers: RawHeaders = ()
        chunks: list[bytes] = []

        async def collect(message: Message) -> None:
            nonlocal status, headers
            if message["type"] == "http.response.start":
                status = message["status"]
                headers = tuple(
                    (name, value)
                    for name, value in message.get("headers", ())
                    if name.lower() not in _OURS
                )
            elif message["type"] == "http.response.body":
                chunks.append(message.get("body", b""))

        # The data goes into a copy, never into the server's own scope: uvicorn's objects of a
        # connection refer to each other, so what its scope holds is freed only by a clean-up, and
        # one closed during a load is frozen and keeps the old data for good.
        state = {**scope.get("state", {}), "loaded": loaded}
        await self.app({**scope, "method": "GET", "state": state}, receive, collect)
        return status, headers, b"".join(chunks)

    @staticmethod
    async def _send(
        scope: Scope, send: Send, status: int, headers: RawHeaders, body: bytes
    ) -> None:
        # A new list each time: `RequestLog` adds the request's ID to it.
        await send({"type": "http.response.start", "status": status, "headers": list(headers)})
        body = b"" if scope["method"] == "HEAD" else body
        await send({"type": "http.response.body", "body": body})
