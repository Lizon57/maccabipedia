# Conventions

How we write code, UI, docs and commits. Each rule lives here once; other docs and the
agent files point to it. A bullet gives the rule and its reason in a clause; detail stays in
the doc it names. `(D<n>)` is the row in `decisions.md` the rule came from. Rules that are
real choices (with rejected alternatives) stay decisions there and are only listed here.
A convention that changes the plan gets both a bullet and a decision row (D89).

## General

- **Text:** the site's UI text is Hebrew; code, comments, commits and docs are English.
- **Encoding:** files with Hebrew are UTF-8, no BOM in the repo (`utf-8-sig` only for files
  meant for Excel).
- **Scripts:** never inline Python (`python -c`) or heredocs; write the script to a file
  (temporary ones in the session scratchpad), then run it.
- **Tools:** Python always through `uv run ...`, Node through `pnpm`.
- **Lint:** Biome fails on warnings too (`pnpm lint` uses `--error-on-warnings`, CI runs it), so a warning is fixed, never left.

## Dependencies

- Add a library only when building it ourselves would be large and risky; record each new
  one in `decisions.md` (D14, `stack.md` Dependency policy).
- Versions pinned exactly; a release is used only once 3 days old (D31, D64, `stack.md`), enforced by pnpm `minimumReleaseAge` and uv `exclude-newer` (D93); a security exception is a per-package entry, removed at the next upgrade.

## Data and names

- Never compare raw names; normalise in one place (`canonical_text` / `match_key`): quotes
  `׳ ״ ’ ”` and `''`, HTML entities, `_` as space, NFC (D45).
- Cargo sends digits-only text as a number (`1937`, `2000`): read text columns through
  `numeric_text` (`tables/common.py`), never `str(...)` or an `isinstance(str)` check (D100).
- Row models have no defaults, so an older file cannot parse; raise `FORMAT_VERSION` (`static_files.py`) when a field changes meaning and when a table (file or folder) is added, because the API start checks only hashes and shape (D112).
- Derived facts (result, weekday) are never stored (D58).
- Wiki keys (`_pageName`, `_pageID`) and the read-only rule: `CLAUDE.md`, Ground rules (D51).

## Python

- ruff rules RUF001-003 are off, because they flag Hebrew letters as look-alikes (D47).

## API

- No version in the path until O3; English sport paths (never IDs or Hebrew); lowercase enum
  strings; derived facts come from `domain/rules.py`; an unknown value is a 404; the season slug is
  `1976-77`. Why: clean TS types and one source of rules (D66; detail in `api.md`).

## UI

- **No red anywhere**, results included: a result is told in words, with neutral styling
  (game hero: the winner's score box yellow, the other outlined; season game cards: the winner bold,
  the words for screen readers); the owner's rule, so it holds for
  every later task, and `styles/no-red.test.ts` fails on any red (D77). The two exceptions are
  the owner's: the red card icon (D98) and the relegation line of the season tables (D194).
  The test allows the one literal `--card-red`, in two roles, each read by one rule.
- **Text and space by role (T90, D170):** a text picks the role of its job, never a pixel: small (labels, notes, chips), body (tables, lists, names), control (fields a reader types in, menu rows: an iPhone zooms in under 16px), title (a title inside a section), section (`<h2>`), page (`<h1>`) and the number scale for scores and figures. One size at every width, except the page title and the numbers. Weights 400 / 600 / 800 and three line heights (tight, normal, reading) only; the page default is the body role. Between sections `--section-gap` through `PageSections`, in a card `--card-padding`, never a gap of the page's own. Text drawn rather than set (tile numbers, the armband letter, ticks) says `type-ok: reason`; `tokens.test.ts` guards it. A tap target is 44px (`--touch-target`) even when the drawn bar is thinner; the exceptions for touch are a small icon on the football timeline, where crowded minutes leave no room (the lineup tables say the same), and a footnote's number (44px high, about 25 wide: the toast tells its note without a press; in the list at the page's end 44 wide, about 27 high, so the notes stand close: owner).
- Something worth seeing that must not stop the reader is a toast (`ui/toast`), never a popup; what must be answered is not a toast (D190).
- **No opponent symbols:** team names only; the Maccabi symbol appears only in the header
  disc, in the slim phone header's logo and in the tab icon (owner, 2026-12-28; `app/icon.svg` and
  `favicon.ico` are drawn from `public/maccabi-symbol.svg`, so a new symbol remakes both), because
  opponent logos will never be uploaded (D78).
- **A changed picture gets a new file name**: browsers keep pictures 30 days (D158). Pictures go in a subfolder of `public/songs/`, `players/` or `titles/`, never directly in it: a rule by folder would reach page routes.
- Pages take every URL from `routes.ts` (`paths`, `links`); an unbuilt page is muted
  "(בקרוב)" text, never `href="#"` (D71, D74).
- A section whose signs or colours need explaining passes `legend` to `SectionCard`; never a legend row in the page (D131; the one exception is the players squad's visible row, D186).
- Unknown values show "לא ידוע" in the muted role colour, via `ValueOrUnknown`; in a list of facts
  (`FactsList`: the hero's info bar) an unknown one is left out and the others share its room
  (owner, 2026-12-24).

## CSS

- Logical properties only (`margin-inline-start`, never `margin-left`); `pnpm lint` enforces
  it, `rtl-ok` marks an exception (D4).
- Colours by role tokens only (`--color-bg/fg/border-*`); never a hex, a colour word or a
  palette name in a component (D87; `tokens.test.ts`).
- Spacing, type and radius by tokens, not literals, so later pages build on the same pieces (D75). In component CSS `gap`, `padding`, `margin` and `border-radius` take a token (text: the roles above); an optical value used once says `/* px-ok: reason */` on its line. Borders, outlines, offsets and drawn sizes stay px; `tokens.test.ts` guards the rule (D133).
- `z-index` is `auto` or one `--z-*` from `tokens/layers.css`, which tells the order; never a bare number (D133).
- A page sizes a shared block only through the block's custom properties, never by overriding its property with `className`: the order of CSS modules is not fixed (D133).
- `--text-*` tokens are in rem (13px = `0.8125rem`), so a reader's larger browser font enlarges the text; `tokens.test.ts` checks it.
- One global `box-sizing: border-box` (`globals.css`), so a width means the box. `content-box` only on a drawn element whose exact size matters (swatches, the volleyball set card, the chip's check box: three today), each with a comment saying what it draws.
- A pill button takes its class from `pill(tone)` (`ui/pill`), never a copy; a page's class changes the pill only through its `--pill-*` properties (placing it, such as a margin, stays the page's) (D177).
- A focus outline written in CSS is `--focus-outline` (yellow) or `--focus-outline-dark` (blue, on a light ground); where `globals.css` already draws it, none is written.
- Shared blocks live in `components/ui/`, page-only ones in `components/<page>/`: no per-page
  copies of a shared block (D75).
- Pages are full-bleed and put content in `PageColumn` (1200px column), not a column in
  `<main>` (D75).
- Content layout switches at 48rem; 75rem is only the shell's disc clearance, so tablets get
  desktop content with the phone header (D80). An `@media` length is a `--viewport-*` value
  (`tokens.test.ts`). Only a block in the page's free margin may use the two margin widths,
  80rem and 96rem (D107).
- A block whose layout depends on its own box (the timeline, the period strip, a table's hint)
  uses a container query on its card, at the width its content needs, not a viewport media
  query: 75rem stays the shell's only (D80, D99).
- **Class names are kebab-case**: `^[a-z][a-z0-9]*(-[a-z0-9]+)*$` (`line1` passes). One-word
  names are read as `styles.card`, hyphenated ones as `styles["crumb-link"]` (what Biome's
  `useLiteralKeys` enforces). TS props stay camelCase. `styles/class-names.test.ts` enforces it.

## TypeScript and React

- Class names are joined with `cx()` (`lib/cx.ts`), not `[...].filter(Boolean).join(" ")` (D133).
- `lib/api/client.ts` starts with `import "server-only"`: `next build` and `next dev` then fail on any `"use client"` file that reaches it, even indirectly (D108).
- Validate path params (`parseSport`, `parseGameId`, `parseSeasonSlug`) before building a
  URL, then `encodeURIComponent`; no hand-written response shapes (types come from
  `openapi.json`, D69).
- A page's view-models live in `lib/<page>/` (mirroring `components/<page>/`), shared helpers
  flat in `lib/`; `lib/` never imports from `components/` (shared prop types live in `lib/`),
  so the folders stay navigable as pages grow (D91).
- Dates are plain `YYYY-MM-DD` strings: never `new Date(...)`. "Today" is `israelToday()` (`lib/today.ts`), asked once per page and passed down, never read from a clock in a component (D116).
- A count that can reach 4 digits goes through `formatNumber` (`lib/format.ts`, one `Intl.NumberFormat`), so 4 digits and up read `1,000`; never `String(n)`, a bare `{count}` or a hand-made comma. Years, seasons, IDs and shirt numbers are not counts (owner, 2026-12-26).
- **Logs (D148):** no `console.*` in `frontend/src` outside `lib/log.ts`: use `log()`. A logged path goes through `cleanPath` (no query). The first API path with a query that the server's `lib/api/client.ts` calls adds a real case to `client-kept.test.ts` (`browser.ts` calls log nothing).
- Scores render in `dir="ltr"`; Maccabi's score first everywhere, except where the layout follows
  the team sides: the game hero's boxes (D79) and the season game cards, home team on top with
  each score beside its team, no colon (their spoken result stays Maccabi first; D105).
- A game result is written with a colon, `3:2` (no spaces, never `3–2` or `3-2`), in every
  sport, running scores in a boxscore included: one form the reader learns once, and the
  one `scoreText` already gives, so always use it.

## Tests

- A test never pins a fact of a committed game, because every export changes `data/`: facts go in the sample (`backend/tests/sample.py`), the expected number worked out by hand in a comment; rules that hold for any data go in `tests/test_real_data.py` (D111).
- Shared data (`built`, `sample`, `sample_store`) is read only and checked at teardown; a test that writes uses `built_copy` or `data_dir`.
- Find a game by `wiki_page_id`, never by ID: adding a row to the sample moves IDs.
- Tests run in parallel (`-n 6 --dist loadgroup`), so a test never depends on another's order or on a fixed port or shared path (D118); a test file that builds the whole wiki once marks itself `xdist_group`, or every worker builds it again.
- Shared helpers live in `tests/dataset/helpers.py`; no test file imports from another.
- Front-end test files share their workers (`isolate: false`, less than half the time): globals, env and spies are put back by the Vitest config and `vitest.setup.ts`, and loaded modules are cleared before each file, so a test needs no `afterEach` for them. Still a test's own job: fake timers (the setup file ends them only between files), and anything else it changes (the DOM, `process`, the clock).
- **Browser tests** (`frontend/e2e/`, D125): each page task adds its own spec file, on the sample. Wait for `data-hydrated`, never a fixed sleep or `networkidle`; find a game by wiki page, never by ID; assert rules (boxes, scroll, visibility), never picture comparisons, because fonts differ per OS.
- A rule is tested once, where it lives; a higher layer (render, page, browser) tests only what it adds, so a change breaks one test, not five (D123).
- No test matches the text of a source file outside `styles/`, except a guard that keeps two files in agreement (the breakpoint in CSS and in `DESKTOP_QUERY`, the hero art's imports); what the reader sees is checked in a browser, because a text match passes when the page is broken and fails on a harmless rewrite (D123).

## Docs and tasks

- A choice that changes the plan gets a row in `docs/decisions.md`, and the docs it touches
  are updated in the same commit.
- Conventions live here, decisions in `decisions.md` (D89).
- A doc says what the code cannot say: why, the rule behind a choice, a measured fact, a trap, a limit, where to look. Never sizes, names or file lists the code holds (D123).
- Each doc has a size limit; `pnpm docs-size` holds them (D123).

## Git

- Conventional Commits with a scope: `type(scope): description`.
- Scopes: `data`, `api`, `web`, `docs`, `dev`, `ci`, `deps` (Dependabot: `chore(deps)`, `chore(deps-dev)`, `ci(deps)`) (add more here as parts appear).
- No pre-commit hook while the repo is shared: run `pnpm check` by hand; CI runs it too (D35).
