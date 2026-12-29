---
paths:
  - "backend/src/maccabipedia/cargo/**"
  - "backend/src/maccabipedia/dataset/**"
  - "backend/src/maccabipedia/text/**"
  - "backend/tests/cargo/**"
  - "scripts/sync/**"
---

# Reading the live wiki and its data

- **Read, never written:** only Cargo, `api.php` and, for the picture sync (`scripts/sync/`), the files themselves; only `GET`.
- Endpoint: `https://www.maccabipedia.co.il/index.php?title=Special:CargoExport&format=json` (flat JSON, allows `_pageName`, `_pageID`). Field lists: `api.php?action=cargofields&table=<table>&format=json`.
- **Check every response**: status 200 and `application/json`; Cargo returns an HTML error page on failure. Log the raw body when it fails.
- **Values come back HTML-escaped** (`בית&quot;ר`): decode them once, in one place.
- `Opponent` and `Stadium` in the games tables are **normalised** (quotes and gershayim stripped), so they are often redirects, not page titles (structure knowledge §15).
- `Technical`, `ResultOpt` and similar integers have their own encodings: measure the values before trusting them.
- Send a generic User-Agent (`maccabipedia-new-site-exporter/<version>`), keep requests sequential and paged, and cache raw responses on disk.
- The traps measured so far: `docs/games.md`; a new source: `docs/data-sources.md`.

## Where the wiki knowledge lives

In the wiki bot repository, `C:\dev\maccabipedia github\maccabipedia\.claude\` (read it before touching that area; never edit that repository from here):

| File | About |
|---|---|
| `maccabipedia_structure_knowledge.md` | Namespaces, page titles, Cargo tables and how to query them (§5, §15) |
| `maccabipedia_data_edge_cases.md` | Data traps: quotes, `לא ידוע`, number 0, penalties, duplicates |
| `maccabistats_knowledge.md` | The `maccabistats` package (football stats) |
| `season_pages.md`, `season_page_tables.md` | How season pages are built today |
