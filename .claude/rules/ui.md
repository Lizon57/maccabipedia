---
paths:
  - "frontend/src/components/**"
  - "frontend/src/app/**"
---

# UI rules

- **No red anywhere**, results too are neutral words (D77). Exceptions: the red card icon (D98), the season tables' relegation line (D194).
- **Text and space by role** (D170): a text takes its job's role, no pixel: small (labels, notes, chips), body (tables, lists, names), control (fields and menu rows: iPhones zoom under 16px), title (inside a section), section (`<h2>`), page (`<h1>`), and the number scale for scores. One size at every width, but `<h1>` and numbers. Weights 400, 600, 800; three line heights. Between sections `--section-gap` by `PageSections`, in a card `--card-padding`. Text that is drawn says `type-ok: reason`.
- **A tap target is 44px** (`--touch-target`), also when drawn thinner; not a small icon on the football timeline or lineup tables, or a footnote's number.
- What must not stop the reader is a toast (`ui/toast`), never a popup; what needs an answer is not (D190).
- **No opponent symbols:** team names only (D78). Maccabi's: only the headers, icons and shared-link picture (a new one: `docs/pictures.md`).
- **One block for one thing:** shared blocks in `components/ui/`, page-only ones in `components/<page>/`, never a per-page copy (D75). A section bar is `SectionCard` (`level`, `note`, `card="flush"`), its sign `ui/fold-sign`.
- Pages are full-bleed, content in `PageColumn` (D75).
- **A name that links is blue, underlined on hover only** (`ui/links/name-link`); a name with no page is dark. On a dark ground it keeps the colour round it (`--name-link-color`). Names in a line of words go through `ui/links/names-line`: colour alone marks no link (WCAG 1.4.1). Counts: `count-link` (D219).
- Pages take URLs from `routes.ts` (`paths`, `links`); an unbuilt page is muted "(בקרוב)" text, never `href="#"` (D71, D74).
- **A section alone in its row folds** (`SectionCard` itself): blue bars start open, a cabinet's white lines on a phone closed. Beside another from 48rem: `fold="phone"`; a page's one main list: `fold={false}`. Link into a section with `goInto` or `jumpTo` (`ui/links/jump`), which open it.
- **A contents list goes by the kind of page**: `lib/page-features.json` (`docs/pages/shell.md`).
- **A list that scrolls in its section** uses `ui/lists` (`ListBox`, `useDrawnRows`, `useShowAll`): drawn in pieces, "הצג הכל" one way (D207, D208). A table that grows keeps "הצג פחות".
- **Chosen** is light blue in a list, blue on a button; new filters: `docs/pages/opponents.md`.
- Signs or colours that need explaining go in `SectionCard`'s `legend`, not a row (D131; the players squad: D186).
- Unknown values show a muted "לא ידוע" (`ValueOrUnknown`); a list of facts (`FactsList`) leaves it out.
- **A changed picture gets a new file name** (D158; synced: D199). Pictures: outside storage, not `public/` (`docs/pictures.md`); cost measured (`frontend-checks.md`).
