# Song page: `/songs/<id>`

The reader sees a hero (one music drawing for every sport, the kind line, the page's name without "שיר:" as `<h1>`), a facts bar, the wiki's disclaimer, the words, the performances and "על השיר". All songs of the three sports; an unknown ID is a 404.

- **Facts:** an unknown one is left out. "שם השיר" shows only when the other name differs from the page's (7 songs). Same tune: same original song and performer, both known.
- **Links:** a player, season, game or song we hold is a link, else plain text, never "(בקרוב)" (T32 added links). An outside link opens a new tab and says so to screen readers. The breadcrumb (שירים, kind, sport) and "עוד N שירים של הארגון" open the portal's results (T50).
- **Win season:** both `עונת זכיה` and `שנת זכיה` are read (4 songs).
- **Words** as the wiki has them, bad language included. A note's number leads to its note and back; the sources inside "על השיר" have their own numbers and anchors.
- **Chords and tabs:** a switch on the words' bar, off at first; no chords, no switch. Without scripts they show. Chords wrap with their word; only a tab line scrolls sideways, in its box. Files: `data-pipeline.md`.
- **Performances:** the first video is large. A YouTube video is our own picture with nothing asked of YouTube; a press plays it in the page. Titles are ours ("ביצוע נוסף 1"). Facebook and SoundCloud are a card that opens there.
- **Extras** after the song's template (4 pages: a video and a line, a link, a chapter, the CD cover of 1995/96) each have their own bar; no empty bar or box.
- **Layout:** desktop, the words beside the rest (full width when there is no rest); phone, one column in that order.
