---
paths:
  - "frontend/src/components/**"
  - "frontend/src/app/**"
---

# UI rules

- **No red anywhere**, results included: a result is told in words, with neutral styling (game hero: the winner's score box yellow, the other outlined; season cards: the winner bold, the words for screen readers) (D77). Two exceptions, the owner's: the red card icon (D98) and the relegation line of the season tables (D194).
- **Text and space by role** (D170): a text picks the role of its job, never a pixel: small (labels, notes, chips), body (tables, lists, names), control (fields and menu rows: an iPhone zooms in under 16px), title (inside a section), section (`<h2>`), page (`<h1>`), and the number scale for scores. One size at every width, except the page title and the numbers. Weights 400 / 600 / 800, three line heights. Between sections `--section-gap` through `PageSections`, in a card `--card-padding`. Text that is drawn says `type-ok: reason`.
- **A tap target is 44px** (`--touch-target`) even when the drawn bar is thinner. Exceptions: a small icon on the football timeline and in the lineup tables, and a footnote's number.
- Something worth seeing that must not stop the reader is a toast (`ui/toast`), never a popup; what must be answered is not a toast (D190).
- **No opponent symbols:** team names only (D78). The Maccabi symbol is only in the header disc, the slim phone header, the tab and home-screen icons and a shared link's picture; a new symbol remakes the last three (`docs/pictures.md`).
- **One block for one thing:** shared blocks live in `components/ui/`, page-only ones in `components/<page>/`; only the data differs, never a per-page copy (D75). So a section bar is `SectionCard` (`level`, `note`, `card="flush"`) and a fold's plus and minus `ui/fold-sign`.
- Pages are full-bleed and put content in `PageColumn` (1200px), not a column in `<main>` (D75).
- **A name that links is blue, underlined on hover only** (`ui/links/name-link`; owner, 2026-12-28); a name with no page is dark. On a dark ground it keeps the colour round it (`--name-link-color`). Names in a line of words go through `ui/links/names-line` (a list): in a sentence, colour alone does not mark a link (WCAG 1.4.1).
- Pages take every URL from `routes.ts` (`paths`, `links`); an unbuilt page is muted "(בקרוב)" text, never `href="#"` (D71, D74).
- A section whose signs or colours need explaining passes `legend` to `SectionCard`; never a legend row in the page (D131; one exception, the players squad: D186).
- Unknown values show "לא ידוע" in the muted role, via `ValueOrUnknown`; in a list of facts (`FactsList`) an unknown one is left out and the others share its room (owner, 2026-12-24).
- **A changed picture gets a new file name** (D158; synced photos: D199). Pictures go to outside storage, not `public/` (`docs/pictures.md`, with its exceptions). Their cost is measured (`frontend-checks.md`).
