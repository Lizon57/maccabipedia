import http.client
import json
import urllib.parse
from collections.abc import Mapping

import pytest

from maccabipedia.cargo import config
from maccabipedia.cargo.client import CargoClient, CargoError, Response, _seconds

JSON = "application/json; charset=utf-8"


class FakeOpener:
    def __init__(self, responses: list[Response | Exception]) -> None:
        self.responses = responses
        self.calls: list[tuple[str, Mapping[str, str], float]] = []

    def __call__(self, url: str, headers: Mapping[str, str], timeout: float) -> Response:
        self.calls.append((url, headers, timeout))
        item = self.responses.pop(0)
        if isinstance(item, Exception):
            raise item
        return item


def ok(value: object) -> Response:
    return Response(200, JSON, json.dumps(value).encode())


def make(responses: list[Response | Exception], **kwargs: int) -> tuple[CargoClient, FakeOpener]:
    opener = FakeOpener(responses)
    return CargoClient(opener, sleep=lambda _: None, **kwargs), opener


def query(url: str) -> dict[str, list[str]]:
    return urllib.parse.parse_qs(urllib.parse.urlparse(url).query)


def test_html_error_page_raises_with_body() -> None:
    html = Response(200, "text/html", b"<html>Cargo error: bad table</html>")
    client, opener = make([html] * 4)
    with pytest.raises(CargoError, match="Cargo error: bad table"):
        client.export("Football_Games", ["Season"])
    assert len(opener.calls) == 4


def test_non_200_raises() -> None:
    bad = Response(500, JSON, b"{}")
    client, _ = make([bad] * 4)
    with pytest.raises(CargoError, match="status 500"):
        client.export("T", ["a"])


def test_invalid_json_raises() -> None:
    bad = Response(200, JSON, b"not json")
    client, _ = make([bad] * 4)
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


CATEGORY = "קטגוריה:משחקי זכייה בתואר (כדורגל)"


def member(page_id: int, kind: str = "page") -> dict[str, object]:
    return {"pageid": page_id, "ns": 0, "title": f"משחק {page_id}", "type": kind}


def test_category_members_follow_continue_until_there_is_none() -> None:
    first = {
        "continue": {"cmcontinue": "page|X|9", "continue": "-||"},
        "query": {"categorymembers": [member(30), member(10)]},
    }
    second = {"batchcomplete": True, "query": {"categorymembers": [member(20)]}}
    client, opener = make([ok(first), ok(second)])
    rows = client.category_members(CATEGORY)
    assert rows == [
        {"_pageID": 10, "_pageName": "משחק 10"},
        {"_pageID": 20, "_pageName": "משחק 20"},
        {"_pageID": 30, "_pageName": "משחק 30"},
    ]
    one, two = (query(call[0]) for call in opener.calls)
    assert one["cmtitle"] == [CATEGORY] and one["cmlimit"] == ["500"]
    assert one["list"] == ["categorymembers"] and one["formatversion"] == ["2"]
    assert "cmcontinue" not in one
    assert (two["cmcontinue"], two["continue"]) == (["page|X|9"], ["-||"])


def test_a_category_with_no_members_is_an_error() -> None:
    client, _ = make([ok({"batchcomplete": True, "query": {"categorymembers": []}})])
    with pytest.raises(CargoError, match="no members"):
        client.category_members(CATEGORY)


def test_a_subcategory_member_is_an_error() -> None:
    answer = {"query": {"categorymembers": [member(1), member(2, "subcat")]}}
    client, _ = make([ok(answer)])
    with pytest.raises(CargoError, match="not a page"):
        client.category_members(CATEGORY)


@pytest.mark.parametrize("answer", [{"error": {"code": "x"}}, {"query": {}}, []])
def test_a_category_answer_without_the_list_is_an_error(answer: object) -> None:
    client, _ = make([ok(answer)])
    with pytest.raises(CargoError, match="unexpected answer"):
        client.category_members(CATEGORY)


def test_pages_by_id_asks_for_the_ids_and_skips_a_missing_page() -> None:
    pages = [
        {"pageid": 30, "title": "ל", "revisions": [{"slots": {"main": {"content": "ג"}}}]},
        {"pageid": 99, "title": "אין", "missing": True},
        {"pageid": 10, "title": "ק", "revisions": [{"slots": {"main": {"content": "א"}}}]},
    ]
    client, opener = make([ok({"query": {"pages": pages}})])
    rows = client.pages_by_id([30, 99, 10])
    assert rows == [
        {"_pageID": 10, "_pageName": "ק", "wikitext": "א"},
        {"_pageID": 30, "_pageName": "ל", "wikitext": "ג"},
    ]
    asked = query(opener.calls[0][0])
    assert asked["pageids"] == ["30|99|10"] and "titles" not in asked


def test_pages_by_id_takes_at_most_one_request_of_ids() -> None:
    client, _ = make([])
    with pytest.raises(CargoError, match="at most"):
        client.pages_by_id(list(range(config.SEASON_PAGES_CHUNK + 1)))


def test_a_cut_off_answer_is_retried_then_succeeds() -> None:
    client, opener = make([http.client.IncompleteRead(b"ab", 5), ok([{"a": 1}])])
    assert client.export("T", ["a"]) == [{"a": 1}]
    assert len(opener.calls) == 2


def test_a_cut_off_answer_every_time_ends_as_a_cargo_error() -> None:
    client, opener = make([http.client.IncompleteRead(b"ab", 5)] * 4)
    with pytest.raises(CargoError, match="IncompleteRead"):
        client.export("T", ["a"])
    assert len(opener.calls) == 4


def waits(responses: list[Response | Exception]) -> list[float]:
    sleeps: list[float] = []
    client = CargoClient(FakeOpener(responses), sleep=sleeps.append)
    with pytest.raises(CargoError):
        client.export("T", ["a"])
    return sleeps


def test_the_wait_after_each_failure_grows_threefold() -> None:
    assert waits([OSError("x")] * 4) == [3.0, 9.0, 27.0]


def late(seconds: float | None) -> Response:
    return Response(429, JSON, b"{}", retry_after=seconds)


def test_retry_after_longer_than_ours_is_waited() -> None:
    assert waits([late(10), late(None), late(None), late(None)]) == [10.0, 9.0, 27.0]


def test_retry_after_shorter_than_ours_changes_nothing() -> None:
    assert waits([late(1), late(None), late(None), late(None)]) == [3.0, 9.0, 27.0]


def test_retry_after_over_two_minutes_is_cut_to_two_minutes() -> None:
    assert waits([late(9999), late(None), late(None), late(None)]) == [120.0, 9.0, 27.0]


@pytest.mark.parametrize(
    ("header", "seconds"),
    [
        ("30", 30.0),
        (" 7 ", 7.0),
        ("Wed, 21 Oct 2026 07:28:00 GMT", None),
        ("-5", None),
        ("²", None),
    ],
)
def test_retry_after_is_read_only_in_its_seconds_form(header: str, seconds: float | None) -> None:
    assert _seconds(header) == seconds
    assert _seconds(None) is None


def template_page(page_id: int, title: str | None = None) -> dict[str, object]:
    return {"pageid": page_id, "ns": 10, "title": title or f"תבנית:טבלת ליגה {page_id}"}


def test_template_ids_ask_for_the_prefix_in_the_template_namespace_and_follow_continue() -> None:
    first = {
        "continue": {"apcontinue": "טבלת_ב", "continue": "-||"},
        "query": {"allpages": [template_page(30), template_page(10)]},
    }
    second = {"batchcomplete": True, "query": {"allpages": [template_page(20)]}}
    client, opener = make([ok(first), ok(second)])
    assert client.template_ids(config.SEASON_TABLES_PREFIX) == [10, 20, 30]
    one, two = (query(call[0]) for call in opener.calls)
    assert one["list"] == ["allpages"] and one["apnamespace"] == ["10"]
    assert one["apprefix"] == [config.SEASON_TABLES_PREFIX]
    assert one["apfilterredir"] == ["nonredirects"] and one["aplimit"] == ["500"]
    assert "apcontinue" not in one and two["apcontinue"] == ["טבלת_ב"]


def test_template_ids_refuse_an_empty_list_a_strange_answer_and_a_title_off_the_prefix() -> None:
    answers: list[object] = [
        {"query": {"allpages": []}},
        {"error": {"code": "x"}},
        {"query": {"allpages": [template_page(1, "תבנית:אחר")]}},
    ]
    for answer in answers:
        client, _ = make([ok(answer)])
        with pytest.raises(CargoError, match="templates"):
            client.template_ids(config.SEASON_TABLES_PREFIX)


def file_page(
    page_id: int,
    title: str = "",
    *,
    text: str | None = "tag",
    sha1: str | None = "abc",
) -> dict[str, object]:
    page: dict[str, object] = {
        "pageid": page_id,
        "ns": 6,
        "title": title or f"קובץ:כרזת משחק {page_id}.jpg",
    }
    if text is not None:
        page["revisions"] = [{"slots": {"main": {"content": text}}}]
    if sha1 is not None:
        page["imageinfo"] = [{"sha1": sha1}]
    return page


def test_file_pages_ask_for_the_prefix_text_and_sha1_and_follow_continue() -> None:
    first = {
        "continue": {"gapcontinue": "כרזת_משחק_3", "continue": "gapcontinue||"},
        "query": {"pages": [file_page(30, text="c"), file_page(10, text="a", sha1="s10")]},
    }
    second = {"batchcomplete": True, "query": {"pages": [file_page(20, text="b", sha1=None)]}}
    client, opener = make([ok(first), ok(second)])
    rows = client.file_pages("כרזת משחק")
    assert [(r["_pageID"], r["wikitext"], r["sha1"]) for r in rows] == [
        (10, "a", "s10"),
        (20, "b", None),  # a page with no file has no sha1
        (30, "c", "abc"),
    ]
    assert rows[0]["_pageName"] == "קובץ:כרזת משחק 10.jpg"
    one, two = (query(call[0]) for call in opener.calls)
    assert (one["generator"], one["gapnamespace"], one["gapprefix"]) == (
        ["allpages"],
        ["6"],
        ["כרזת משחק"],
    )
    assert one["gapfilterredir"] == ["nonredirects"] and one["gaplimit"] == ["50"]
    assert one["rvprop"] == ["content"] and one["iiprop"] == ["sha1"]
    assert "gapcontinue" not in one and two["gapcontinue"] == ["כרזת_משחק_3"]
    assert two["continue"] == ["gapcontinue||"]  # every key of `continue` is sent back


def test_a_file_page_that_comes_in_two_answers_is_merged() -> None:
    first = {
        "continue": {"iicontinue": "x", "gapcontinue": "כרזת_משחק_5", "continue": "||"},
        "query": {"pages": [file_page(5, text="text", sha1=None)]},
    }
    second = {"query": {"pages": [file_page(5, text=None, sha1="late")]}}
    client, _ = make([ok(first), ok(second)])
    assert [(r["wikitext"], r["sha1"]) for r in client.file_pages("כרזת משחק")] == [
        ("text", "late")
    ]


def test_file_pages_refuse_a_strange_answer() -> None:
    answers: list[object] = [
        {"batchcomplete": True},  # nothing starts with the prefix
        {"query": {"pages": []}},
        {"error": {"code": "x"}},
        {"query": {"pages": [file_page(1, "קובץ:אחר 1.jpg")]}},
        {"query": {"pages": [file_page(1, text=None)]}},
        {"query": {"pages": [{"ns": 6, "title": "קובץ:כרזת משחק 1.jpg"}]}},
    ]
    for answer in answers:
        client, _ = make([ok(answer)])
        with pytest.raises(CargoError, match="files"):
            client.file_pages("כרזת משחק")


def category(name: str, files: int = 1) -> dict[str, object]:
    return {"category": name, "size": files, "pages": 0, "files": files, "subcats": 0}


def test_categories_keep_the_two_kinds_follow_continue_and_name_them_with_their_namespace() -> None:
    first = {
        "continue": {"accontinue": "ב", "continue": "-||"},
        "query": {
            "allcategories": [
                category("תמונות"),
                category("ערן זהבי/תמונות", 54),
                category("מדבקות וקלפים של ערן זהבי (כדורגל)", 32),
            ]
        },
    }
    second = {
        "batchcomplete": True,
        "query": {"allcategories": [category("אחר"), category("א/תמונות", 0)]},
    }
    client, opener = make([ok(first), ok(second)])
    assert client.categories() == [
        {"_pageName": "קטגוריה:א/תמונות", "files": 0},  # a category with no files is kept
        {"_pageName": "קטגוריה:מדבקות וקלפים של ערן זהבי (כדורגל)", "files": 32},
        {"_pageName": "קטגוריה:ערן זהבי/תמונות", "files": 54},
    ]
    one, two = (query(call[0]) for call in opener.calls)
    assert (one["list"], one["acprop"], one["aclimit"]) == (["allcategories"], ["size"], ["500"])
    assert "accontinue" not in one and two["accontinue"] == ["ב"]
    assert two["continue"] == ["-||"]


def test_categories_refuse_an_empty_list_and_a_strange_answer() -> None:
    answers: list[object] = [
        {"query": {"allcategories": []}},
        {"error": {"code": "x"}},
        {"query": {"allcategories": [{"category": "x"}]}},  # no count
        {"query": {"allcategories": [{"size": 1, "files": 1}]}},  # no name
        {"query": {"allcategories": [category("א/תמונות")]}, "continue": "later"},
    ]
    for answer in answers:
        client, _ = make([ok(answer)])
        with pytest.raises(CargoError, match="categories"):
            client.categories()
