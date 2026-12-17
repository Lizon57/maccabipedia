# New MaccabiPedia — Claude Code guide

The from-scratch rebuild of www.maccabipedia.co.il (replacing MediaWiki), built in small
bricks. Read `docs/README.md` first, then `docs/bricks.md` (what we build now and next).
Every decision and its reason is in `docs/decisions.md`.

## How we work

- **One brick at a time** (`docs/bricks.md`, D49). Do only the current brick; propose the
  next one, don't start it. Each brick ends in a commit the owner has reviewed.
- **The wiki is read, never written.** Scripts here only read the live wiki (Cargo,
  `api.php`). Nothing in this repo edits www.maccabipedia.co.il.
- **No sync yet** (D51). Exports are re-runnable snapshots; every record keeps the wiki's
  `_pageName` and `_pageID` so a later sync can match it.
- **Grow the schema** (D52): `docs/schema/` is the target design; build only what the
  current brick needs, and record any change from the design in `decisions.md`.

## Where the wiki knowledge lives

The wiki bot repository is at `C:\dev\maccabipedia github\maccabipedia` (added as a
working directory). Its `.claude/` folder holds what is known about the live wiki; read
the relevant file before touching that area:

| File | About |
|---|---|
| `maccabipedia_structure_knowledge.md` | Namespaces, page titles, Cargo tables and how to query them (§5, §15) |
| `maccabipedia_data_edge_cases.md` | Data traps: quotes, `לא ידוע`, number 0, penalties, duplicates |
| `maccabistats_knowledge.md` | The `maccabistats` package (football stats) |
| `season_pages.md`, `season_page_tables.md` | How season pages are built today |

Never edit that repository from here.

## Cargo, the lessons that matter here

- Endpoint: `https://www.maccabipedia.co.il/index.php?title=Special:CargoExport&format=json`
  (flat JSON, allows `_pageName`, `_pageID`). Field lists:
  `api.php?action=cargofields&table=<table>&format=json`.
- **Check every response**: status 200 and `application/json`; Cargo returns an HTML error
  page on failure. Log the raw body when it fails.
- **Values come back HTML-escaped** (`בית&quot;ר`): decode them once, in one place.
- `Opponent` and `Stadium` in the games tables are **normalised** (quotes and gershayim
  stripped), so they are often redirects, not page titles (structure knowledge §15).
- `Technical`, `ResultOpt` and similar integers have their own encodings: measure the
  values before trusting them.
- Send a generic User-Agent (`maccabipedia-new-site-exporter/<version>`), keep requests
  sequential and paged, and cache raw responses on disk.

## Layout

| Path | What |
|---|---|
| `docs/` | The plan: bricks, decisions, stack, roadmap, features, target schema |

Grows with each brick; keep this table current.

## Rules carried from the plan

- **Stack** (`docs/stack.md`): Python + FastAPI back end, Next.js + TypeScript front end,
  PostgreSQL later. Python always through `uv run …`; Node through `pnpm`.
- **Dependencies:** add a library only when building it ourselves would be large and
  risky; record each new one in `docs/decisions.md`. Versions pinned exactly.
- **Text:** the site's UI text is Hebrew; code, comments, commits and docs are English.
  Files with Hebrew are UTF-8 (no BOM in the repo; `utf-8-sig` only for files meant for Excel).
- **RTL:** CSS uses logical properties only (`margin-inline-start`, never `margin-left`).
- **Names:** never compare raw names; normalise them in one place (quotes ׳ ״ ’ ” `''`,
  HTML entities, `_` as space, NFC — D45).
- **Scripts:** never inline Python (`python -c`) or heredocs; write the script to a file
  (temporary ones in the session scratchpad), then run it.
- **Decisions:** a choice that changes the plan gets a row in `docs/decisions.md`, and the
  docs it touches are updated in the same commit.

## Commits

Conventional Commits with a scope: `type(scope): description`.
Scopes: `data`, `api`, `web`, `docs`, `dev`, `ci` (add more in this list as parts appear).
**Never commit or push: only the owner does.** Suggest a commit message when a brick is
ready. `docs/` is git-ignored for now (the owner tracks it later).
