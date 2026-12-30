---
paths:
  - "frontend/src/**/*.css"
---

# CSS rules

Most are held by `styles/tokens.test.ts`, `class-names.test.ts`, `no-red.test.ts` and `pnpm lint`.

- Logical properties only (`margin-inline-start`, never `margin-left`); `rtl-ok` marks an exception (D4).
- Colours by role tokens only (`--color-bg/fg/border-*`); never a hex, a colour word or a palette name in a component (D87).
- `gap`, `padding`, `margin` and `border-radius` take a token, text takes its role (`ui.md`); an optical value used once says `/* px-ok: reason */` on its line. Borders, outlines, offsets and drawn sizes stay px (D75, D133).
- `z-index` is `auto` or one `--z-*` from `tokens/layers.css`, which tells the order (D133).
- A page sizes a shared block only through the block's custom properties, never by overriding its property with `className`: the order of CSS modules is not fixed (D133).
- `--text-*` tokens stay in rem: a reader's larger font must enlarge text.
- One global `box-sizing: border-box`, so a width means the box. `content-box` only on a drawn element whose exact size matters, with a comment saying what it draws.
- A pill button takes its class from `pill(tone)` (`ui/pill`), never a copy; a page's class changes it only through its `--pill-*` properties (placing it, such as a margin, stays the page's) (D177).
- **Keyboard focus:** `globals.css` draws it (yellow, blue round it): write none. In a box that clips: `outline-offset: -3px` with `box-shadow: var(--focus-ring-inset)`, seen on any ground (T142); children with a ground of their own cover it: give the ring to the frame (`data-table`). `--focus-outline-dark` only on a ground that is always light. `e2e/focus.spec.ts` measures it.
- A pressed part takes `composes: card | row | small` from `ui/press.module.css`, on the box the reader sees, never in `@media` (breaks every page). `:hover` only in `@media (hover: hover)`; times are `tokens/motion.css`.
- A block that changes its ground also checks its focus, hover and `--name-link-color`.
- Content layout switches at 48rem; 75rem is only the shell's disc clearance, so tablets get desktop content with the phone header (D80). An `@media` length is a `--viewport-*` value. Only a block in the page's free margin may use 80rem and 96rem (D107).
- Paper is narrower than 48rem, so it takes the phone's rules: what is hidden, folded or scrolled by width gets a print rule (`@media screen and (width < 48rem)`, or `@media print`) and a test in `e2e/print.spec.ts` (T151). What a sheet cuts shows only in a printed PDF (`page.pdf()`): look at one, upright and on the side.
- A block whose layout depends on its own box (the timeline, a table's hint) uses a container query on its card, at the width its content needs (D80, D99).
- **Class names are kebab-case**: `^[a-z][a-z0-9]*(-[a-z0-9]+)*$`. TS props stay camelCase.
- No test for unused classes: many names are built from a variable (D179).
