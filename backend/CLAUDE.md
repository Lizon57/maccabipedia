# Back end

The Python project (uv): the `mp-data` pipeline (`docs/data-pipeline.md`, `docs/data-sources.md`) and the read API `mp-api` (`docs/api.md`). The game record and the data traps: `docs/games.md`.

From `backend/`. The data folder of every command is `--data-dir`, else `$MP_DATA_DIR`, else the checkout's `data/`.

| Command | Does |
|---|---|
| `uv run ruff check . && uv run ruff format --check . && uv run mypy && uv run pytest -n 6 --dist loadgroup` | Quality gate (about 45 s; a single test file is faster without `-n`) |
| `uv run mp-data build [--accept-fall]` | Raw snapshot to `data/static/` and `data/ids.json`, checked before it replaces the old data. After a change in `dataset/`: run it, then `tests/test_real_data.py`, and commit the result |
| `uv run mp-data --data-dir <dir> build --dry-run` | Lists every refusal in `<dir>/refusals.txt`; only outside the repo |
| `uv run mp-data check` | Validates `data/static/` |
| `uv run mp-data export [--refresh \| --only season-tables \| items \| albums \| squads \| venues \| library] [--accept-fall]` | Fetches the raw Cargo snapshot, the whole wiki (a rerun fetches what is new or edited since: 4 minutes or more; `--refresh` everything, about 30). `--only` fetches one source, in up to a minute and a half. Stops on a short answer from the wiki unless `--accept-fall` lets a real fall through |
| `uv run mp-api serve [--host H] [--port N] [--docs]` | Serves the read API (`127.0.0.1:8000`; `--docs` adds `/docs`, `/redoc`, `/openapi.json`) |
| `uv run mp-api openapi [--check]` | Writes `backend/openapi.json`; with `--check`, fails if it is out of date |
