"""The committed backend/openapi.json equals what the code generates (D12)."""

import json
from typing import Any

from maccabipedia.api.app import create_app
from maccabipedia.api.cli import default_openapi_path, openapi_text


def test_committed_openapi_matches_code() -> None:
    committed = default_openapi_path().read_bytes().decode("utf-8")
    assert committed == openapi_text(), "run `uv run mp-api openapi` and commit the result"


def test_openapi_is_lf_utf8_with_final_newline() -> None:
    raw = default_openapi_path().read_bytes()
    assert b"\r" not in raw
    assert raw.endswith(b"}\n")


def test_operation_ids_are_route_names() -> None:
    spec = json.loads(openapi_text())
    ids = {op["operationId"] for path in spec["paths"].values() for op in path.values()}
    assert ids == {
        "health",
        "list_sports",
        "get_menu",
        "get_titles",
        "list_pages",
        "list_seasons",
        "get_season_games",
        "get_game",
        "list_opponents",
        "get_opponent",
        "get_opponent_leaders",
        "list_venues",
        "get_player",
        "list_players",
        "get_current_squad",
        "get_player_leaders",
        "get_player_titles",
        "get_player_titles_all",
        "get_player_leaders_full",
        "get_song",
        "list_songs",
    }


def _operations(spec: dict[str, Any]) -> list[dict[str, Any]]:
    return [op for item in spec["paths"].values() for op in item.values()]


def _refs(node: Any) -> set[str]:
    if isinstance(node, dict):
        found = {node["$ref"]} if "$ref" in node else set()
        return found.union(*(_refs(value) for value in node.values()))
    if isinstance(node, list):
        return set().union(*(_refs(value) for value in node))
    return set()


def _assert_refs_resolve(spec: dict[str, Any]) -> None:
    schemas = spec["components"]["schemas"]
    for ref in _refs(spec):
        assert ref.removeprefix("#/components/schemas/") in schemas, ref


def test_path_only_operations_have_no_422() -> None:
    spec = json.loads(openapi_text())
    schemas = spec["components"]["schemas"]
    for operation in _operations(spec):
        if all(p["in"] == "path" for p in operation.get("parameters", [])):
            assert "422" not in operation["responses"]
    if not any("422" in op["responses"] for op in _operations(spec)):
        assert "HTTPValidationError" not in schemas
        assert "ValidationError" not in schemas
    _assert_refs_resolve(spec)


def test_operation_with_query_parameter_keeps_its_422() -> None:
    app = create_app(lambda: object())  # type: ignore[arg-type, return-value]

    def search(q: str) -> list[str]:
        return [q]

    app.add_api_route("/api/search", search, methods=["GET"], name="search")
    spec = app.openapi()
    assert "422" in spec["paths"]["/api/search"]["get"]["responses"]
    assert "422" not in spec["paths"]["/api/sports/{sport}/seasons"]["get"]["responses"]
    assert {"HTTPValidationError", "ValidationError"} <= set(spec["components"]["schemas"])
    _assert_refs_resolve(spec)
