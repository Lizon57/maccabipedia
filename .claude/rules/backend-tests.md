---
paths:
  - "backend/tests/**"
---

# Back-end test rules

- A test never pins a fact of a committed game, because every export changes `data/`: facts go in the sample (`backend/tests/sample.py`), the expected number worked out by hand in a comment; rules that hold for any data go in `tests/test_real_data.py` (D111).
- Shared data (`built`, `sample`, `sample_store`) is read only and checked at teardown; a test that writes uses `built_copy` or `data_dir`.
- Find a game by `wiki_page_id`, never by ID: adding a row to the sample moves IDs.
- Tests run in parallel (`-n 6 --dist loadgroup`), so a test never depends on another's order or on a fixed port or shared path (D118); a file that builds the whole wiki once marks itself `xdist_group`, or every worker builds it again.
- Shared helpers live in `tests/dataset/helpers.py`; no test file imports from another.
- A rule is tested once, where it lives; a higher layer tests only what it adds (D123). No test matches the text of a source file.
