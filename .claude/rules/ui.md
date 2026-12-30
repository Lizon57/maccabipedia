---
paths:
  - "frontend/src/components/**"
  - "frontend/src/app/**"
---

# UI rules

- **No red anywhere**, in results too: a result is words, styled neutrally (D77). The owner's exceptions: the red card icon (D98), the season tables' relegation line (D194).
- **Text and space by role** (D170): a text takes the role of its job, no pixel: small (labels, notes, chips), body (tables, lists, names), control (fields and menu rows: an iPhone zooms in under 16px), title (inside a section), section (`<h2>`), page (`<h1>`), and the number scale for scores. One size at every width, except the page title and the numbers. Weights 400 / 600 / 800, three line heights. Between sections `--section-gap` by `PageSections`, in a card `--card-padding`. Text that is drawn says `type-ok: reason`.
- **A tap target is 44px** (`--touch-target`), also when drawn thinner; not a small icon on the football timeline or lineup tables, or a footnote's number.
- What must not stop the reader is a toast (`ui/toast`), never a popup; what must be answered is not a toast (D190).
- **No opponent symbols:** team names only (D78). Maccabi's is only in the two headers, the icons and a shared link's picture (a new symbol: `docs/pictures.md`).
- **One block for one thing:** shared blocks in `components/ui/`, page-only ones in `components/<page>/`, never a per-page copy (D75). A section bar is `SectionCard` (`level`, `note`, `card="flush"`), its sign `ui/fold-sign`.
- Pages are full-bleed, content in `PageColumn`, not a column in `<main>` (D75).
- **A name that links is blue, underlined on hover only** (`ui/links/name-link`; owner, 2026-12-28); a name with no page is dark. On a dark ground it keeps the colour round it (`--name-link-color`). Names in a line of words go through `ui/links/names-line` (a list): colour alone marks no link in a sentence (WCAG 1.4.1).
- Pages take URLs from `routes.ts` (`paths`, `links`); an unbuilt page is muted "(בקרוב)" text, never `href="#"` (D71, D74).
- **A section alone in its row folds** (owner, 2026-12-30; `SectionCard` by itself): blue bars start open, a cabinet's white lines on a phone closed. Beside another from 48rem: `fold="phone"`; a page's one main list (a portal's, the trophy cabinet): `fold={false}`. Link into a section with `goInto` or `jumpTo` (`ui/links/jump`), which open it.
- **A contents list goes by the kind of page** (owner, 2026-12-30), on all its pages, one title or more: seasons, opponents, trophy cabinets, the songs portal.
- Signs or colours that need explaining go in `SectionCard`'s `legend`, never a row in the page (D131; except the players squad, D186).
- Unknown values show a muted "לא ידוע" (`ValueOrUnknown`); a list of facts (`FactsList`) leaves it out (owner).
- **A changed picture gets a new file name** (D158; synced photos: D199). Pictures: outside storage, not `public/` (`docs/pictures.md`); cost measured (`frontend-checks.md`).
