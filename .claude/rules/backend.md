---
paths:
  - "backend/**/*.py"
---

# Back-end rules

- **One structure for every sport**: same columns, model and rules where the facts match; what a sport lacks is null, never a different column (D60).
- Never compare raw names; normalise in one place (`canonical_text` / `match_key`): quotes `׳ ״ ’ ”` and `''`, HTML entities, `_` as space, NFC (D45).
- Cargo sends digits-only text as a number (`1937`, `2000`): read text columns through `numeric_text` (`tables/common.py`), never `str(...)` or an `isinstance(str)` check (D100).
- Row models have no defaults, so an older file cannot parse; raise `FORMAT_VERSION` (`static_files.py`) when a field changes meaning and when a table is added (D112). A table is one entry in `tables.py`; build, check and API read and write through it.
- A hand-made list of corrections is a module of `corrections/`, with no logic.
- Derived facts (result, weekday) are never stored (D58); they come from `domain/`, the one place for rules, which imports nothing from `dataset/` or `api/`.
- Every record keeps the wiki's `_pageName` and `_pageID` (D51).
- **API:** no version in the path until O3; English sport paths, never IDs or Hebrew; lowercase enum strings; an unknown value is a 404; the season slug is `1976-77` (D66; `docs/api.md`).
- After a change in `dataset/` run `mp-data build` and commit the result; after a schema change, `mp-api openapi` and `pnpm api:types`.
- ruff rules RUF001-003 are off, because they flag Hebrew letters as look-alikes (D47).
