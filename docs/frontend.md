# Front end (`frontend/`)

Status: current (T05, T06, T07, T08, T15, T29, T30, T31, T35, T38, T36, T39). Decisions: D113–D116 (player page), D110 (folding sections), D108 (the gate), D67 (layout, pins), D68 (caching mode), D69 (types), D73 (site font), D71 (site shell), D74 (URL table), D75 (content design system; rule in `conventions.md`), D77 (no red; `conventions.md`), D79–D81 (game page), D82–D83 (season data), D87 (design tokens), D88 (hero art), D94–D99 (boxscore), D104 (squad), D105 (games list), D106 (title badge), D107 (table of contents).

A standalone pnpm project beside `backend/`. Commands run from `frontend/`.

## Stack

Next 16.5.2 (App Router, Turbopack), React 19.3.1, TypeScript 6.0.3 (strict,
`noUncheckedIndexedAccess`), Biome 2.6.11, Vitest 5.1.2, pnpm 12.29.0, Node 24.
Settings live in `pnpm-workspace.yaml` (3-day `minimumReleaseAge`, `saveExact`, the
exact-version Next 16.5.2 security exception).

## Commands

| Command | Does |
|---|---|
| `pnpm dev` / `build` / `start` | Next on port 3000; `build` needs no API |
| `pnpm dev` at the repo root | The dev loop (below): API and web together |
| `pnpm check` | `lint`, `api:types:check`, `typecheck`, `test` (the gate; includes the no-red test) |
| `pnpm lint` | Biome with `--error-on-warnings` (a warning fails it, CI too) plus `scripts/check-rtl.mjs` (fails on left/right CSS; `rtl-ok` marks an exception) |
| `pnpm format` | Biome, writing fixes |
| `pnpm typecheck` | `next typegen && tsc --noEmit` |
| `pnpm test` | Vitest (`src/**/*.test.ts`, `scripts/**/*.test.mjs`); `vitest.setup.ts` holds the one `next/navigation` mock (`useRouter` throws outside Next) |
| `pnpm api:types` / `api:types:check` | Regenerate / verify `src/lib/api/schema.gen.ts` (the types and `OPENAPI_SHA256`, the hash of the spec file) from `../backend/openapi.json`. After a schema change in the API: `uv run mp-api openapi` in `backend/`, then `pnpm api:types` here; until both, the gate answers 503 |
| `node scripts/page-check.mjs <page>...` | Look at pages of the running site in a real browser (below, "Page check") |
| `pnpm smoke` | End-to-end check; needs the API and the web running (`WEB_URL`, default `http://127.0.0.1:3000`); its first check fails if the API behind the web serves other data or contract than this checkout |

## Structure

| Path | What |
|---|---|
| `src/app/` | Routes. Root is `<html lang="he" dir="rtl">`; `layout.tsx` owns skip link, header and a full-width `<main id="main-content">` that grows to fill the window (`body` is a full-height flex column; pages must not add their own `<main>`, and put their content in `PageColumn`); title template `%s | מכביפדיה`; `not-found.tsx` is the Hebrew 404; `error.tsx` / `global-error.tsx` and `unavailable/page.tsx` are the "page not available" page (see "The gate"); `[sport]/games/[gameId]/page.tsx` is the game page, `players/[playerId]/page.tsx` the player page (see "Player page") |
| `src/lib/api/schema.gen.ts` | Generated, committed, never edited |
| `src/lib/api/types.ts` | Aliases of the generated types (`Sport`, `GameDetail`, `GameLink`, `Score`, result enums, `SeasonGames`, `Squad`, `SquadPlayer`, `SquadCoach`, `SquadStaff`, `SeasonSummary`, `SeasonRef`, `SeasonRecord`, `Achievement`, `TitleName`, `CompetitionRef`, `PlayerPage` and its parts) |
| `src/lib/api/client.ts` | The one server-side `no-store` client (D68): `getGame`, `getSeasonGames`, `listSeasons`, `getPlayer`; `ApiError`; 404 gives `null`; checks status and JSON; every call has a 5 s budget, the body included, and every failure (a timeout too) is an `ApiError`. Starts with `import "server-only"` (`conventions.md`); Vitest has an alias for it (`vitest.server-only.ts`) |
| `src/lib/api/base-url.ts`, `health.ts`, `gate.ts` | `API_BASE_URL` (no `server-only`: the proxy reads it); `apiState()` (`ok`, `down` or `contract`; 2 s; never throws); the header name, path and developer note shared by the proxy and `/unavailable` (see "The gate") |
| `src/proxy.ts` | The gate (D108) |
| `src/lib/params.ts` | `SPORTS`, `parseSport`, `parseGameId`, `parseSeasonSlug`, `parsePlayerId` (a test keeps `SPORTS` equal to `openapi.json`) |
| `src/lib/routes.ts` | The URL table (D74): `paths`, `links` (null while not built), `BUILT`, and `playerHref(person)` (null when `has_page` is false). Flip `BUILT.<kind>` when a page lands |
| `src/lib/labels.ts` | Hebrew labels, exhaustive over the API enums: sports, home/away, result, `UNKNOWN` ("לא ידוע"), `resultText` (ניצחון / הפסד טכני / ניצחון בפנדלים / "תוצאה לא ידועה"), `TITLE_LABEL`, `officialGamesText`, `gamesText`, `titlesWord`, the squad's words (T30: position names, count words with a phone form, the legend's names) and the games list's (T31: kind names, their tab order) |
| `src/lib/format.ts` | Hebrew date (weekday, `1 ביוני 1977`), short date `01.06.1977`, crowd with a comma, `scoreText`, `monthSpan`, `monthYear` (`07.2021`), `percent`, `fixed1` / `fixed2` / `signedFixed2` (integer rounding half away from zero, U+2212 minus, null on a 0 denominator); strings only, never `new Date` |
| `src/lib/game/` | The game page's view-models (D91): `hero.ts` (`gameHeroModel(game)`: all the hero shows, as data; `nameParts`, breaks after "/"); the boxscore's, below |
| `src/lib/season/` | The season page's view-models (D91): `toc.ts` (`seasonToc`), `section-ids.ts`, `hero.ts` (`seasonHeroModel`: hero, shelf cards, titles box, per-sport facts); `games.ts` (`seasonGamesModel`: official games by competition kind, then competition); `game-card.ts` (`gameCardModel`, below); `list.ts` (`loadSeasonList`, `cache()`d, `latestSeasons`, `adjacentSeasons`, by list position, never by label); `squad.ts` (`squadModel`: positions, cards, the few-games line, coach rows, legend, as data; `squad.fixtures.ts` for its tests) |
| `src/lib/player/` | The player page's view-models (D91): `model.ts` (`playerModel(page, today)`: hero, strip, details, periods, titles, the three table views, as data), `columns.ts` (columns and cells per sport, goalkeeper form, "–" and `*` cells), `player.fixtures.ts` |
| `src/lib/today.ts` | `israelToday()` (today in Israel as `YYYY-MM-DD`, `Intl.DateTimeFormat`, no `new Date`) and the pure `ageOn(birth, today)` (D116) |
| `src/lib/legend.ts` | `IconKind`, `ICON_ORDER`, `LegendItem`, shared by the squad's legend and the player page's |
| `src/lib/crumbs.ts` | `CrumbItem`, the breadcrumb step the two heroes and `HeroBand` share (so `lib/` never imports `components/`) |
| `src/styles/tokens.css`, `tokens/` | Design tokens (D87): the index only imports `tokens/palette`, `colors`, `typography`, `spacing`, `shape`, `viewports`, `shell` `.css`, one section each, in that order (see "Design tokens") |
| `src/styles/no-red.test.ts` | Fails on any red hue or named red in any `.css` / `.tsx` under `src/` (D77); why the palette stays hex |
| `src/styles/tokens.test.ts`, `contrast.test.ts` | The token rules (see "Design tokens") |
| `src/styles/class-names.test.ts` | Class selectors are kebab-case; literal `styles` keys exist in their module; global `className`s are defined in `globals.css`; one import form for `.module.css` (rule in `conventions.md`) |
| `src/app/font.ts` | The site font, Assistant (`next/font/google`, `--font-site`) |
| `src/components/shell/` | The site shell: `site-header`, `header-frame` (client: the sticky `<header>`, rules in `lib/header-scroll.ts`), `site-nav` (client), `sport-chips` (static), `search-box`, `site-symbol`, `menu-link` (wraps `MaybeLink`), `icons` |
| `src/components/ui/` | Shared blocks (server components, CSS modules): `PageColumn`, `MaybeLink`, `ValueOrUnknown`, `FactsList` (options: `spread` makes the columns as wide as their content, `tight` a smaller gap), `ScoreText`, `NameLink` (a player's name as a link, or bare when `playerHref` is null: never muted, never "(בקרוב)", not `MaybeLink`), `PlayerIcons`, `KindIcon`, `Legend` (moved here from `season/` for the player page, T29; the room above it is `--legend-space`, set by the squad to 16px at every width), `CornerBadge` (D119: a round badge on a card's top end corner, the card's edge curving in round it; the corner is cut out by `clip-path` plus an SVG corner, so the hero's court shows through; the card takes `cornerCard`; used only by the season shelf's won cards), `ScrollRegion` (client: a `DataTable` scroll region that keeps its place on Back, by `scrollKey`), `SideScroll` (client: the scroll region of a `DataTable` that sets `data-scrolled` once scrolled sideways, for the table's CSS; basketball stats), `HeroBand` (band, art, breadcrumb, accent line: yellow by default, `accentTone="white"` for the season page, top row with the disc clearance, facts strip), `AdjacentNav` / `AdjacentCard` (previous / next, hero and row variants), `hero-sport-art/` (faint whole-court line-art, one file per sport, only `SPORT_ART` exported from `index.ts`, used only by `HeroBand`; `null` = plain band; see Hero art), `SectionCard` (a titled section: a white card, bare, or under a title `bar` 36px high, `<h2>` 18px (D119); `fold={{ count }}` makes the heading a folding bar, see "Season games list"), `section-fold` (client: the folding section and its plus / minus sign, an inline SVG; T20), `use-visit-state` (client: `useState` kept per visit, D110), `Tabs` (client; `wide` = what it does from 48rem: stay `tabs`, or show the panels in `columns` / `stacked`; `look` = `pills` / `bar`; a tab may have an `id`, its stable panel id, and with ids `Tabs` opens the tab the address names, on mount only, and keeps the open tab on Back and forward; a kept tab beats the `#`), `PageToc` (client; see "Table of contents"), `data-table.module.css` / `DataTable` (navy head, tinted rows, sticky first column, sideways scroll with a hint; `tall`: a maximum height of 560px, 440px on phones, scrolling both ways, with the head, the first column and the `<tfoot>` sticky, 9px cell sides at every width, and the hint until the box is 820px wide, tablets too; a `<tbody>` per group; `minWidth` sets `--table-wide`, the CSS around a table may set `--table-min` to ask for less on a phone) (see below) |
| `src/components/game/` | Game page only: `game-hero` (the score row on `HeroBand`), `adjacent-games` (thin wrapper on `AdjacentNav`), and the boxscore (see "Boxscore"): `boxscore` (the sport switch), `football-timeline`, `timeline-event` (client: an event's button), `timeline-card` (the small card it opens), `lineups-section`, `lineup-table`, `team-heading` (the team name with its coach, shared by the three sports), `period-strip`, `lead-chip`, `basketball-stats`, `volleyball-points`, `event-icons` (inline SVGs; T20 decides a shared registry) |
| `src/components/player/` | Player page only: `player-view` (the page), `player-hero`, `details-panel` (shown twice, one hidden, as `AdjacentNav`), `titles-card`, `trophy-marks`, `career-section` (the three tabs and tables), `season-group` (a season's `<tbody>` and its button), `cell-text`, and their CSS modules |
| `src/components/season/` | Season page only: `season-hero`, `title-shelf`, `adjacent-seasons`, `season-games`, `game-card`, and the squad (below): `squad-section`, `staff-card`, `position-row`, `player-card`, `words` (full / phone word forms) |
| `src/lib/nav.ts` | The one menu definition (`buildMenu(latest)`, `sectionForPath`); "משחקים" is current on `/<sport>/games/<id>`, "עונות" on `/<sport>/seasons/<slug>` |
| `public/` | `maccabi-symbol.svg`: the Maccabi symbol (the header disc); `maccabipedia-logo.webp`: the slim phone header's logo (10 KB, from the wiki skin's `logo.png`) |
| `scripts/` | `api-types.mjs`, `check-rtl.mjs`, `smoke.mjs`, `dev-loop.mjs`, `health.mjs`, `process-tree.mjs`, `page-check.mjs`, `browser.mjs` (tests in `*.test.mjs`) |
| `AGENTS.md` | Written by `next dev` (Next's agent rules); committed as written, never edited |

## Content design system (T08, D74, D75, D77)

The rules (no red, no opponent symbols, URLs from `routes.ts`, layout, breakpoints) are in `conventions.md`; below is how they are built.

| Topic | How |
|---|---|
| Tokens | Type `--text-2xs` 13px to `--text-display` 38px, written in rem (`typography.css`, `0.8125rem` to `2.375rem`, so a larger browser font enlarges the text; `tokens.test.ts` checks it; `--text-xl` 22 and `--text-2xl` 28 came with the boxscore); space `--space-1`..`-7` (4 to 48px) and `--page-gutter` (`spacing.css`); radius `--radius-xs` 6px, `-sm/md/pill` (`shape.css`); colours only as roles (`--color-bg-inverse-raised`, `--color-border-inverse-soft`, `--color-fg-inverse-muted`, `--color-fg-muted`). Use tokens, not literals |
| Result style | The result is always in words (`resultText`); in the game hero the winner's score box is yellow (`--result-winner-bg/fg`), the other outlined (`--result-plain-border-inverse`); the season game cards are below. No result colours exist (no red: `conventions.md`) |
| Full-bleed pages | `<main>` has no column. A page puts its content in `<PageColumn>` (1200px, gutters; `clearDisc` adds the top padding that clears the header disc). The game hero is a full-width band with `PageColumn` inside |
| URLs | Pages take links from `routes.links`; `null` renders through `MaybeLink` as muted text plus a screen-reader "(בקרוב)" (`conventions.md`) |
| Breakpoints | The shell's 75rem (disc) and the content's 48rem (type, breadcrumb form, facts columns, previous / next). `breakpoint.test.ts` also checks the hero's 75rem rule |
| Section titles (D119) | A section's `<h2>` is 18px (`--text-md`) at every width; a title inside a section is 16px (`--text-base`): squad positions, the boxscore's team names, the player's view titles, the titles card from 48rem. Tap targets stay 44px (`--touch-target`) even on a thinner bar |
| Unknown values | `ValueOrUnknown` shows "לא ידוע" in `--color-fg-muted` (AA on the page); `FactsList` leaves an unknown fact out, and its columns are at most as many as the known ones; a 0 crowd is already null in the data |

## Design tokens (T23, D87)

| Topic | How |
|---|---|
| Files | One section per file in `src/styles/tokens/`; `tokens.css` only imports them, in a fixed order |
| Palette vs roles | `palette.css`: hex ramps 50–950 (blue, yellow, cool gray; base at 500; blue-950 is the header navy) plus `--white`, `--black`. `colors.css`: the roles `--color-bg-*`, `--color-fg-*`, `--color-border-*` (light and `inverse` variants), `--color-focus*`, `--color-scrim`, `--result-*`. Only `colors.css` reads the palette |
| Add a role, never a hex | Components and `globals.css` use roles only. A new meaning gets a new role in `colors.css`; never a hex, a colour word or a palette name in a component. A dark theme would redefine `colors.css` only |
| Viewports | `--viewport-narrow` / `-content` / `-shell` (23 / 48 / 75rem), and `-margin` / `-margin-wide` (80 / 96rem) for blocks in the page's free margin only (D107). Custom properties do not work in `@media`, so write the rem value; a test checks it equals a viewport token |
| `tokens.test.ts` | The index imports every file once, in order; each token is defined in one file; the palette is 3 x 11 steps plus white and black, all 6-digit hex; no colour literal outside `palette.css`; every `var(--x)` is defined (CSS, or a `"--x"` string in TS); every `@media` length is a viewport token |
| `contrast.test.ts` | Resolves roles to hex and asserts every fg/bg pair in use: 4.5:1 text; 3:1 disabled text, borders and focus. Decorative borders are exempt from 3:1 and pinned at their real floors (e.g. `border-inverse` on navy, 2.50:1) |
| Boxscore roles (T15) | `--color-bg-tint` (bench rows), `-bg-track`, `-bg-level` (the "שוויון" gray), `-bg-goal-label` / `-border-goal-label`, `-bg-won-set` / `-border-won-set`, `--color-card-stroke`, `--color-icon-in` / `-icon-out`, `--color-card-red`; `contrast.test.ts` asserts each pair in use (the card icon 3:1 on `bg-surface`) |
| No red | The palette stays hex because `no-red.test.ts` cannot parse `oklch()`; yellow-950 (HSL 42°) is clear of red. One exception, the red card (D98): `--card-red` in `palette.css` is the only red literal, `--color-card-red` the only role on it, read only by `.red-card` in `event-icons.module.css`; the test fails on a second literal, role or reader |

## Game page (T08, D79, D81)

`/<sport>/games/<id>` (bad sport, malformed ID, unknown ID or another sport's ID: 404). One template for all sports; per sport only `SPORT_ART` changes, exhaustive over `Sport`, so handball fails `tsc` until it is handled.

| Topic | How |
|---|---|
| Hero | Navy band: breadcrumb and yellow competition line on the start side (clear of the centred disc from 75rem), home team on the start side, the score boxes, the result in words (+ a note only for penalties), a facts strip (date, time, venue, crowd, game type, the known ones only; up to 5 columns desktop, 2 phone) |
| Hero art | One drawing per sport, shown whole at true proportions (`SPORT_ART[sport] = { landscape, portrait }`, portrait is the same court rotated), `preserveAspectRatio` `meet`, non-scaling strokes, group opacity 0.12 (text keeps AA contrast). It sits in an art box (`.stage`) between the disc and the facts strip; a container query picks landscape when the box is wider than tall, else portrait (D88; no 48rem switch). `hero-sport-art/hero-sport-art.test.ts` checks markup, path bounds and the import guard; court dimensions are the rules' metres |
| Who is home | Maccabi, unless `home_away` is away (null: Maccabi takes the home side, the facts strip leaves the game type out). Who won comes from the API's `result` only (no rule re-derived in TS); a 3:3 won on penalties fills Maccabi's box |
| Team names | Phones (below 48rem): side by side above the score; no host / guest line (home / away is in the facts strip). Name size follows its column (`cqi` clamp, k = 15; 16-20px phone, 22px at 768, 38px from 1024); breaks only between words or after "/" (`<wbr>`), `overflow-wrap: break-word` as the last resort |
| Previous / next | `AdjacentGames` renders twice (`variant` hero / row), one copy `display: none` per width: small outlined links in the hero's top row (`topEnd` slot) from 48rem, a row of half cards under the hero below it (two lines: direction, then opponent · date). Direction, date and opponent only; with both links or only next, each keeps its slot; with no next, the lone previous link sits on the end side (owner, 2026-12-21; `AdjacentNav`, both pages); none for a sport with one game. No season link |
| Title badge (T35, D106) | A game with `title` set: a yellow pill (trophy and `GAME_TITLE_LABEL` words) in flow under Maccabi's name, on whichever side Maccabi is; from 48rem that side alone is a 3-row grid (`1fr auto 1fr`) so the name's centre does not move and a long name cannot reach the pill. Added to the `<h1>` after the result ("... · ניצחון · זכייה באליפות · ..."). Never read from the result: a lost title game has the pill |
| Accessibility | A visually hidden `<h1>` carries the full title; the visible digits are `aria-hidden`; nav names "נתיב ניווט" and "משחקים סמוכים"; complete without JavaScript |
| Not built yet | Sport and competition in the breadcrumb are muted "(בקרוב)"; the season links to its page (`BUILT.season`) |

## Boxscore (T15, D94–D99)

`boxscore.tsx` renders under the game hero, in `PageColumn`, from `GameDetail.boxscore` (`api.md`); one entry per sport, exhaustive over `Sport`. Awarded games (טכני) show nothing; a game with no boxscore shows one muted line, "אין עדיין נתוני הרכב ומהלך משחק למשחק זה"; a part with no data is not drawn. View-models in `lib/game/`, one Vitest file each: `timeline.ts` and `timeline-layout.ts` (football), `lineups.ts`, `names.ts` (surname; the full name when two players in a game share it), `label-metrics.ts` (label width constants), `periods.ts`, `basketball.ts`, `volleyball.ts`; the fixtures are `boxscore.fixtures.ts` and `period-stats.fixtures.ts`.

| Topic | How |
|---|---|
| Football timeline | Server-rendered bar, 0′ to 95′ (100′ if a minute is 96–100, 120′ with a dashed "הארכה" at 90′), a "מחצית" line at 45′. Segments: yellow while Maccabi leads, gray level, navy behind. Maccabi goals above, opponent below, each a label on a stem (the ball where they meet, 14px in from the label's end; surname, minute, running score `2:1`, "(עצמי)", "(פנדל)"). A goal's chip adds a second line naming who gave the assist (icon, surname; label 44px high, else 30px) only when the game has one assist and one goal of that team in that minute (the wiki does not tie them; 11 of 10,044 goals are ambiguous and show none), never on an own goal; the legend has "בישול" when used. Placement (`timeline-layout.ts`, `placeSide`): a beam search weighs whole arrangements: nothing past the bar's end, then the fewest rows, then the later goal on top (a goal stands next to the bar, one close after it goes above it; near kick-off, where the earlier goal cannot hang back, the later one goes beneath). Each label has a hang toward earlier minutes, centred or later; a label overlaps no label (12px gap) and no stem crosses one. A lane is as tall as its rows, no minimum. Every event (goal chip, card, substitution) is a `timeline-event` (client): a button named with the whole event in words, in the order of the game, that opens its `timeline-card` under the pointer or on a press (a second press, one elsewhere, Escape or Tab closes it), always whole inside the visible strip: `placeCard` (`lib/game/timeline-place.ts`) opens it toward the bar, on the other side where that has no room, and moves it aside at the strip's ends; a closed card is not laid out: minute, score after a goal, a row per player with the full name and a word (פנדל, נגיחה, בישול, כרטיס צהוב, נכנס / יצא); no `title` tooltip. Computed at 820px (D97); `--at` is x in %, rows in px, no transforms; marks keep minute order. Narrower boxes scroll the bar sideways (hint, edge fade, extra ticks); from a 820px card the hint and fade go when it fits, from 956px the side names sit beside the bar |
| Unknown minute | A `*` end zone after the last mark, no bar fill, in the wiki's order; `*` in the tables and the footnote "* דקה לא ידועה" (under a table that has one). Any goal without a minute: a gray bar, no lead colours, no lead legend, no chips. No goal or card with a minute: no timeline card. Substitutions with `*` stay in the tables |
| Cards | A real red icon (D98); a second yellow is a yellow and a red icon side by side; the legend lists red only when the game has one. Icons have names; every event is a named button; the strip is a focusable, named region |
| Lineups | Per team a table מס׳ / name / events (the number column takes only what it needs; events 26% wide from 48rem, 36% on phones, two events side by side). Starters: goalkeeper first, then by number (no number after, wiki order); substitutes tinted, by the minute they came on (`*` last); "על הספסל". The team's coach is in the `team-heading` above the table ("מאמן: …"; on phones, where the tab names the team, only the coach under the tabs); the name column's heading is "שחקן" in all three sports. A line with no `starter` flag is tinted only if it has `sub_in`, and sits on the bench line only when `starter` is false without `sub_in`. A team with no known number has no מס׳ column (glove and armband move after the name); otherwise an empty cell read as "מספר לא ידוע". Glove = goalkeeper, yellow "C" = captain |
| Basketball | `period-strip`: one card per quarter (halves-only games: two "מחצית" cards; overtimes "הארכה N"), a bar per team with the numbers beside it (they are the score; the score text is `sr-only`, no score line), "אחרי הרבע" with `lead-chip` (`יתרון N` yellow, `פיגור N` navy, `שוויון` gray); two cards in a row on phones. The legend has no explanation line. `basketball-stats`: per team a table of 13 columns (`<abbr title>` headings), starters then bench each by minutes, then points, then number; a column unknown for the game (D96) is dropped; totals row with percentages only where attempts exist; "לא שיחקו". No line spelling out the abbreviations (the `<abbr title>` is enough). Desktop one table under the other; phone tabs and scroll hint. On phones the number (34px), the name and the points stay in view while the table scrolls sideways (`SideScroll`, `data-scrolled`; `data-fits` hides the scroll hint of a table that fits): the points column stands after the minutes and stops beside the name; once scrolled a name over 100px is cut with an ellipsis and the points slide over the room, a hidden copy of the name (`data-name`) keeping the column's width. From 48rem unchanged |
| Volleyball | `period-strip`: a card per set (desktop) or a full-width row (phone, one DOM by CSS grid areas), set score, bars, "במערכות" chip; sets Maccabi won tinted; no legend explanation line. The golden set ("מערכת זהב") never changes the sets count: its cell says "מכבי ניצחה" / "היריבה ניצחה". `volleyball-points`: players by points, then number, a bar scaled to the highest scorer, 0s muted; footer "נקודות שחקנים", "מטעויות היריבה" (`total_points` minus player points; hidden below 0 or when points are missing), "סה״כ נקודות"; "לא שיחקו: name (number)" |
| Tabs | The shared `Tabs` (`look="pills"`): below 48rem an ARIA tab list (arrow keys, Home, End), Maccabi first; the server renders that state, and from 48rem (`wide`: basketball `stacked`, the others `columns`) or with `scripting: none` every panel shows (D99). A side with no players is not drawn; one side only has no tabs |
| Container queries | Timeline (`timeline`, 820 / 956px), period strip (`periods`, 900px), data table (`data-table`, 820px) and the player page's hero and career (1040px) switch on their own card's width (`conventions.md`) |
| Unknowns | Coach "לא ידוע" muted (in the heading); a placeholder player name (`לא-ידוע-…`) shows "לא ידוע", muted |

Checked in headless Chrome at 1280, 1440, 768, 390 and 320 by throwaway scripts outside the repo (D94); T17 turns them into Playwright. Not yet done: a real screen reader and non-Chrome browsers (T17).

## Season page (T07, D82, D83)

`/<sport>/seasons/<slug>` (`1976-77`, `1937`). A bad sport, a malformed slug, an unknown season or another sport's season: 404. Title `עונת 1976/77 · כדורגל | מכביפדיה`. One template; per sport only the facts (`SEASON_FACTS`, exhaustive over `Sport`, so handball fails `tsc`) and `SPORT_ART`.

| Topic | How |
|---|---|
| Hero | `HeroBand`: muted breadcrumb (sport, "כל העונות", both "(בקרוב)"), white month span of the official games, yellow `<h1>` (sport visually hidden; both colours owner's change of 2026-12-21), `35 משחקים רשמיים`, a yellow titles box (`2` / `תארים`) only when a title was won |
| Shelf | `title-shelf`: `<ul aria-label="הישגי העונה">`, one card per entry of the API's `achievements` (already official only, in shelf order); no shelf and no box when empty. Won: yellow, `אליפות` (league) or `זכייה`, a 24px yellow disc with the cup set into the top end corner (`CornerBadge`, decorative), less block padding; else outlined with the stage (`לא ידוע` muted when null). The box counts cards with a `title`; the front end has no official or order rule of its own |
| Facts | Official games only, in `<bdi dir="ltr">`, none when there are no official games. Football: wins `21 (60%)`, draws, losses, goals `60:27`, clean sheets. Basketball: wins, losses, points per game `94.95:76.50`, difference `+18.45`. Volleyball: wins, losses, sets `133:36`, set ratio `3.69`. Win percent is over all official games; basketball per-game figures average over scored games (`games - no_result`); a ratio with a 0 denominator, or no scored games, shows `–` |
| Previous / next | `AdjacentSeasons` (`AdjacentNav`, "עונות סמוכות"; a lone previous link sits on the end side): from the sport's season list by position, never by label arithmetic (football jumps 1976/77 to 1993/94). A failed list load means no links, the page still renders |
| No games (T36) | A season with titles and no games (none in the committed slice): the shelf as usual, but no "0 משחקים רשמיים", no month span and no facts strip in the hero; under the "משחקים" bar the muted line "אין משחקים ידועים לעונה זו" in place of tabs and cards. A season with only unofficial games stays as before. It sits in the previous / next links like any season |
| Games list | Match cards in tabs by kind of competition; see "Season games list" |
| Squad | Between the hero and the games list; see "Season squad" |
| Not built | The shelf cards are not links; per-competition numbers, league table and the rest of the wiki page come later |

## Season games list (T31, D105)

`season-games` under the squad, "משחקים", official games only (D82); server-rendered. View-models: `lib/season/games.ts` (`seasonGamesModel`: a tab per kind, then its competitions) and `lib/season/game-card.ts` (`gameCardModel(game, sport)`: no season data, so other game lists can reuse it, D90).

| Topic | How |
|---|---|
| Title (T39, D110) | `SectionCard` `bar` with `fold`: a brand bar with a yellow edge at the start, `id="games-heading"`, that folds. The whole bar is a `<button aria-expanded>` inside the `<h2>` (the bar is `--bar-height` 36px; the button takes taps on `--touch-target` 44px through `::after`); a yellow plus when closed, a minus when open (silent, no motion with reduced motion; hidden in print and with `scripting: none`); closed, the count of all the tabs' games beside the title (`gamesCount`, "57 משחקים"). The server sends the bar's face as a `<span>` and the section open, the button replaces it at hydration (nothing jumps); closed content is one `hidden` wrapper and the `<section>` gets `data-closed`. Closing scrolls the pressed bar into view (`nearest`). The closed state and the open tab are kept for the visit (Back, forward), nothing else; both sections start open. No games at all: a plain bar, no sign |
| Tabs | ליגה, גביע, בינלאומי, יתר המסגרות (icon from `kind-icon.tsx`, and the word), only the kinds the season has, the first selected; one kind: no tab list. `Tabs` with `look="bar"`: tabs at every width, the icon above the word below 48rem and beside it from 48rem, the same in every tab. Scripts off: no tab list, every kind shows. Each kind's panel has a stable id (`games-cup`, from `lib/season/section-ids.ts`): loading the page with that `#` opens the tab; choosing a tab does not write it |
| Groups | An `<h3>` per competition, name in `<bdi>` and its count; shelf order, then the others by first game; cards by date |
| Grid | 2 a row below 48rem; from 48rem as many as fit at 12rem, never more than 5 |
| Card | The whole card links to the game (`links.game`): date in words, stage (empty keeps its line), a row per team with its score (`–` with none): home on top; Maccabi on top when neutral, radius or unknown (not written on the card). The winner's row is bold (a shoot-out winner too); a technical or penalties win has "(ט׳)" / "(בפנ׳)", muted, after the winner's name (`decidedBy`, `lib/labels.ts`). A team name stays on one line, cut with an ellipsis on its `<bdi>` (an English name keeps its beginning); bottom edge yellow for a Maccabi win, navy for a loss, grey for a draw or no result |
| Title badge (T35, D106) | `title` set: the trophy disc (`TrophyIcon` from `ui/trophy-icon.tsx`, shared with the title shelf, `aria-hidden`; yellow disc, navy glyph) right before Maccabi's name in Maccabi's row (the start of the row, on the right); no words on the card: `GAME_TITLE_LABEL` ("זכייה באליפות" for a league, else "זכייה בתואר") is `sr-only`, read once in the card's text (D119). Edge and bold winner still tell the result |
| Accessible name | No `aria-label`: the card's own text, then screen-reader text "3:2 ניצחון" (Maccabi first); a technical or penalties result is read in full ("1:1 הפסד בפנדלים"); with no score "תוצאה לא ידועה" |

## Season squad (T30, D82, D103, D104)

`squad-section` under the season hero, "סגל וצוות מקצועי", from `SeasonGames.squad` (`api.md`), official games only; server-rendered, the title bar folds (T39, as the games list's: `bar` with `fold`, now blue with the yellow edge, was a bare title; closed it shows `countText`, "43 שחקנים", the sum of the position counts, null with staff only: then the bar folds with no count). Position rows do not fold. The view-model `lib/season/squad.ts` decides everything once (a player is a card or in the few-games line, never both; the legend is made from the cards).

| Topic | How |
|---|---|
| Card | One markup at every width: two lines, the number a box on the top corner, digits 1rem, weight 500, yellow on the blue (the top scorer's box and goals pill: brand blue on yellow) (none when unknown, never "לא ידוע"; 0 is real in basketball), "46 משחקים · 17 שערים" / "נקודות", goalkeepers "16 רשתות נקיות"; a zero is left out, one is in words ("שער אחד"). Only words and coach dates have two forms (`words.tsx`, spans hidden per width: "46 מש׳", "ללא ספיגה", "07.2021") |
| Rows | A row per position with its count (football 4, basketball 3, volleyball 5, then "ללא עמדה"; no positions at all: one row, "שחקנים"); players never in a game show "לא שיחק". From 48rem the position name sits at the side and the grid is `repeat(auto-fill, minmax(max(214px, (100% - 42px) / 4), 1fr))` (two to four cards a row); below it always two. No container query: the section fills the column (D80) |
| Few games | Two or more players of a position with up to 3 games, beside others with more: one line under the cards, "עד 3 משחקים: 35 אוראל באייה, 26 רונן חנציס (שער אחד)"; the top scorer keeps a card |
| Icons | Captain, home player, naturalized, foreign: yellow on a blue disc, from the profile; the legend (16px under the cards) lists only what the season shows, and the yellow top scorer ("מלך השערים" / "מלך הסלים" / "מלך הנקודות", `--color-border-top-scorer`). Never the only sign: screen readers get the icon names, the title and "משחקים" for "מש׳" |
| Staff card | "הצוות המקצועי" (title hidden on phones): a row per head coach in date order (silhouette, "מאמן · 22.07.2021 עד 25.10.2021", the record; no draws in basketball and volleyball), other roles as a label and names. Three forms from 48rem: one coach alone (larger silhouette, text beside it, name 18px; names 16px otherwise); several coaches side by side (`auto-fit` columns of 320px); one coach and roles (the roles in columns of 140px under him). No photos yet: silhouettes (owner) |
| Missing data | No lineups: the staff card only; no coach or staff: no staff card; neither: no section. Goals unknown all season: games only, no top scorer. Lineups missing or short (`lineups_partial`): a muted line, "לפי ההרכבים הידועים" |

## Player page (T29, D113–D116)

`/players/<id>`, one template for the three sports, official games only; from `GET /api/players/{id}` (`api.md`), one request. A malformed ID or a person with no page is a 404. The title is the player's name; `israelToday()` is called once in the page and passed down (D116). Names in the season squad and the boxscores lead here (links on since 2026-12-24, the owner's choice, before T32): `NameLink` (squad cards, few-games line, lineups, bench, stat tables, "לא שיחקו"; not the timeline's labels, not coaches); a person with no page stays plain text. Until T32 a page counts only the nine seasons we hold.

| Part | How |
|---|---|
| Hero | Blue band with the sport's court art; breadcrumb "כדורגל › כל השחקנים" (both "(בקרוב)"); "7 עונות במכבי"; the yellow box is the number of appearances (never the shirt number), the name is the `<h1>`, the foreign name under it; the icons right after the name (captain, home player, naturalized, foreign, each with a name; `PlayerIcons`). A strip of five facts (phones three and two): football goals, goals a game, assists; basketball and volleyball points, a game, assists / best game; then wins "195 (63%)" and titles. Goalkeepers: clean sheets instead of goals |
| Details | Position, birth date "25 ביולי 1987 (39)", birthplace, height "1.80 מ׳", stronger foot (football), shirt numbers (most worn first). A missing detail has no line, never "לא ידוע". No age when a death date is known or the age is over 100; a year-only birth shows the year. Periods: one is text, several are pills "10.2009 – 04.2013", the last "– היום" when `current`. A panel in the hero from 48rem, a white card under it on phones (both in the HTML, CSS shows one); between 768 and about 1100px it drops under the name |
| Titles | A white card "10 תארים": a row per `TitleGroup` with its trophy, count and seasons. Beside the table from about 1040px (container query), above it before; on phones a card of its own. No titles: no card, the table takes the width |
| Career | One plain blue bar "קריירה במכבי" (no fold, no table of contents). Pill `Tabs` with ids (so Back keeps the open view): by season (open first), by competition kind, by opponent. All three views are in the HTML with their own `<h3>`, shown with scripting off |
| Columns | Football: games, starts, goals, penalties, a game, assists, yellows, reds, wins, draws, losses; basketball: games, points, a game, 2 / 3 / free throws (made / tried, `ltr`), rebounds, assists, steals, wins, losses; volleyball: games, points, a game, best, 10+, wins, losses; goalkeepers: clean sheets for goals, no penalties and no per game. Goals / points bold; every short heading has its full name |
| By season | Newest first; a plus / minus button named with its season, the season (a link), a captain icon and a trophy per title; the button opens tinted rows, one per competition; the newest starts open, several can be open; without JavaScript every row shows. Several periods: a grey subtotal row above each, "תקופה שנייה 2022–2025" |
| By competition, by opponent | A row per kind with its icon and its competitions tinted under it, always open; the 15 opponents with the most games, no total row, "15 היריבות עם הכי הרבה משחקים, מתוך 41" only when there are more; names are plain text until T19 |
| Table | `DataTable` with `tall` and `scrollKey`: the total row "סך הכול" stays; a line above on phones, "אפשר לגלול את הטבלה הצידה ולמטה"; at its end the page goes on. A legend of this player's icons and the trophy under it |
| Unknown numbers (D115) | "–" in a table, left out of the strip, never 0. A sum over the known games only carries `*` and "* בחלק מהמשחקים הניקוד לא ידוע, והסכום הוא של המשחקים הידועים בלבד."; a basketball row with a stat recorded in under half its games shows "–", with one line under the table when `partial` ("קליעות, ריבאונדים, אסיסטים וחטיפות לא נרשמו בכל המשחקים…"). No star on those rows: it would mark most since 1989 |

- **Why `tall` has 9px cell sides at every width:** the widest basketball table (13 columns) then fits 860px with its scrollbar, and none of the 78 longest careers overflows at 1280 with its rows open. In print there is no maximum height.
- **Back:** the open tab, the open seasons and the scroll place of the table are kept (`use-visit-state`, `ScrollRegion`); tried from a season row of the player's table, which T17 checks.
- **Checked in the browser, by hand** (T17 takes these over): the three canvas players (Zahavi 12974, Sharp 12037, Sokolov 969 on a whole-wiki copy) at 390 and 1280, no sideways page scroll at 320, 768 and 1024, keyboard, no JavaScript, axe, no red; a goalkeeper, a player with no profile, none with titles, one game, the 1930s. Open: the table's scroll on a real phone. Page weight: Sharp 25 KB gzip on the wire (368 KB raw), a season page 21 KB.
- **Known limit:** in development the first render of a big player page takes 3.5 to 5 s, which pushes the header's season lists past their 5 s limit; T18 settles it.

## Table of contents (T38, D107)

`components/ui/page-toc/` (`page-toc`, `toc-lines`, `toc-bar`, `use-page-toc.ts`, `icons`): `<PageToc parts>{sections}</PageToc>` wraps the page's server-rendered sections; a client block that is server-rendered too, so every link is in the HTML. It knows nothing about seasons; the season page only for now (the game page: owner, 2026-12-23).

| Topic | How |
|---|---|
| Types, rules | `lib/page-toc.ts`: `TocPart { id, label, short, entries }`, `TocEntry { id, label, count, landing? }` (`landing`: the heading to scroll to when it is not `id`; a games tab is `id: "games-cup"`, `landing: "games-heading"`); `markedEntry` (the last heading above `markLine`, max(120px, 25% of the window); at the top the first, at the end the last), `atPageEnd` (needs `scrollY > 0`: with both sections closed a tall window does not scroll, and the first place is marked), `holdReleased`, `partOf` (also finds a part by its own id), `placesOf(parts, closed)` (a closed part, T39, is one place: itself) |
| The season's list | `lib/season/toc.ts` `seasonToc(squad, kinds)` from the finished `squadModel` and `seasonGamesModel`, so names and counts cannot drift: "צוות מקצועי" (`TOC_STAFF_LABEL`), each position row, then the kind tabs (one kind: "משחקים" alone). `null` unless both parts and at least 3 places (`MIN_TOC_PLACES`): then the page renders without the block |
| Ids | `lib/season/section-ids.ts`, read by the sections and the list; `Tabs` gets `kindPanelId` as each tab's `id` |
| Designs | One `<nav aria-label="תוכן עניינים">` with both lists; CSS shows one. **Lines:** from 80rem with `(hover: hover) and (pointer: fine)`, in the page's free margin; the name pill from 96rem, names on hover or focus below. **Bar:** everywhere else, sticky at the top once past the hero (zero height before), the section and part, its height is `--toc-bar-height` (48px), under the slim header; no line of its own: the reader's progress is the header's yellow line (`--page-read`, set on the header by `use-page-toc.ts`, yellow on navy) while the bar is stuck, a list in `<details>` per part; the groups open are fixed when the list opens (the current part), then changed only by the reader, so a group never folds under the keyboard's focus. From 96rem the marked name hangs over the gap and does not widen the lines, and a marked part keeps its 30px line. The two widths are `--viewport-margin` / `--viewport-margin-wide` (D107) |
| Mark | One passive scroll listener and resize, read in one `requestAnimationFrame`, at most 8 heading tops; exactly one entry marked. The open games tab is read from its panel's `hidden`, and a folded part from `data-closed` on its `<section>` (MutationObserver), never from scrolling; a closed part is one place, its bar, marked itself (never an entry inside it), and a held mark inside it drops. After a click the mark is held until the reader scrolls (150ms of rest, or a wheel / touch move) |
| Click | A plain `<a href="#id">`; the address is never written by a click, so Back keeps the place by itself. An entry of a closed section clicks that section's own button first (so the jump measures the open page). A games entry clicks its tab, then scrolls to the "משחקים" heading (instant with reduced motion). A modified click is left alone. "לראש העמוד" is `href="#top"` |
| Links | Headings land natively; a games link's panel is hidden, so at load (navigation type `navigate` only) the block scrolls to it, once per visit (`useVisitState`), and `Tabs` opens its tab (`lib/hash.ts` `hashId`: decoded, `null` for a bad `#`). Back from a game keeps the open tab (T39). A games link pasted into the page already open does nothing until a reload |
| Last part | `.wrap > :last-child` is at least `100lvh + --space-2` high (reset in print), so a jump to a short last part (גביע, יתר המסגרות, the last position rows) lands with its heading at the top; the cost is empty background under a short tab, on laptops too. No minimum height when the last part is closed (`:has([data-closed])`): only its bar |
| Clearance | `--z-toc` (10, under the header 40 and the drawer 50), `--toc-bar-height` in `tokens/shell.css`, `--header-stuck` in `site-header.module.css`; the bar sticks at `--header-stuck`; `scroll-padding-block-start` on the root (it includes `--header-stuck`) covers jumps, native links and Tab focus |
| Without JavaScript | Links work, every kind of games shows; no mark. Bar: stands under the hero, reads "תוכן עניינים", no progress (`@media (scripting: none)`). Print: hidden |
| Tests | `lib/page-toc.test.ts`, `lib/season/toc.test.ts`, `lib/hash.test.ts`, `ui/tabs.test.ts`, `ui/section-card.test.ts`, `ui/section-fold.test.ts`, `ui/use-visit-state.test.ts`, render tests (`toc-render.test.ts`, `season-toc-render.test.ts`: every `href` meets one id, one `nav`), the yellow-on-brand pair in `contrast.test.ts`. Smoke: football 2021/22 has the `nav`, `href="#games-cup"` and `id="games-cup"` |

## The gate and the error pages (T36, D108)

| Topic | How |
|---|---|
| Gate | `src/proxy.ts` runs before every page and asks `apiState()` (`/api/health`, 2 s). `ok` passes the request on. Otherwise it rewrites to `/unavailable` with status 503, `Retry-After: 60` and the request header `x-site-unavailable: down` or `contract`; it deletes an incoming header first, so only the proxy can raise the page. It covers the whole site, home included |
| Matcher | Every address except `/api/`, `/_next/` and a last segment ending in an extension that `public/` or Next's metadata files serve (`svg`, `png`, `ico`, `css`, `js`, `webmanifest`, `woff2`, ...). Any other dot is a page address, so it gets the 503 too |
| Contract | `contract` when health answers `ok` with an `openapi_sha256` other than `OPENAPI_SHA256`; any difference counts. The server log names both hashes and the fix |
| `/unavailable` | `unavailable/page.tsx`: a 404 without the header; with it the shared `components/ui/unavailable.tsx`: title and `<h1>` "העמוד לא זמין כרגע", "יש תקלה זמנית באתר. נסו שוב בעוד כמה דקות.", and "לנסות שוב", a plain `<a href="">` (reloads the same address, no script). `layout.tsx` skips the three season lists when the header is there, so a hung API adds no second timeout; the menu has no seasons. In development only, one more line says why: the API is not answering, or it is another version (restart `pnpm dev`; after a schema change `uv run mp-api openapi`, then `pnpm api:types`) |
| Errors | `error.tsx` and `global-error.tsx` (its own `<html lang="he" dir="rtl">`) render the same block when one endpoint fails while health is fine. That answers 500 and shows nothing until scripts run (accepted: rare, and rendering it as a normal page would answer 200) |
| Why a proxy | A page cannot answer 503: `error.tsx` gives 500 and an empty shell, and only 401 / 403 / 404 have a fallback (D108). A click inside the site while the API is down lands on the same 503 page |
| Cost | One local health call per page view and per link prefetch (three for a season page). T18 revisits it: a cached page should be served while the API is down, with `data_version` as the key |
| Timeouts | Client 5 s per call, body included (a slow body is an `ApiError`); gate 2 s. A hung season page can wait up to 10 s (two calls) before `error.tsx` |
| Tests | `health.test.ts`, `gate.test.ts`, `proxy.test.ts`, `unavailable.test.ts`, the client's timeout cases in `client.test.ts`. The 503 cases (stopped, hung, wrong contract, scripts off, a click while down) were tried by hand on a production build; T17 takes them over |

## Site shell (T06, D71, D73)

A header only (sticky, below): the footer was removed before review and returns in T16 (its approved code and restore steps are in `tasks/T06-site-shell.md`). One header DOM serves both layouts (CSS grid, one media query).

| Topic | How |
|---|---|
| Menu | Defined only in `lib/nav.ts`; it drives the desktop panels and the phone drawer. An entry with `href: null` is a page not built yet: grey text with a screen-reader "(בקרוב)", never an `<a>`. **To mark a page built, set its `href`** from `routes.links` (`MenuLink` wraps `MaybeLink`) |
| Seasons in the menu | Each sport's column lists its 4 latest seasons (newest first) as links, then a grey "כל העונות" (T09). `app/layout.tsx` is `async`: it calls `connection()` first, outside any try (else `next build` prerenders and bakes in the grey-only menu), then `loadSeasonList` for the three sports in parallel; a failed load leaves only "כל העונות". Every page renders per request (caching: T18) |
| Desktop line | `--header-line` (4px, `tokens/shell.css`): a permanent yellow line under the desktop menu row, an open panel starts right under it; the active category is shown by its yellow words only (D119). The phone header has it only when slim |
| Sticky header (D120) | `header-frame.tsx` renders the `<header>` with `data-slim` (scrolled past 48px), `data-up` (the reader scrolled up 40px; down again after 8px; never on a jump by a `#` link or focus) and `data-read-line`; the rules are in `lib/header-scroll.ts`. The header keeps its full room in the page, so nothing moves. `--header-stuck` on the root is how much of it stays: 54px phone, 56px desktop, the full 132px while `data-up`; 0 without scripts (the header then scrolls away). Read by the root's `scroll-padding`, the contents bar and lines |
| Slim header | Brand blue with the 4px yellow line. **Phone:** chips, symbol and site name go; the logo, search and menu stay; the menu opens in place (no scroll to the top) and the full header shows while it is open. **Desktop:** row 1 (chips, search) scrolls away, the menu row stays with a small symbol; scrolling up a bit brings the whole header back. Unbuilt menu entries use `--color-fg-inverse-muted` on the blue (`contrast.test.ts`) |
| Menus | Native `<details name="site-nav">`, enhanced by `site-nav.tsx` (Escape, outside click, phone drawer, focus, scroll lock, current section). Desktop, a panel open: the page behind is dimmed and blurred and does not scroll (wheel, touch and scroll keys are held; the scrollbar stays so nothing shifts, and pressing it closes the panel; a panel taller than a low window scrolls itself) |
| Breakpoint | `75rem`: desktop at or above, phone layout (drawer) below, tablets included. It appears in `site-header.module.css`, `site-nav.module.css` and `DESKTOP_QUERY` in `site-nav.tsx`; `breakpoint.test.ts` fails if they differ. Re-measure if the font or menu labels change |
| No JavaScript | Desktop `<details>` still work; on phone `@media (scripting: none)` hides the menu button and shows the nav inline; every link stays reachable |
| Chips, search | Sport chips are a static placeholder: plain text, not clickable or focusable, hidden from screen readers (`aria-hidden`); the filter task makes them work and designs them. On phones they are small 28px pills in a 42px navy row (icons dropped under 368px); on desktop, 44px chips with a tick box (`--chip-*` variables set in `site-header.module.css`); search is disabled ("החיפוש יהיה זמין בקרוב") |
| Font | Assistant everywhere (D73), loaded in `src/app/font.ts`. An emphasis font for the shell comes later. `pnpm build` needs network access to Google Fonts (`next/font/google`) |
| Symbol | `public/maccabi-symbol.svg`: the owner's symbol without the "ת א" letters, simplified by hand (two paths: the yellow star and the blue figure, 1-decimal coordinates, ~0.8 KB). Shown in a plain `<img alt="">` (D21) in a fixed box, 124px desktop / 74px phone: the star's yellow edge melts into the yellow disc, so the box is larger than the blue part needs |

`pnpm smoke` checks that the `/api` rewrite reaches FastAPI, that `/` and `/nope` (404)
carry the skip link, header, home link name, nav and the symbol file, and that a game page
has its breadcrumb, its next link and its season link, with three 404s (another sport's ID,
a malformed ID, an unknown ID). The season page: football 1976/77 has the shelf (`הישגי העונה`),
`עונות סמוכות`, the games list (its title, a competition heading, a game link) and the link to 1993/94; 1993/94 has no `גביע לייבו`; three 404s (unknown season,
malformed slug, another sport's season); `/` has the latest seasons in its menu. No `href="#"`
anywhere.

## Page check (D118)

`node scripts/page-check.mjs --out=C:/tmp/shots home players/12 football/seasons/2021-22`
opens each page in the installed Chrome or Edge (`CHROME_PATH` for another) at each width and
prints `ok` or `FAIL` with the reasons; 16 checks take about 13 s on a production build.

- Checks: HTTP status (`--status=404`), errors in the page, sideways scroll and the widest
  element, one `h1`, repeated ids, and links, buttons, fields and pictures with no name. Not a
  full accessibility audit: axe comes with T17.
- `--widths=390,1280` (default; under 768 it acts as a phone), `--scale=1`, `--out` for
  full-page pictures. `WEB_URL` names the site: `localhost`, not `127.0.0.1`, where `next dev`
  blocks its own scripts.
- Page paths go without the first slash (Git Bash turns `/x` into a Windows path); `home` is `/`.
- For anything else (clicks, keys, no JavaScript) import `openBrowser` from
  `scripts/browser.mjs`: `tab.go`, `tab.ev`, `tab.shot`, and `tab.call` for any DevTools command.

## Dev loop (T10, D84)

`pnpm dev` from the repo root (a root `package.json` with only the script; not a workspace, no
install there) runs `scripts/dev-loop.mjs`: `uv run mp-api serve` and `next dev`, output
prefixed `[api]` / `[web]`, one `ready` line with both URLs and the 8-hex data and contract
hashes, Ctrl+C stops both process trees.

| Option | Does |
|---|---|
| `--api-port N` / `--web-port N` | Default 8000 / 3000; `API_INTERNAL_URL` follows the API port |
| `--low-memory` | `next build` (no API running) then `next start`, instead of `next dev` |
| `--then <script>` | Low-memory, then runs `pnpm run <script>` in `frontend/` (e.g. `smoke`) with `WEB_URL`, stops both, exits with its code |

- A held port stops the start (exit 1) and names what holds it: current API, stale API (other
  data, other contract, or pre-T10 health), MaccabiPedia web, or a foreign program, with the PID
  command. It never reuses or kills a server it did not start.
- Its own fresh API reporting another identity only warns (`openapi.json` out of date: run
  `uv run mp-api openapi`, then `pnpm api:types`).
- A child that dies stops the other; exit 1 with its output shown.
- Low-memory and `--then` build with Google Fonts (D73): they fail offline.
- Ctrl+C was checked with Ctrl+Break on Windows; a hard kill of the loop (no cleanup) can leave
  servers, and the next run names the held ports.

## Rules

- Server components call FastAPI at `API_INTERNAL_URL` (default `http://127.0.0.1:8000`; use
  `127.0.0.1`, not `localhost`, on Windows) through the one `no-store` client (D68); `/api/*`
  on the Next server is rewritten there. The build bakes `API_INTERNAL_URL` into that rewrite
  while pages read it at run time: set the same value for both.
- The coding rules (param validation, dates, score order, logical CSS, class names) are in
  `conventions.md`. Example of the score order: an away win 2:1 shows the opponent's "1" on
  the start side of the game hero and Maccabi's yellow "2" on the end side.
- Under `pnpm dev`, open `http://localhost:<port>`, not `127.0.0.1` (hydration fails there, so the menus do nothing).

## Known limits

- Back to a season opened by a `#` link lands on that section when it is showing, not on the card (the browser does it; older than T39). Tried fix: `history.replaceState` without the `#` when an internal link is followed, at the cost that a reload loses the tab.
- The kept fold and tab state rests on `useRouter().bfcacheId`, which Next calls a last resort (D110): recheck on upgrades and if T18 turns on `cacheComponents`.

- One API endpoint failing while health is fine shows `error.tsx`: status 500, Hebrew with scripts and blank without (D108).
- `notFound()` from a page returns 404 + `noindex` with Next's error shell; the Hebrew UI is
  client-rendered. Planned fix with caching: D68 (matters now that the game page exists).
- pnpm prints "1 peer dependency has issues: typescript" (`openapi-typescript` wants TS 5): expected.
