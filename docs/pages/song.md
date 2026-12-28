# Song page: `/songs/<id>`

The reader sees a hero (one music drawing for every sport, the kind line, the page's name without "שיר:" as `<h1>`), a facts bar, the wiki's disclaimer, the words, the performances and "על השיר". All songs of the three sports; an unknown ID is a 404.

- **Facts:** an unknown one is left out; on a phone an odd last one has the whole row, its lines in one. "שם השיר" shows only when the other name differs from the page's (7 songs). Same tune: same original song and performer, both known.
- **Links:** a player, season, game or song we hold is a link, else plain text, never "(בקרוב)" (T32 added links). An outside link opens a new tab and says so to screen readers. The breadcrumb (שירים, kind, sport) and "עוד N שירים של הארגון" open the portal's results (T50).
- **Win season:** both `עונת זכיה` and `שנת זכיה` are read (4 songs).
- **Words** as the wiki has them, bad language included.
- **Footnotes** are the site's shared ones (`shell.md`), with the wiki's own text: the notes on lines of the words, then the sources of "על השיר", numbered on from them in one list, "הערות", at the page's end. A note's links work wherever it is shown (in the margin with the mouse only, no focus). A second mark of one source is a plain link to the list; a note on words the song lacks is listed with no way back.
- **Chords and tabs:** a switch on the words' bar, off at first; no chords, no switch. Without scripts they show. Chords wrap with their word; only a tab line scrolls sideways, in its box. Files: `data-sources.md`.
- **Performances:** the first video is large, with the still we keep for the portal's card when there is one; any other is our drawing. Nothing is asked of YouTube before a press, which plays it in the page. Titles are ours ("ביצוע נוסף 1"). Facebook and SoundCloud are a card that opens there.
- **Extras** after the song's template (4 pages: a video and a line, a link, a chapter, the CD cover of 1995/96) each have their own bar; no empty bar or box.
- **Layout:** desktop, the words beside the rest (full width when there is no rest); phone, one column in that order.

## Data rules

- **Structured text, never HTML (D128):** words, "על השיר", notes and extras are lists of runs (text, bold, outside `url`, our `link`, a chord, a source number), so the page draws them without parsing.
- **Links are resolved at the API's start:** `static/` keeps wiki titles, and one becomes a link only when we hold the page. No link means plain text.
- Worked out at start over all sports, never stored: songs with the same tune, a player's other songs (his sport), an organisation's.
