# Home page: the progress board (T158)

On `/` until the real home page (T33), for the owner to go over every kind of page built so far and see what each lacks. Design (owner, 2026-12-30): one list of kinds, chips on a phone, columns where the card has 60rem.

- **A branch's ball opens a random page** of the kind (`/random/<kind>/<branch>`), picked at the press; a cabinet's opens that branch's cabinet. Portals have a plain link.
  - **Trap:** it is a plain `<a>`, and the answer a 307 with `no-store`: Next's router could keep the page one press gave.
- **The marks** say what a kind's pages have. The contents list's comes from `page-features.json` (`shell.md`); the others are written by hand in `lib/home/board.ts`, and `e2e/home.spec.ts` holds each against a page.
- **A new kind of page** joins with its line in `BOARD` (`lib/home/board.ts`) and an example in `e2e/home.spec.ts`; the type check and `board.test.ts` fail without the line.
- **With no API** the board stands without its counts, and a ball leads back to it.
