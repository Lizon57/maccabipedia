---
paths:
  - "frontend/src/**/*.ts"
  - "frontend/src/**/*.tsx"
---

# TypeScript and React rules

- Class names are joined with `cx()` (`lib/cx.ts`), never a template or `filter(Boolean).join(" ")` (D133).
- `lib/api/client.ts` starts with `import "server-only"`: the build then fails on any `"use client"` file that reaches it, even indirectly (D108).
- Validate path params (`parseSport`, `parseGameId`, `parseSeasonSlug`) before building a URL, then `encodeURIComponent`; no hand-written response shapes (types come from `openapi.json`, D69).
- **A route parses the address, fetches and calls one `xModel()` inside `cache`; `<XView model>` only draws** (title and description from the same model). A component never takes a whole API answer, only a model or a small shared type (`Sport`, a reference, a run of text): so one block can be fed from any page (T129).
- A page's view-models live in `lib/<page>/` (mirroring `components/<page>/`), its own words in `lib/<page>/words.ts` (`labels.ts` holds only what two pages say), shared helpers flat in `lib/`; `lib/` never imports from `components/` (shared prop types live in `lib/`) (D91).
- Dates are plain `YYYY-MM-DD` strings: never `new Date(...)`. "Today" is `israelToday()` (`lib/today.ts`), asked once per page and passed down (D116).
- A count that can reach 4 digits goes through `formatNumber` (`lib/format.ts`), so it reads `1,000`; never `String(n)` or a bare `{count}`. Years, seasons, IDs and shirt numbers are not counts (owner, 2026-12-26).
- **Logs (D148):** no `console.*` outside `lib/log.ts`: use `log()`. A logged path goes through `cleanPath` (no query). The first API path with a query that `lib/api/client.ts` calls adds a real case to `client-kept.test.ts` (`browser.ts` calls log nothing).
- Scores render in `dir="ltr"`; Maccabi's score first everywhere, except where the layout follows the team sides: the game hero's boxes (D79) and the season game cards (home team on top, each score beside its team, no colon; their spoken result stays Maccabi first; D105).
- A result is written with a colon and no spaces, `3:2`, in every sport, running scores included: the form `scoreText` gives.
- A component with styles of its own, imported by a new page (the song page's `Runs`, `ExternalLink`), regroups the CSS files (D211) and can push OTHER pages over their weight limit (T194: tickets and posters, 195.3 of 195 KB): measure the weight at once; a small part of your own may be lighter.
- Plain `<img>`, never `next/image`: the web server resizes nothing (D21).
- Never read `scrollWidth` or `clientWidth` in an effect while a page hydrates; a lazy import gains little, our code is about 12 of the 150 KB (D175, `docs/frontend.md`).
- What opens under a press moves by `useSlide` (a box) or `rise` (a tab's content), never its own animation; `isPress` keeps scripts and keys still (D205, D215).
