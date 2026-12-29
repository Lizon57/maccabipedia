"""The FastAPI app: wiring only (store loading, the watch for new data, kept answers, routes, the
404 for bad path values)."""

import hashlib
import json
import threading
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager
from importlib.metadata import version
from pathlib import Path
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, Response

from maccabipedia.api.answers import KeptAnswers, Loaded
from maccabipedia.api.logs import RequestLog
from maccabipedia.api.reload import DataWatch
from maccabipedia.api.routes import get_store, router
from maccabipedia.api.store.store import Store, load_store
from maccabipedia.paths import default_data_dir

__all__ = ["create_app", "default_app", "get_store"]


async def _path_errors_are_404(request: Request, exc: Exception) -> Response:
    """A bad path value (unknown sport, malformed season, non-integer ID) is a 404."""
    if not isinstance(exc, RequestValidationError):
        raise exc
    if all(error["loc"] and error["loc"][0] == "path" for error in exc.errors()):
        return JSONResponse(status_code=404, content={"detail": "Not Found"})
    return await request_validation_exception_handler(request, exc)


_HTTP_VALIDATION_ERROR = "HTTPValidationError"


def _is_path_only(operation: dict[str, Any]) -> bool:
    """Same rule as the 404 handler: no body, and every parameter is a path parameter."""
    return "requestBody" not in operation and all(
        parameter.get("in") == "path" for parameter in operation.get("parameters", [])
    )


def _drop_unreachable_422(spec: dict[str, Any]) -> None:
    """Path errors answer 404, so a path-only operation never returns the default 422.

    The 422 schemas go only when no operation refers to them any more.
    """
    for path_item in spec["paths"].values():
        for operation in path_item.values():
            if _is_path_only(operation):
                operation["responses"].pop("422", None)
    schemas = spec.get("components", {}).get("schemas", {})
    if f"#/components/schemas/{_HTTP_VALIDATION_ERROR}" not in json.dumps(spec["paths"]):
        schemas.pop(_HTTP_VALIDATION_ERROR, None)
        # ValidationError is only referenced from HTTPValidationError.
        schemas.pop("ValidationError", None)


def spec_text(app: FastAPI) -> str:
    """The spec as committed: UTF-8 text, indent 2, LF, newline at the end."""
    return json.dumps(app.openapi(), ensure_ascii=False, indent=2) + "\n"


def create_app(
    load: Callable[[], Store], *, docs: bool = False, watch: Path | None = None
) -> FastAPI:
    """``watch``: the data folder ``load`` reads. It is looked at while the app runs, and ``load``
    is called again for new data."""

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        app.state.loaded = Loaded(load())
        app.state.openapi_sha256 = hashlib.sha256(spec_text(app).encode("utf-8")).hexdigest()
        stop = threading.Event()
        app.state.watcher = None
        if watch is not None:

            def swap(store: Store) -> None:
                app.state.loaded = Loaded(store)

            app.state.watcher = DataWatch(
                watch, load, lambda: app.state.loaded.store.data_version(), swap
            )
            # A daemon, not joined: a load under way does not hold back the stop.
            threading.Thread(target=app.state.watcher.run, args=(stop,), daemon=True).start()
        yield
        stop.set()

    app = FastAPI(
        title="MaccabiPedia API",
        version=version("maccabipedia"),
        lifespan=lifespan,
        # /docs, /redoc and /openapi.json only on `mp-api serve --docs` (T52).
        openapi_url="/openapi.json" if docs else None,
        generate_unique_id_function=lambda route: route.name,
    )
    # The last added is the outermost: a kept answer still has its request ID and its log line.
    app.add_middleware(KeptAnswers)
    app.add_middleware(RequestLog)
    app.add_exception_handler(RequestValidationError, _path_errors_are_404)
    app.include_router(router)

    fastapi_openapi = app.openapi

    def openapi() -> dict[str, Any]:
        if app.openapi_schema is None:
            _drop_unreachable_422(fastapi_openapi())  # FastAPI caches this same dict
        return fastapi_openapi()

    app.openapi = openapi  # type: ignore[method-assign]
    return app


def default_app() -> FastAPI:
    """The real app on `data/static/`: `uvicorn maccabipedia.api.app:default_app --factory`."""
    return create_app(lambda: load_store(default_data_dir()))
