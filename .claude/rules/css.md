---
paths:
  - "frontend/src/**/*.css"
---

# CSS rules

Most are held by `styles/tokens.test.ts`, `class-names.test.ts`, `no-red.test.ts` and `pnpm lint`.

- Logical properties only (`margin-inline-start`, never `margin-left`); `rtl-ok` marks an exception (D4).
- Colours by role tokens only (`--color-bg/fg/border-*`); never a hex, a colour word or a palette name in a component (D87).
- `gap`, `padding`, `margin` and `border-radius` take a token, text takes its role (`ui.md`); an optical value says `/* px-ok: reason */`. Borders, outlines, offsets and drawn sizes stay px (D75, D133).
- `z-index` is `auto` or one `--z-*` from `tokens/layers.css` (D133).
- A page sizes a shared block only through its custom properties, never by a property in `className`: the order of CSS modules is not fixed (D133).
- `--text-*` tokens stay in rem: a reader's larger font must enlarge text.
- One global `box-sizing: border-box`. `content-box` only on a drawn element of an exact size, with a comment.
- A pill button takes `pill(tone)` (`ui/pill`), never a copy; a page's class sets only its `--pill-*` properties and its margin (D177).
- **Keyboard focus:** `globals.css` draws it: write none. In a box that clips: `outline-offset: -3px` with `box-shadow: var(--focus-ring-inset)`, seen on any ground (T142); children with a ground of their own cover it: give the ring to the frame (`data-table`). `--focus-outline-dark` only on a ground that is always light. `e2e/focus.spec.ts` measures it.
- A pressed part takes `composes: card | row | small` from `ui/press.module.css`, on the box the reader sees, never in `@media` (breaks every page). Its hover is that file's `frame` (card), `strip` (row) or `shade` (button) (D215); another `:hover` only in `@media (hover: hover)`.
- A block that changes its ground also checks its focus, hover and `--name-link-color`.
- Content layout switches at 48rem; 75rem is only the shell's disc clearance, so tablets get desktop content with the phone header (D80). An `@media` length is a `--viewport-*` value. Only a block in the page's free margin may use 80, 96 and 100rem (D107).
- Paper is under 48rem, so it takes the phone's rules: what is hidden, folded or scrolled by width gets a print rule (`@media screen and (width < 48rem)`, or `@media print`) (T151). What a sheet cuts shows only in a PDF (`page.pdf()`), upright and sideways. A cut grid or flex box neither grows nor passes a break on: make it a block, or let the head take the first row's room (`shelf-case`). A gap drawn by a ground behind rows fills a sheet's empty rest (T161).
- A block whose layout depends on its own box uses a container query on its card, at the width its content needs (D80, D99).
- A block's style stays in its own file: in one all pages load it made every page heavier (T71). Only a tiny file two kinds of page share goes there (T170). Then `weight` before the gate.
- **Class names are kebab-case.** Unused ones have no test: names are built from variables (D179).
