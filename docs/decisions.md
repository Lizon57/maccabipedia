# New MaccabiPedia — decision log

Every decision: what, why, and what was rejected. Details live in the doc a row names
(`stack.md`, `games.md`, `data-pipeline.md`, `api.md`, `frontend.md`, `schema/`). A change
gets a new row; the row it supersedes shrinks to a pointer. R# are notes from the tech-lead
review of `stack.md` (2026-11-07).

D1–D47 were made on the `oren-playground` branch of the wiki bot repository (commits
`5c16bf8`, `e0e7ac8`), whose code was not carried over (D52). D32–D35 and D41–D47 apply
again when that part is rebuilt here, unless a newer row says otherwise.

## Decided

| ID | Decision | Why | Rejected |
|---|---|---|---|
| D1 | Rebuild the site from scratch, replacing MediaWiki | 0.6–3.4 s renders, no caching, wiki-shaped editing, old PHP / MariaDB | Tuning the wiki |
| D2 | **Next.js** (App Router) + TypeScript, pnpm | Far more JS than today: shared state, persistent layouts | Astro |
| D3 | Keep Next thin: no DB access, no auth logic; major version and caching mode recorded | Big, fast-moving dependency (R5) | — |
| D4 | **Plain CSS** + CSS Modules + design tokens, RTL by logical properties | Native CSS covers Sass; no runtime | Sass, styled-components, Tailwind |
| D5 | `/styleguide` page + Playwright screenshots | Storybook breaks the dependency policy (R10) | Storybook |
| D6 | **Python + FastAPI** back end | The bots, `maccabistats` and data rules are Python | Node |
| D7 | **PostgreSQL 18**, self-hosted in Compose | Relational data, FTS and pgvector in one place (R19) | MongoDB; managed Postgres |
| D8 | Normalised source tables, precomputed read side (materialized views) | Facts once; pages stay instant | Fewer, wider tables |
| D9 | Our own CMS (config engine) | Few dependencies; Python owns the schema | Payload CMS |
| D10 | Portals defined by config (list, detail, edit generated), with escape hatches | Fast to add portals, control kept in Git | Hand-built portals; free-form layout |
| D11 | Block content in our own validated format; Tiptap is only the editor | No lock-in, no stored XSS (R14) | Raw Tiptap JSON |
| D12 | REST + OpenAPI; `openapi.json` and TS types committed, drift checked | Cacheable, no extra dependency (R15) | GraphQL; types generated at build |
| D13 | Tests: pytest, Vitest, Playwright (+ axe) | Already known, WebKit, free parallel runs | Cypress |
| D14 | Minimal-dependency policy (`stack.md`) | Lesson from MediaWiki | — |
| D15 | **One big launch**: every sport, portal and old URL on day one | Owner's choice | Portal-by-portal rollout |
| D16 | Every old URL keeps working (200 or one 301) | Google traffic | — |
| D17 | Categories: hand-assigned → tags; data-derived → list pages; maintenance → admin reports | 18.8k categories do three jobs | One generic category system |
| D18 | Docker Compose on Hetzner; Cloudflare CDN/DNS; R2; GitHub Actions + GHCR | Cheap, one server is plenty | Kubernetes, Redis, a queue service |
| D19 | A `worker` container with a Postgres job queue | Outbox, refresh, purge, thumbnails need a runner (R2) | A separate queue service |
| D20 | Cloudflare caches HTML; the worker purges by tag (or URL list); short TTL as a safety net | `revalidateTag` never clears Cloudflare (R1) | Short TTL only |
| D21 | Images pre-generated with Pillow, served from R2; old image URLs 301 | 18k files, Google Images traffic (R3) | `next/image` on the VPS |
| D22 | Auth in FastAPI: Postgres sessions, magic link via Resend, hashed bot tokens | A handful of editors; no passwords (R6) | Passwords; SES |
| D23 | Chatbot: Claude + tools + full-text search, no vectors at launch, not launch-blocking, hard spend cap | Cost has no ceiling otherwise (R4) | Vectors at launch |
| D24 | Launch: DNS on Cloudflare weeks early; 48 h rollback with an edits export; staging behind Access + noindex | Launch day becomes an origin switch (R8) | Nameserver change on launch day |
| D25 | Monitoring: JSON logs, Sentry free tier, uptime → Telegram, `pg_stat_statements` | Nothing was planned (R12) | GlitchTip |
| D26 | Rate limits: Cloudflare rules for chat/login, Postgres counters for quotas | No Redis (R13) | In-process limits |
| D27 | Repository stays **public** | Free CI; the data is public anyway (R20) | Private |
| D28 | R7, R9, R16–R18, R21–R23 adopted as written (URLs, Hebrew search, lint, accessibility, JS budgets, local dev, RTL, deploys) | Technical, no owner trade-off | — |
| D29 | Superseded by D48 (the app was on the `oren-playground` branch) | — | — |
| D30 | Superseded by D48 (orphan branch layout) | — | — |
| D31 | Versions at project start, pinned exactly (`stack.md`); **TypeScript 6**, not 7 (Next's type check needs the classic API). Next and pnpm versions superseded by D67 | Latest stable | TypeScript 7 |
| D32 | Locally, Next rewrites `/api/*` to FastAPI; Caddy only on servers | Same URLs everywhere, nothing extra to run | Caddy in local Docker |
| D33 | Synchronous DB access (psycopg 3, SQLAlchemy sync) | Thread pool is plenty; async needs a special loop on Windows (R15) | Async SQLAlchemy |
| D34 | `httpx2`, not `httpx` | Starlette's test client moved to it | `httpx` |
| D35 | No pre-commit hook while sharing a repo; `pnpm check` by hand and in CI | Hooks are shared by every worktree | A shared hook |
| D36 | One person across sports: one `people` row (`schema/`) | Owner's choice (2026-11-09) | One row per sport |
| D37 | Opponent players are **name-only people** (`people.is_stub`), never auto-matched to Maccabi people | Owner wants them distinguishable; ~20k names, a few MB; identity, not space, is the cost | A free-text name only |
| D38 | Wiki history imported later; the schema is ready for it now | Owner's choice (2026-11-09) | Starting history fresh |
| D39 | Stages are a table; match day and leg typed columns on `games` (target schema; see D63 for now) | Owner's choice: no more free text | Free text |
| D40 | Handball stays a `sport` with content pages only, modelled when its data arrives | Not enough data today | Designing handball games now |
| D41 | Hand-written SQL migrations (Alembic runs them) are the one schema copy; a test checks models against tables | Partial indexes, views, enums, triggers can't be autogenerated | Autogenerate |
| D42 | One shared data package (models, `revisions.save`, queue, slugs, names); entity kinds by joined-table inheritance | API, worker and importers share the rules | Data code inside the API |
| D43 | **Every save goes through `revisions.save`**: version check, full snapshot revision, follow-up jobs; a save always bumps the version, even when only child rows changed | Every change has history; the read side never goes stale | Saving rows directly |
| D44 | Job queue: claim commits first, equal jobs collapse (`dedupe_key`), retries back off (30 s doubling, max 1 h) up to `max_attempts`, 15-minute lease; a retry colliding with a newer equal job is done as superseded | Writes during a refresh are never lost or blocked | Holding a row lock for the job |
| D45 | Name normalisation in one place: `canonical_text` (shown: entities decoded, every quote variant to ASCII, NFC, `_` as space) and `match_key` (lookups: also no quotes or niqqud, case-folded); an entity left after three decoding passes is refused | The wiki's quote traps handled once | Matching raw strings |
| D46 | DB tests on their own `maccabipedia_test`, built by the real migrations | Never touch dev data; migrations exercised every run | Rolled-back transactions only |
| D47 | ruff RUF001–003 off | Hebrew letters flagged as look-alikes | Per-line suppressions |
| D48 | The app lives in **its own repository**. Supersedes D29, D30; answers O4 | Owner's choice (2026-12-17): a fresh start | The orphan branch |
| D49 | Superseded by D54 (small bricks) | — | — |
| D50 | Start from data: a slice of the wiki's games as **static JSON**, loaded into Postgres later | Owner's choice: real data from day one, no DB to run yet | Postgres first |
| D51 | **No sync with the wiki for now**; exports are re-runnable snapshots keeping `_pageName` and `_pageID` | The sync is a project of its own | Syncing from the start |
| D52 | Only the docs carried over from `oren-playground`; `schema/` is the target, grown table by table | Start smaller and grow | Copying the skeleton and 39-table schema |
| D53 | First slice: basic game data, three seasons per sport (`data-pipeline.md`), 1976/77 in each | Most varied seasons across eras | The last three seasons |
| D54 | **Work runs as tasks through an agent team** (`CLAUDE.md`, Workflow; `roadmap.md`). Supersedes D49 | Control at each step, clear ownership | Bricks planned by one session |
| D55 | `backend/` is the one Python project (pipeline + API); `data/` holds the raw snapshot, ID registry and static JSON, committed | One source of truth; data rebuilds without the wiki | A separate pipeline project; ignored data |
| D56 | **Static JSON is table-shaped**: one file per table (a folder per sport, a file per season for games), references by ID, columns from `schema/` (`data-pipeline.md`) | Postgres becomes a load, not a redesign; small diffs | Page-shaped documents; one big file |
| D57 | **Stable IDs from a committed registry** (`data/ids.json`): one ID space for all kinds and sports (the future `entities.id`), never reused; merging points two keys at one ID | IDs survive re-exports, renames and Postgres; URLs can rely on them | Hash IDs; build-order IDs |
| D58 | **Game enums** are small integers, one encoding for every sport, null = none (`games.md`). Result and weekday are derived, never stored; the build checks the result against Cargo and fails on any unknown value | Owner's review + measurement (2026-12-17): nothing stored that can be computed | Text enums; stored result or weekday |
| D59 | **Slice entities:** a team / competition per (sport, stored name), a venue per name across sports; names from the Cargo lookups when one row matches. Grouping across renames waits (T11) | Build only what the slice needs (D52) | `CanonicalName` grouping now; redirects via `api.php` |
| D60 | **One structure for every sport**: same columns, model and rules where facts match; a field a sport lacks is null, never a different column | One API and one set of page components | Per-sport shapes |
| D61 | **Technical score:** a default per sport (football 3:0, basketball 20:0, volleyball 3:0) plus a per-game override for history; the played score only when known (`games.md`) | Today's rule as default, history as exceptions; measured on all 40 awarded games | Storing every awarded score; dated defaults |
| D62 | **Separate tables per sport** for games, teams, competitions; seasons and venues shared; cross-sport via a `UNION ALL` view | Owner's choice (2026-12-17) | One table with a `sport` column |
| D63 | **`fixture`** text (the wiki's `Leg`, as shown) replaces `stage_id`, `match_day` and `leg` for now | Show the stage as the wiki does; nothing needs more yet | A `match_day` int; stages table now |
| D64 | API dependencies: `fastapi`, `uvicorn` (no extras), `httpx2` for tests; a Python release is pinned only once 3 days old | D6, D34; same rule as pnpm (`stack.md`) | `uvicorn[standard]`; same-day releases |
| D65 | **Storage seam:** routes use only a page-shaped `Store` protocol; `StaticStore` now, `PostgresStore` later with the same contract tests (`api.md`) | Postgres without touching routes; one query per page (D8) | Routes reading files |
| D66 | **API conventions** (`api.md`): `/api` without a version until O3, English sport paths, lowercase enum strings, derived facts from `rules.py`, unknown values 404, season slug `1976-77` | Clean TS types; one source of rules | `/api/v1`; IDs or Hebrew in paths |
| D67 | **Front end in `frontend/`**, a standalone pnpm project (`frontend.md`); Next 16.5.2 and pnpm 12.29.0 supersede D31. Next 16.5.2 (security release) skips the 3-day age check for that version only; remove on upgrade | Mirrors `backend/`; a security fix beats the wait | Root workspace |
| D68 | **Next caching:** Cache Components off; API calls through one server-side `no-store` client; pages render per request; `next build` needs no API. Limit: `notFound()` gives Next's error shell (Hebrew 404 client-rendered); full-HTML 404s come with caching (D20): `generateStaticParams` + `dynamicParams = false`, Proxy for malformed shapes | D3; caching decided once with the infra | Data cache or ISR now; `loading.tsx` |
| D69 | TS types from `openapi.json` by `openapi-typescript` (dev only) into committed `schema.gen.ts`, drift-checked; our own small client | D12; a generator is too large to write | `openapi-fetch`; hand-written types |
| D70 | Superseded by D73 (a switchable font: Rubik, Heebo, Assistant) | — | — |
| D71 | **Site shell:** one menu definition (`lib/nav.ts`) for header and drawer; unbuilt pages are grey text, never `<a>`; native `<details>` menus work without JS; the symbol is one swappable file. Footer removed before review, back in T16 | One place to turn grey into a link; platform behaviour, not our code | React-state dropdowns; an `/api/nav` endpoint |
| D72 | **No season page until T07** (owner, 2026-12-20): T05's provisional route and the code only it used (API client, formatting, labels, `shell-data.ts`) removed; the menu's season columns are a grey "כל העונות". T08 restores what it needs from commit `0060e67` (D76) | No undesigned page, no unused code waiting | Keeping the helpers; grey season names |
| D73 | **Site font: Assistant only** (owner, 2026-12-20), via `next/font/google` in `src/app/font.ts` as `--font-site`; the main font for site content. An emphasis font for the shell is a later decision. `pnpm build` needs Google Fonts. Supersedes D70 | Chosen after trying the three; no switch code kept waiting | Keeping the one-line switch |
| D74 | **URL table** (`frontend/src/lib/routes.ts`): every page type, built or reserved, short paths with the sport first; `paths` always gives the path, `links` gives `null` while `BUILT[kind]` is false (muted "(בקרוב)" text). Flipping one flag is the only change when a page lands | One place for every URL (T14 redirects reuse it); D71's unbuilt-page rule for the whole site | URLs built inline in pages |
| D75 | **Content design system:** content tokens (type, space, radius, navy shades, result style) in `tokens.css`; shared blocks in `components/ui/`, page-only ones in `components/<page>/`; pages are full-bleed and use `PageColumn` for the 1200px column | T07 and later pages build on T08's pieces, not beside them | Per-page CSS; a column in `<main>` |
| D76 | **T08 before T07** (owner, 2026-12-20): the game page brings the shared front-end pieces (API client and `routes.ts` restored or created, URL table, tokens, `components/ui/`); T07 reuses them. Completes D72's restore | The owner wanted the game page first | T07 first |
| D77 | **No red in the UI** (owner, 2026-12-20): win, draw and loss are told in words with neutral styling; the winner's score box is yellow, the other outlined. No result colours exist, and `styles/no-red.test.ts` fails on any red hue or named red in `.css` / `.tsx` | A rule that holds for every later task | Red / green results; a convention without a test |
| D78 | **No opponent symbols** (owner, 2026-12-20): team names only; the Maccabi symbol appears only in the header disc | Opponent logos will never be uploaded | Crests per team |
| D79 | **Game hero A3** (owner, 2026-12-20): navy band; home on the start side; scores follow the team sides in the hero, Maccabi first everywhere else; breadcrumb and competition line on the start side, clear of the centred disc; no note for awarded games (the data does not say whether they were played); no season link on the page. No host / guest labels under the names (owner: the start side is usually home; home / away stays in the "סוג משחק" fact). On phones the names sit above the score; name size follows its column (`cqi` clamp), breaks after "/", `overflow-wrap: break-word` last | Chosen after three mockup rounds; the 320px check split "מדרי / ד" with names beside the score | Names beside the score on phones; a letter-count rule; `anywhere` wrapping; "מארחת" / "אורחת" lines |
| D80 | **Content breakpoint 48rem** beside the shell's 75rem: content layout switches at 48rem; 75rem is only for the disc clearance | Tablets get desktop content with the phone header | One breakpoint |
| D81 | **Previous / next drawn twice, one shown per width** (owner's change at review): small links in the hero's top row from 48rem, a row of half cards under it below (two lines: direction, then opponent · date); the other copy is `display: none`, so focus follows the screen and the nav is announced once. They show direction, date and opponent only, so `GameLink` is unchanged (its result fields were added and reverted) | Moving one copy with CSS `order` would break tab order once opponents are links | One DOM with `order`; score and result in the links; three-line phone cards |
| D82 | **One season record, official games only** (tech lead, T07 plan, 2026-12-20; plan approved by the owner 2026-12-20): `Record` in `list_seasons` and `get_season_games` counts only games of official competitions (`is_official`, the wiki's `Competitions.Official`) and adds `clean_sheets` (shown opponent score 0, as the wiki's `ResultOpponent = 0`, so an awarded 3:0 win counts). Games lists stay complete; `CompetitionRef` carries `official` | The wiki's numbers everywhere (season page, T09's list); nothing shows an all-games record; one record cannot be picked wrong | A second `official_record` beside the all-games one; dropping unofficial games from the API |
| D83 | **Season titles from Cargo `*_Achievements`, ordered by a rank per competition** (tech lead, T07 plan, 2026-12-20; plan approved by the owner 2026-12-20): exported per season beside the games, kept as `<sport>/achievements.json` (`season_id, competition_id, result`, wiki page keys; key season + competition, `result` nullable unlike the design). **Official competitions only** (owner, 2026-12-20): `shelf.season_shelf` in `dataset/shelf.py`, the one place, keeps entries whose competition `is_official` (the same flag as the games and D82's record); unofficial entries (e.g. football 1993/94 `גביע לייבו^זכיה`) stay in the static data but are never shown or counted. Order: `competitions.shelf_rank` (new column) from one `SHELF_ORDER` table in the same file, the agreed importance groups (§8b), official competitions only; measured on all 226 season pages with `\|הישגים=`, it reproduces each page's written order of official entries. Won = result exactly `זכיה` (the only won word on the wiki); a title-like variant stops the build; empty / `לא ידוע` = null. League (shown `אליפות`) = the wiki's `League` flag (`is_league`). An entry whose competition has no unique lookup row (official and league flags unknown; never guessed), an unranked official competition, a ranked unofficial one, a duplicate or an unknown season stops the build (T12) | Structured, on the existing export / cache / check path with sync keys (D51); order is a fact of the competition; one filter shared by every store; Cargo row order differs from the page on volleyball 1991/92 | Parsing `\|הישגים=` from wikitext; Cargo row order; order by date; a league flag of our own; dropping unofficial entries in the build; treating a missing lookup row as unofficial |

## Open

| ID | Question | Options / note |
|---|---|---|
| O1 | Where do collection definitions live? | Python (Pydantic, generating tables, API and TS types) or TypeScript (nearer the pages) |
| O3 | Public read API | Open with a rate limit, or a free API key |
| O5 | Chatbot production model | Measured on the eval set before the chatbot launches |
| O6 | Embeddings vendor | After launch, when vectors are added |
