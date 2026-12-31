# Site shell and shared page parts

## Site shell

A header only; the footer returns in T16. Build details: `frontend.md`.

- **Sports chips** are a static placeholder, not focusable and hidden from screen readers; T137 makes them work. **Search** is off, "החיפוש יהיה זמין בקרוב" (T138).
- **Slim header (D120):** once scrolled, a phone keeps logo, search and menu; desktop keeps the menu row. A short scroll up brings the whole header back. An open desktop menu dims the page.

- **Home screen and shared link (T110):** the icon is the symbol on yellow; a shared link shows the stands with the symbol and the name, over the page's title and line (`pictures.md`).

## Menu (T74, D157, T58)

- **The live wiki's items**, its words and order: 5 headings, 19 items. "יריבות" is the one addition (the owner, 2026-12-29; the wiki's menu has none). "מתקנים" has a basketball ball though the wiki has no such tab (the owner, T146). On a desktop a heading opens a small drop-down under it; מכבימדיה has no panel.
- **Name = all branches, ball = one branch** (football, basketball, volleyball, handball), in fixed columns so a missing one leaves a gap. No branch titles above the columns (owner, 2026-12-26); each ball is named for screen readers and the mouse ("שירים, כדורסל"). An item the wiki does not split has no balls.
- **Built:** שירים (name: the portal; ball: filtered by branch), תארים (name: the portal; ball: that branch's cabinet; handball grey, no data), שחקנים (name: the portal; ball: its branch; handball grey), יריבות (name: the portal, `opponents.md`; ball: its branch), חיפוש משחק (name: the search, `game-search.md`; ball: its branch; handball grey), מתקנים (the same, `venues.md`) and עונות (name: the seasons page, `seasons.md`; ball: its branch). Everything else is grey.
- **On a phone the menu opens whole** (T154, owner, 2026-12-30): every section at once, a line for each built page, and one small "בקרוב" line naming the others, with no balls. No mark on the page's section or branch until the branch filters are built (T137). With no scripts it stays a folding list.
  - **Trap:** the board is drawn at the first opening and then only hidden: a pressed link taken out of the page before its click ends loads the page anew.
- On a desktop the seasons page, a season page, the opponents and venues portals and their pages, the titles portal and a cabinet mark the "מכבי תל אביב" heading; the players portal, a player page and a coach page mark "שחקנים וצוות"; the game search and a game page mark "משחקים".

## Table of contents (D107)

A shared block (`components/ui/page-toc/`). The phone bar reads "תוכן עניינים: סגל · הגנה", the title semi-bold, the place (section and sub-section) yellow. Of two sections side by side the first is marked.

- **Two designs, one `<nav>` with both lists, CSS shows one** (owner chose C and D, 2026-12-23). Lines in the page's free margin from 80rem on a device with a mouse (from 96rem the current place's name shows too, bold blue, no pill; owner, 2026-12-28); everywhere else a sticky bar under the header (D120). Only hover reads the lines' names, so touch gets the bar.
- **From 96rem the lines and the margin notes share one start edge,** so the lines stand farther from the content on a wide screen; a page with no notes uses the same place.
- **Reading progress (yellow line, D191):** on the phone header (under 75rem, tablets too), while the contents bar shows, it runs along the window's top edge, over the menu, and a thin line parts the menu from the bar (both blue). Before the bar shows, and on pages without one, the full yellow line stays under the menu. On the desktop header (75rem and up) it is under the menu row.
- **On or off, and from how many titles,** per kind, apart for a phone (under 48rem) and a computer: `lib/page-features.json` (T159, T160; 3 on both, the owner), read at build time. A list for one device is in the HTML of both, hidden by CSS. A title is a section with a bar of its own, without the notes: positions, tabs and shelves do not count. After a change, run the browser tests that expect one.
- **What it lists,** built from the page's own models so names and counts cannot drift:

| Page | Entries |
|---|---|
| Season (`lib/season/toc.ts`) | Its sections and their parts |
| Opponent, venue (`lib/record-page/toc.ts`) | Their sections (a club's: the chosen name's) |
| Cabinet (`lib/titles/model.ts`) | The case and its shelves, then the sections under it |
| Songs portal (`lib/songs/model.ts`) | The shelves; none over results |

- **The marked entry** is the last heading above a mark line near the top of the window; at the top the first, at the end the last. The open games tab is read from its panel's `hidden`, a folded part from `data-closed`, never from scrolling. A closed part is one place. After a click the mark is held until the reader scrolls.
- **A click never writes the address**, so Back keeps the reader's place by itself. An entry opens what is closed first (its section, and a trophy shelf on a phone) by clicking its button. A games entry clicks its tab, then scrolls to the games heading. A games link pasted into the already open page does nothing until a reload.
- **No filler under the page** (D165): a jump to a short last part stops at the page's end.
- **Known limits:** on a phone the bar is drawn only once stuck, so a page that cannot scroll (every long section closed) has none. Back to a season opened by a `#` link lands on that section, not on the card (the browser does it).

## Footnotes (T103, D190)

On season, player and game pages (**sample text** until the wiki's `<ref>`s are brought in) and song pages (real notes, `song.md`).

- **The number:** plain muted raised text, no ground, so it never meets a border (owner).
- **The notes on the screen are told beside the page;** a new number and its note pop.

| Window | What the reader gets |
|---|---|
| From 96rem, mouse | The notes' text in the margin, whole where there is room: under the contents' lines, or at its top on a page with no contents |
| 80 to 96rem, mouse | The numbers only; under the mouse the card opens round its number |
| Elsewhere | A toast: a floating button, the newest note's words for a moment; a press opens them all |

- **One card per note** opens in place under the mouse: down, moving the ones under it, or up at the window's end, never past the mouse (owner, 2026-12-28).
- **The margin holds 5 at most,** the new ones first. All are whole when the window has room, else cut alike, one line only where two do not fit (owner, 2026-12-28).
- **"הערות" at the page's end** lists them all, each with a way back to its place (opening a closed section, tab or period). It serves paper, screen readers and no scripts. From 48rem two columns, read down then across; small text and close rows at every width (owner).
- **Pressing a number** shows the note in place and blinks that number in yellow wherever it stands (still with reduced motion); Enter goes to the list.

## Waiting and failing (T61)

- **Page loader:** after 250 ms of a click, grey shapes of a page, the logo filling right to left and "טוענים את העמוד…", under the header. No yellow line. Reduced motion: a still logo.
- **One failure card** for the 503 and 500 pages and for a lost connection: pale logo, "העמוד לא נטען", "נסו שוב", "לעמוד הראשי". The 404 has its look with "העמוד לא נמצא" and, in place of a retry, links to the portals and each branch's newest season (from a kept `/api/menu` answer, so they stay with the API down; with nothing kept, only the portals).
