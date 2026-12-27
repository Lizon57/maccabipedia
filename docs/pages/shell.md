# Site shell and shared page parts

## Site shell

A header only; the footer returns in T16. Build details: `frontend.md`.

- **Sports chips** are a static placeholder, not focusable and hidden from screen readers; the sports filter task makes them work. **Search** is off, "החיפוש יהיה זמין בקרוב" (site search task).
- **Slim header (D120):** once scrolled, a phone keeps logo, search and menu; desktop keeps the menu row. A short scroll up brings the whole header back. An open desktop menu dims the page.

## Menu (T74, D157)

- **The live wiki's items**, its words and order: 5 headings, 18 items. A heading with a panel opens a small drop-down under it (accordion on a phone); מכבימדיה is a plain link.
- **Name = all branches, ball = one branch** (football, basketball, volleyball, handball), in fixed columns so a missing one leaves a gap. No branch titles above the columns (owner, 2026-12-26); each ball is named for screen readers and the mouse ("שירים, כדורסל"). An item the wiki does not split has no balls.
- **Built:** שירים (name: the portal; ball: filtered by branch), תארים (name: the portal; ball: that branch's cabinet; handball grey, no data), שחקנים (name: the portal; ball: its branch; handball grey) and עונות (name grey until T09; each ball opens that branch's newest season, as the older seasons are reached from it). Everything else is grey.
- A season page, the titles portal and a cabinet mark the "מכבי תל אביב" heading; the players portal and a player page mark "שחקנים וצוות".

## Table of contents (D107)

A shared block (`components/ui/page-toc/`) that knows nothing about seasons; the season page only for now (the game page: owner, 2026-12-23).

- **Two designs, one `<nav>` with both lists, CSS shows one** (owner chose C and D, 2026-12-23). Lines in the page's free margin from 80rem on a device with a mouse, names in a pill from 96rem; everywhere else a sticky bar under the header, whose progress is the header's yellow line (D120). The margin belongs to the window, not a box (no container query); only hover reads the lines' names, so touch gets the bar.
- **The list comes from the finished squad and games models** (`lib/season/toc.ts`), so names and counts cannot drift. It is `null` unless both parts exist and there are at least 3 places.
- **The marked entry** is the last heading above a mark line near the top of the window; at the top the first, at the end the last. The open games tab is read from its panel's `hidden`, a folded part from `data-closed`, never from scrolling. A closed part is one place. After a click the mark is held until the reader scrolls.
- **A click never writes the address**, so Back keeps the reader's place by itself. An entry of a closed section clicks that section's button first. A games entry clicks its tab, then scrolls to the games heading. A games link pasted into the already open page does nothing until a reload.
- **The last part is at least a screen tall**, so a jump to a short last part puts its heading at the top, at the cost of empty background under a short tab.
- **Known limits:** on a phone the bar is drawn only once stuck, so a page that cannot scroll (every long section closed) has none. Back to a season opened by a `#` link lands on that section, not on the card (the browser does it).

## Waiting and failing (T61)

- **Page loader:** after 250 ms of a click, grey shapes of a page, the logo filling right to left and "טוענים את העמוד…", under the header. No yellow line. Reduced motion: a still logo.
- **One failure card** for the 503, 404 and 500 pages and for a lost connection: pale logo, "העמוד לא נטען", "נסו שוב", "לעמוד הראשי".
