"""Kept answers and cache headers (T124): the layer between the log and the routes."""

import hashlib
import json
import logging
from collections.abc import Iterator
from urllib.parse import quote

import pytest
from fastapi.testclient import TestClient

from maccabipedia.api.answers import ENTRY_BYTES, Answer, Answers
from maccabipedia.api.app import create_app
from maccabipedia.api.logs import JsonFormatter
from maccabipedia.api.schemas.game import GameDetail
from maccabipedia.api.schemas.site import SportSummary
from maccabipedia.api.store.read_model import ReadModel
from maccabipedia.api.store.store import Store
from maccabipedia.domain.enums import Sport
from tests.api.conftest import SampleIds

SPORTS = "/api/sports"


class CountingStore(Store):
    def __init__(self, model: ReadModel) -> None:
        super().__init__(model)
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
def store(sample_store: Store) -> CountingStore:
    return CountingStore(sample_store.model)


@pytest.fixture
def game(sample_ids: SampleIds) -> str:
    return f"/api/sports/football/games/{sample_ids.football_game}"


@pytest.fixture
def leaders(sample_ids: SampleIds) -> str:
    return f"/api/sports/football/opponents/{sample_ids.club}/leaders/all/goals"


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


@pytest.mark.parametrize(("path", "asked"), [("game", "game"), ("/api/health", "health")])
def test_games_and_health_are_built_each_time(
    client: TestClient, store: CountingStore, game: str, path: str, asked: str
) -> None:
    path = game if path == "game" else path
    assert client.get(path).status_code == 200
    assert client.get(path).status_code == 200
    assert store.asked == [asked, asked]


def test_health_and_a_404_are_never_cached(client: TestClient) -> None:
    for response in (client.get("/api/health"), client.get("/api/sports/football/games/999999")):
        assert response.headers["cache-control"] == "no-store"
        assert "etag" not in response.headers


@pytest.mark.parametrize("path", ["", "?result=win", "/choices/season"])
def test_the_search_and_its_lists_are_built_each_time(sample_store: Store, path: str) -> None:
    app = create_app(lambda: sample_store)
    with TestClient(app) as client:
        first = client.get(f"/api/sports/football/games{path}")
        assert first.status_code == 200
        assert first.headers["etag"]
        assert len(app.state.loaded.answers) == 0


@pytest.mark.parametrize("given", ["{etag}", "W/{etag}", '"other", {etag}', "*"])
def test_the_etag_the_reader_holds_answers_304(client: TestClient, game: str, given: str) -> None:
    for path in (SPORTS, game):
        etag = client.get(path).headers["etag"]
        response = client.get(path, headers={"if-none-match": given.format(etag=etag)})
        assert response.status_code == 304
        assert response.content == b""
        assert response.headers["etag"] == etag
        assert response.headers["cache-control"] == "public, max-age=60"
        assert "content-length" not in response.headers


def test_another_etag_answers_in_full(client: TestClient) -> None:
    assert client.get(SPORTS, headers={"if-none-match": '"other"'}).status_code == 200


@pytest.mark.parametrize("path", [SPORTS, "game", "/api/health", "/api/sports/cricket/seasons"])
def test_head_is_get_without_the_body(client: TestClient, game: str, path: str) -> None:
    path = game if path == "game" else path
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
        "{game}?name=a",
        "{leaders}?name=a&name=a",
    ],
)
def test_an_unknown_or_repeated_query_is_a_404(
    client: TestClient, game: str, leaders: str, address: str
) -> None:
    response = client.get(address.format(game=game, leaders=leaders))
    assert response.status_code == 404
    assert response.json() == {"detail": "Not Found"}


def test_a_declared_query_still_works_and_is_part_of_the_address(
    client: TestClient, leaders: str, sample_ids: SampleIds
) -> None:
    assert client.get(leaders).status_code == 200
    assert client.get(f"{leaders}?name={quote(sample_ids.club_name)}").status_code == 200
    # No name of the club: not answered from what was kept for another query.
    assert client.get(f"{leaders}?name=%D7%90%D7%99%D7%9F").status_code == 404


def test_an_id_has_one_spelling(client: TestClient, sample_ids: SampleIds) -> None:
    answers: Answers = client.app.state.loaded.answers  # type: ignore[attr-defined]
    path = "/api/sports/football/opponents"
    assert client.get(f"{path}/{sample_ids.club}").status_code == 200
    number = str(sample_ids.club)
    for other in (f"000{number}", f"%2B{number}", f"%20{number}%20", f"{number}.0", "-5"):
        assert client.get(f"{path}/{other}").status_code == 404, other
    assert len(answers) == 1


def test_spellings_of_one_query_share_an_entry(
    client: TestClient, leaders: str, sample_ids: SampleIds
) -> None:
    answers: Answers = client.app.state.loaded.answers  # type: ignore[attr-defined]
    for address in (SPORTS, f"{SPORTS}?", f"{SPORTS}?&", f"{SPORTS}?&&&"):
        assert client.get(address).status_code == 200, address
    assert len(answers) == 1
    name = quote(sample_ids.club_name)
    for query in (f"name={name}", f"name={name.lower()}", f"n%61me={name}", f"&name={name}&"):
        assert client.get(f"{leaders}?{query}").status_code == 200, query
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
