# Left open and dropped

Read at a health review; nothing here is a task.

## Left from T56

- **The 503 under load, cause not proved:** on `next dev`, 1 of 10 requests to `/songs?kind=stands` failed. If it returns, read the gate's log line first; a task only if production shows it.

## Left from T102

- **The speed check failed once** on `/basketball/opponents/533` ("the network never got quiet"), then passed 8 reruns and 2 gates; cause not proved. If it returns, it is a real fault: make it a task.

## Left from T108

- **A 32px browser font at 320:** the players portal scrolls sideways (13 to 56px).

## Dropped by health reviews, to revisit

build problems as records (at sync); a season page by competition (T21, owner); `data/` growing with every re-export (8 MB packed, T12); search-engine basics (launch phase); one breadcrumb type, per-page labels and `nav.ts` using `params.ts` (when next touched); subfolders in `components/game/` at a second user; one shared state for the contents list, folds and tabs; the 503 page's words in `labels.ts`; splitting `labels.ts` (still readable); Back onto a `#` entry: one typed by hand shows the wrong page, and from another page it lands at the target, not at the reader's place (T59); a refresh while offline (needs a service worker, T61); one retry helper for `page-wait` and `list-wait` at a third user (T66); the scroll hint, twice in CSS, at a third user; the heroes' same rows, with the coach or competition page; `DataTable`'s ten options, at the next one; `value_of` (`domain/leaders.py`) gives goals for a football list it does not know: name `goals` and raise on the rest, when a football list is added (T99); `RowDraft.values` of the season tables read by text keys, `_check_boxscores`' length (when next touched).

## Declined by the owner from pictures (T127)

Scorers under a football score, live header chips, height under the name on phones, a lower players banner, a taller career table.
