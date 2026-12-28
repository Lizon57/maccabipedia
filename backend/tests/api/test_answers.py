"""Kept answers and cache headers (T124): the layer between the log and the routes."""

import hashlib
import json
import logging
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from maccabipedia.api.answers import ENTRY_BYTES, Answer, Answers
from maccabipedia.api.app import create_app
from maccabipedia.api.logs import JsonFormatter
from maccabipedia.api.schemas.game import GameDetail
from maccabipedia.api.schemas.site import SportSummary
from maccabipedia.domain.enums import Sport
from tests.api.fake_store import FOOTBALL_GAME_ID, OPPONENT, FakeStore

SPORTS = "/api/sports"
GAME = f"/api/sports/football/games/{FOOTBALL_GAME_ID}"


class CountingStore(FakeStore):
    def __init__(self) -> None:
        super().__init__()
        self.asked: list[str] = []

    def sports(self) -> list[SportSummary]:
        self.asked.append("sports")
        return super().sports()

    def game(self, sport: Sport, game_id: int) -> GameDetail | None:
        self.asked.append("game")
        return super().game(sport, game_id)

    def data_version(self) -> str:
        self.asked.append("health")
        return super().data_version()


@pytest.fixture
def store() -> CountingStore:
    return CountingStore()


@pytest.fixture
def client(store: CountingStore) -> Iterator[TestClient]:
    with TestClient(create_app(lambda: store)) as test_client:
        yield test_client


def test_a_second_ask_does_not_reach_the_store(client: TestClient, store: CountingStore) -> None:
    first, second = client.get(SPORTS), client.get(SPORTS)
    assert store.asked == ["sports"]
    assert second.content == first.content
    etag = f'"{hashlib.sha256(first.content).hexdigest()[:32]}"'
    for response in (first, second):
        assert response.status_code == 200
        assert response.headers["content-type"] == "application/json"
        assert response.headers["content-length"] == str(len(first.content))
        assert response.headers["etag"] == etag
        assert response.headers["cache-control"] == "public, max-age=60"


@pytest.mark.parametrize(("path", "asked"), [(GAME, "game"), ("/api/health", "health")])
def test_games_and_health_are_built_each_time(
    client: TestClient, store: CountingStore, path: str, asked: str
) -> None:
    assert client.get(path).status_code == 200
    assert client.get(path).status_code == 200
    assert store.asked == [asked, asked]


def test_health_and_a_404_are_never_cached(client: TestClient) -> None:
    for response in (client.get("/api/health"), client.get("/api/sports/football/games/999999")):
        assert response.headers["cache-control"] == "no-store"
        assert "etag" not in response.headers


@pytest.mark.parametrize("given", ["{etag}", "W/{etag}", '"other", {etag}', "*"])
def test_the_etag_the_reader_holds_answers_304(client: TestClient, given: str) -> None:
    for path in (SPORTS, GAME):
        etag = client.get(path).headers["etag"]
        response = client.get(path, headers={"if-none-match": given.format(etag=etag)})
        assert response.status_code == 304
        assert response.content == b""
        assert response.headers["etag"] == etag
        assert response.headers["cache-control"] == "public, max-age=60"
        assert "content-length" not in response.headers


def test_another_etag_answers_in_full(client: TestClient) -> None:
    assert client.get(SPORTS, headers={"if-none-match": '"other"'}).status_code == 200


@pytest.mark.parametrize("path", [SPORTS, GAME, "/api/health", "/api/sports/cricket/seasons"])
def test_head_is_get_without_the_body(client: TestClient, path: str) -> None:
    head, get = client.head(path), client.get(path)
    assert head.status_code == get.status_code
    assert head.content == b""
    skipped = {"x-request-id"}
    assert {k: v for k, v in head.headers.items() if k not in skipped} == {
        k: v for k, v in get.headers.items() if k not in skipped
    }


@pytest.mark.parametrize(
    "address",
    [
        "/api/sports?x=1",
        "/api/sports?x",
        "/api/health?t=1",
        f"{GAME}?name=a",
        f"/api/sports/football/opponents/{OPPONENT.id}/leaders/all/goals?name=a&name=a",
    ],
)
def test_an_unknown_or_repeated_query_is_a_404(client: TestClient, address: str) -> None:
    response = client.get(address)
    assert response.status_code == 404
    assert response.json() == {"detail": "Not Found"}


def test_a_declared_query_still_works_and_is_part_of_the_address(client: TestClient) -> None:
    path = f"/api/sports/football/opponents/{OPPONENT.id}/leaders/all/goals"
    assert client.get(path).status_code == 200
    assert client.get(f"{path}?name=a").status_code == 200
    # The fake store knows no such name: not answered from what was kept for another query.
    assert client.get(f"{path}?name=%D7%90%D7%99%D7%9F").status_code == 404


def test_an_id_has_one_spelling(client: TestClient) -> None:
    answers: Answers = client.app.state.answers  # type: ignore[attr-defined]
    path = "/api/sports/football/opponents"
    assert client.get(f"{path}/{OPPONENT.id}").status_code == 200
    number = str(OPPONENT.id)
    for other in (f"000{number}", f"%2B{number}", f"%20{number}%20", f"{number}.0", "-5"):
        assert client.get(f"{path}/{other}").status_code == 404, other
    assert len(answers) == 1


def test_spellings_of_one_query_share_an_entry(client: TestClient) -> None:
    answers: Answers = client.app.state.answers  # type: ignore[attr-defined]
    for address in (SPORTS, f"{SPORTS}?", f"{SPORTS}?&", f"{SPORTS}?&&&"):
        assert client.get(address).status_code == 200, address
    assert len(answers) == 1
    path = f"/api/sports/football/opponents/{OPPONENT.id}/leaders/all/goals"
    for query in ("name=a", "name=%61", "n%61me=a", "&name=a&"):
        assert client.get(f"{path}?{query}").status_code == 200, query
    assert len(answers) == 2


def test_a_kept_answer_has_its_own_request_id_and_log_line(
    client: TestClient, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.INFO, "maccabipedia.api")
    first = client.get(SPORTS).headers["x-request-id"]
    caplog.clear()
    second = client.get(SPORTS).headers["x-request-id"]
    assert second != first
    (record,) = [r for r in caplog.records if r.name == "maccabipedia.api"]
    line = json.loads(JsonFormatter().format(record))
    assert (line["event"], line["path"], line["status"]) == ("request", SPORTS, 200)


def _answer(size: int) -> Answer:
    return Answer(body=b"x" * size, headers=(), etag='"e"')


def test_the_least_recently_asked_goes_out_first() -> None:
    cost = ENTRY_BYTES + 10  # an address of 2 and a body of 8
    answers = Answers(limit=2 * cost + 5)
    for path in ("/a", "/b"):
        answers.keep((path, ()), _answer(8))
    assert answers.get(("/a", ())) is not None
    answers.keep(("/c", ()), _answer(8))
    kept = [answers.get((path, ())) is not None for path in ("/a", "/b", "/c")]
    assert kept == [True, False, True]
    assert answers.size == 2 * cost


def test_an_answer_over_the_limit_is_not_kept() -> None:
    answers = Answers(limit=ENTRY_BYTES + 20)
    answers.keep(("/a", ()), _answer(8))
    answers.keep(("/b", ()), _answer(19))  # 1 over the limit with its address
    assert answers.get(("/a", ())) is not None
    assert answers.get(("/b", ())) is None
