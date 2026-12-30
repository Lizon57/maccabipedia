# The new MaccabiPedia

The from-scratch rebuild of [www.maccabipedia.co.il](https://www.maccabipedia.co.il), the fans'
encyclopedia of Maccabi Tel Aviv, which runs on MediaWiki today. It covers football, basketball
and volleyball: games, seasons, players, opponents, titles and songs. The site's text is Hebrew
(right to left); code and docs are English.

It is not launched yet, and there is no home page yet. The live wiki is only read, never written.

## How it works

```
the live wiki  ->  mp-data  ->  data/  ->  mp-api  ->  the site
                   (export, build)         (read API)  (Next.js)
```

| Folder | What is in it |
|---|---|
| `backend/` | Python: `mp-data`, which copies the wiki's data and builds the site's files from it, and `mp-api`, the read API |
| `frontend/` | The site: Next.js, React and TypeScript, and the checks of its pages |
| `scripts/` | The tools that run and check the whole project |
| `data/` | The data itself, committed: the raw copy and the built files. No export is needed to start |
| `docs/` | Why things are as they are: decisions, architecture, what each page shows, the roadmap |
| `.claude/` | The AI team that builds the site, task by task |

More in [docs/architecture.md](docs/architecture.md).

## Run it

You need [Node 24](https://nodejs.org) (not a newer one), [pnpm](https://pnpm.io/installation) and
[uv](https://docs.astral.sh/uv/) (it brings its own Python). Once, after cloning:

```
cd backend
uv sync
cd ../frontend
pnpm install
cd ..
```

Then, always from the repository's root:

```
pnpm dev
```

Pictures come from outside storage: put its address as `PICTURES_URL` in `frontend/.env.local`, or the
site runs without them ([docs/pictures.md](docs/pictures.md)).

This starts the API and the site together; Ctrl+C stops both. When a line says `ready`, open for
example:

- <http://localhost:3000/players>: the players
- <http://localhost:3000/titles>: the titles
- <http://localhost:3000/songs>: the songs
- <http://localhost:3000/football/seasons/2024-25>: a season

The API is on port 8000, with its own docs at <http://localhost:8000/docs>. If a port is taken,
`pnpm dev` says so; choose others with `--web-port` and `--api-port`.

## Check it

| Command | Where | Does |
|---|---|---|
| `pnpm gate` | root | Both sides' checks, page weight, the browser tests you name. 3 to 5 minutes; needs Chrome. `--full`: every browser test and the speed check, 14 minutes |
| `pnpm check` | `frontend/` | Lint, types and unit tests of the site |
| `uv run pytest -n 6 --dist loadgroup` | `backend/` | The Python tests (the lint and type checks beside them: `backend/CLAUDE.md`) |

GitHub runs these on a push to `main` and on pull requests, each only when its files changed; the
speed check runs only in `pnpm gate --speed` or `--full`. Every other command is in
[frontend/CLAUDE.md](frontend/CLAUDE.md) and [backend/CLAUDE.md](backend/CLAUDE.md).

## Where to read on

| You want to | Read |
|---|---|
| Find any document | [docs/README.md](docs/README.md) |
| See what is being built next | [docs/roadmap.md](docs/roadmap.md) |
| Change code | [CLAUDE.md](CLAUDE.md) (how the work is done) and [docs/conventions.md](docs/conventions.md) (where the rules are) |
| Know why something is so | [docs/decisions.md](docs/decisions.md) |
| Know what a page shows | [docs/pages/](docs/pages/README.md) |
| Work on the site | [docs/frontend.md](docs/frontend.md) and [docs/frontend-checks.md](docs/frontend-checks.md) |
| Work on the API or the data | [docs/api.md](docs/api.md), [docs/data-pipeline.md](docs/data-pipeline.md) and [docs/games.md](docs/games.md) |
