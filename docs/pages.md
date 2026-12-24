# Pages

What each page shows and why. How the app is built and run: `frontend.md`; the data behind a page: `api.md`, `games.md`. Rules every page follows (no red, tokens, URLs, unknown values): `conventions.md`. Owner's choices carry their date; `decisions.md` has the rows.

Every page is server-rendered, works without JavaScript, and per sport changes only its court art (`SPORT_ART`) and, on the season page, its facts; both are exhaustive over `Sport`, so a new sport fails `tsc` until handled. A bad sport, a malformed ID or slug, an unknown or another sport's ID is a 404.

## Game page: `/<sport>/games/<id>`

The reader sees a navy hero (breadcrumb, competition line, the two teams with their score boxes, the result in words, a strip of known facts), previous / next links, and under it the boxscore.

- **Who is home:** Maccabi, unless `home_away` is away. With it null, Maccabi takes the home side and the facts strip leaves the game type out. There is no host / guest label, because home / away is in the facts strip (owner, 2026-12-20, D79).
- **Who won:** from the API's `result` only, no rule re-derived in TS. A 3:3 won on penalties fills Maccabi's box.
- **Names** break only between words or after "/", `overflow-wrap` last: the 320px check once split "מדרי / ד" (D79).
- **Previous / next is drawn twice**, one copy `display: none` per width, so the nav is announced once (D81). With no next game the lone previous link sits on the end side (owner, 2026-12-21).
- **Hero art:** one court per sport, whole and centred, landscape or portrait by the art box's shape (D88).
- **Title badge (D106):** a game with `title` set shows a yellow pill under Maccabi's name, on whichever side Maccabi is, and the words join the `<h1>`. Never read from the result: a lost title game has it.
- **Not built yet:** sport and competition in the breadcrumb are muted "(בקרוב)".

### Boxscore (D94-D99)

`components/game/boxscore.tsx`, from `GameDetail.boxscore`. Football: a timeline, then lineups. Basketball: a strip of quarters, then a stat table per team. Volleyball: a strip of sets, then a points table. Awarded games show nothing; a game with no boxscore shows one muted line.

- **Timeline layout is computed once, on the server, at 820px with conservative label widths (D97).** The bar never renders narrower; narrower boxes scroll sideways. So no browser measuring, no server / client difference, and no label overlap. Minute order beats even spacing: marks are never spread past a neighbour. Placement prefers the later goal on top (owner, 2026-12-24).
- **An assist is shown only when one goal and one assist of that team share the minute**, because the wiki does not tie them. 11 of 10,044 goals are ambiguous and show none; never on an own goal (D122).
- **Unknown minutes:** events sit in a `*` end zone after the last mark, in the wiki's order, with no fill (the wiki lists events by player, not time; `*` is the owner's rule). A goal without a minute makes the whole bar gray with no lead colours and no chips; no goal or card with a minute, no timeline.
- **Every event is a button opening a small card** (minute, score, a row per player with a word), not a `title` tooltip: touch has no hover (D122). Extra time is a minute above 100 (no flag, D96).
- **Red card:** the one red in the site (D98). A second yellow is a yellow and a red icon side by side.
- **Sort orders are the owner's designs (D99):** football goalkeeper, then number, substitutes by minute on; basketball starters, then minutes, points, number; volleyball points, then number. The wiki's order breaks ties. A team with no known number has no number column.
- **Coach** beside the team name, not under the table; "לא ידוע" muted when unknown; a placeholder player name (`לא-ידוע-…`) shows "לא ידוע" (owner, 2026-12-24, D120).
- **Team tabs:** the server renders the phone state (Maccabi selected, the other panel `hidden`); from 48rem or with scripts off every panel shows, so nothing jumps at hydration and no-JS readers get both teams (D99).
- **Basketball:** a stat nobody recorded in the whole game is dropped (the wiki stores it as 0, D96). On phones the number, name and points stay in view while the table scrolls sideways, because the points are what people look for (D122).
- **Volleyball:** the golden set never changes the sets count; its cell says who won (D96). "מטעויות היריבה" is `total_points` minus the players' points, hidden below 0 or with points missing.
- **Not yet proved:** a real screen reader, non-Chrome browsers (`frontend.md`).

## Site shell

A header only; the footer returns in T16. Build details: `frontend.md`.

- **Sports chips** are a static placeholder, not focusable and hidden from screen readers; the sports filter task makes them work. **Search** is off, "החיפוש יהיה זמין בקרוב" (site search task).
- **Slim header (D120):** once scrolled, on a phone the logo, search and menu stay; on desktop the menu row stays and the first row scrolls away. A short scroll up brings the whole header back. An open desktop menu dims the page and holds its scroll.
- **The 503 page** says "העמוד לא זמין כרגע", "יש תקלה זמנית באתר. נסו שוב בעוד כמה דקות." and offers "לנסות שוב".

## Season page: `/<sport>/seasons/<slug>`

The reader sees a hero (month span of the official games, the season as `<h1>`, the official-game count, a yellow titles box only when a title was won), the title shelf, the squad, the games list, previous / next seasons, and the table of contents.

- **Official games only (D82).** Facts are in `<bdi dir="ltr">`; none when there are no official games. Win percent is over all official games; basketball per-game figures average over scored games (`games - no_result`); a ratio with a 0 denominator shows `–`.
- **The shelf is the API's `achievements`**, already official and in order; the front end has no rule of its own. The titles box counts cards with a `title`. The round corner badge is only on won cards (owner, 2026-12-24, D119).
- **Not built yet:** the breadcrumb's sport and "כל העונות" are muted "(בקרוב)"; shelf cards are not links; per-competition numbers and the league table.
- **Previous / next season** come from the sport's season list by position, never by label arithmetic (football jumps 1976/77 to 1993/94). A failed list load means no links, the page still renders.
- **A season with titles and no games** (none in the committed slice): shelf as usual, but no count, no month span, no facts, and the muted line "אין משחקים ידועים לעונה זו" in place of the games.

### Games list (D105)

- **Tabs by kind of competition** (ליגה, גביע, בינלאומי, יתר המסגרות), only the kinds the season has; one kind has no tab list. The kind is derived from flags, never stored (D58). Each panel has a stable id: loading the page with that `#` opens the tab; choosing a tab writes nothing.
- **Card:** the whole card links to the game. Home team on top with each score beside its team, the second exception to Maccabi-first (`conventions.md`); Maccabi on top when neutral, radius or unknown, and that is not written on the card (D120). The winner's row is bold, a shoot-out winner too; a technical or penalties win has "(ט׳)" / "(בפנ׳)" after the winner. The bottom edge tells the result without red: yellow for a Maccabi win, navy for a loss, gray for a draw or none. A missing score is "–". Screen readers get "3:2 ניצחון" (Maccabi first), and with no score "תוצאה לא ידועה". T13 and T19 reuse this card.
- **Title game:** the trophy before Maccabi's name, its words only for screen readers (owner, 2026-12-24, D119).
- **The title bar folds (D110):** a button inside the `<h2>`; the server sends the section open and the button replaces the bar's face at hydration, so nothing jumps. Closed shows the count of games. The closed state and the open tab are kept per visit by `useRouter().bfcacheId`, so only Back and forward bring them back. Without scripts: a plain bar, everything open.

### Squad (D103, D104)

From `SeasonGames.squad`, official games only; the title bar folds like the games list's (closed: the player count); position rows do not fold.

- **One card at every width** (owner, 2026-12-22): the number as a box on the corner. A player is a card or in the few-games line, never both; the legend is made from the cards.
- **Number:** none when unknown, never "לא ידוע"; 0 is a real shirt in basketball. A zero stat is left out; one is in words ("שער אחד").
- **Unknown goals:** goals unknown all season: games only, no top scorer.
- **Few games:** two or more players of a position with up to 3 games beside others with more go in one line under the cards; the top scorer keeps a card.
- **Icons** (captain, home player, naturalized, foreign) come from the profile, so no profile, no icons; the legend lists only what the season shows. Never the only sign: screen readers get the icon names.
- **Staff card:** a row per head coach in date order with his record (no draws in basketball and volleyball), other roles as a label and names. Silhouettes until the photo task.
- **Missing data:** no lineups, the staff card only; no coach or staff, no staff card; neither, no section. Lineups missing or short (`lineups_partial`): a muted line "לפי ההרכבים הידועים".

## Player page: `/players/<id>`

The reader sees a hero, details, a titles card and the career table by season, kind or opponent. Official games only; one request (`api.md`). A person with no page is a 404. Until T32 a page counts only the nine seasons we hold.

- **Names lead here** (links on since 2026-12-24, the owner's choice, before T32): `NameLink` in the squad, the few-games line, lineups, bench and stat tables. Not the timeline's labels, not coaches. A person with no page is plain text, never muted and never "(בקרוב)".
- **The yellow box is the number of appearances**, never the shirt number. Goalkeepers: clean sheets instead of goals.
- **Details shown:** position, birth date with age, birthplace, height, stronger foot (football), shirt numbers, periods. The breadcrumb "כדורגל › כל השחקנים" is muted "(בקרוב)" until T44. Under the table, a legend of this player's own icons and the trophy.
- **A missing detail has no line**, never "לא ידוע"; no age when a death date is known or the age is over 100 (`israelToday()` once per page, D116).
- **Career** is one plain bar (no fold, no contents list). The pill tabs have ids, so Back keeps the open view; all three views are in the HTML.
- **By season:** newest first, a button opens one tinted row per competition; the newest starts open, and without scripts every row shows.
- **By opponent:** the 15 with the most games, with the whole number when more; names are plain text until T19.
- **Unknown numbers (D115):** "–" in a table, left out of the strip, never 0. A sum over the known games only carries `*` and a footnote. A basketball row with a stat recorded in under half its games shows "–", with one line under the table. There is no star on those rows: it would mark most since 1989.
- **The tall table has 9px cell sides at every width:** the widest basketball table (13 columns) then fits 860px with its scrollbar. In print there is no maximum height.
- **Back keeps** the open tab, the open seasons and the table's scroll place (`use-visit-state`, `ScrollRegion`).
- **Known limit:** in development a big player page's first render takes 3.5 to 5 s, past the header's 5 s limit; T18.

## Song page: `/songs/<id>`

The reader sees a hero (one music drawing for every sport, the kind line, the page's name without "שיר:" as `<h1>`), a facts bar, the wiki's disclaimer, the words, the performances and "על השיר". All songs of the three sports; an unknown ID is a 404.

- **Facts:** an unknown one is left out. "שם השיר" shows only when the other name differs from the page's (7 songs). Same tune: same original song and performer, both known.
- **Links:** a player, season, game or song we hold is a link, else plain text, never "(בקרוב)" (T32 adds links). An outside link opens a new tab and says so to screen readers. Breadcrumb, "עוד N שירים של הארגון" and the menu's "שירים" are muted "(בקרוב)": no list or portal yet.
- **Win season:** both `עונת זכיה` and `שנת זכיה` are read (4 songs).
- **Words** as the wiki has them, bad language included. A note's number leads to its note and back; the sources inside "על השיר" have their own numbers and anchors.
- **Chords and tabs:** a switch on the words' bar, off at first; no chords, no switch. Without scripts they show. Chords wrap with their word; only a tab line scrolls sideways, in its box. Files: `data-pipeline.md`.
- **Performances:** the first video is large. A YouTube video is our own picture with nothing asked of YouTube; a press plays it in the page. Titles are ours ("ביצוע נוסף 1"). Facebook and SoundCloud are a card that opens there.
- **Extras** after the song's template (4 pages: a video and a line, a link, a chapter, the CD cover of 1995/96) each have their own bar; no empty bar or box.
- **Layout:** desktop, the words beside the rest (full width when there is no rest); phone, one column in that order.

## Table of contents (D107)

A shared block (`components/ui/page-toc/`) that knows nothing about seasons; the season page only for now (the game page: owner, 2026-12-23).

- **Two designs, one `<nav>` with both lists, CSS shows one** (owner chose C and D, 2026-12-23). Lines in the page's free margin from 80rem on a device with a mouse, names in a pill from 96rem; everywhere else a sticky bar under the header, whose progress is the header's yellow line (D120). The margin belongs to the window, not a box (no container query); only hover reads the lines' names, so touch gets the bar.
- **The list comes from the finished squad and games models** (`lib/season/toc.ts`), so names and counts cannot drift. It is `null` unless both parts exist and there are at least 3 places.
- **The marked entry** is the last heading above a mark line near the top of the window; at the top the first, at the end the last. The open games tab is read from its panel's `hidden`, a folded part from `data-closed`, never from scrolling. A closed part is one place. After a click the mark is held until the reader scrolls.
- **A click never writes the address**, so Back keeps the reader's place by itself. An entry of a closed section clicks that section's button first. A games entry clicks its tab, then scrolls to the games heading. A games link pasted into the already open page does nothing until a reload.
- **Without scripts:** links work, every kind of games shows, no mark; hidden in print.
- **The last part's minimum height** is a screen (`100lvh` plus a little), so a jump to a short last part lands with its heading at the top, at the cost of empty background under a short tab.
- **Known limits:** on a phone the bar is drawn only once stuck, so a page that cannot scroll (every long section closed) has none. Back to a season opened by a `#` link lands on that section, not on the card (the browser does it).
