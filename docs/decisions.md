# New MaccabiPedia — decision log

Every decision made during planning, with the reason. A change to a decided item gets a
new row that supersedes the old one; rows are never edited away.
Review notes (R#) refer to the tech-lead review of `stack.md`, 2026-11-07.

D1–D47 were made on the `oren-playground` branch of the wiki bot repository, where the
first skeleton and data layer were built (its commits `5c16bf8`, `e0e7ac8`). That code was
not carried over (D52). D32–D35 and D41–D47 describe how it was built; they apply again
when the same part is rebuilt here, unless a new row says otherwise.

## Decided

| ID | Decision | Why | Rejected |
|---|---|---|---|
| D1 | Rebuild the site from scratch, replacing MediaWiki | 0.6–3.4 s renders, no caching, wiki-shaped editing, old PHP 7.4 / MariaDB 10.0 | Tuning the wiki |
| D2 | **Next.js** (App Router) + TypeScript, Next's compiler, pnpm | Far more JS than today: shared state, persistent layouts, per-page refresh | Astro (chosen first, dropped when the JS plan grew) |
| D3 | Keep Next thin: no DB access, no auth logic, major version + caching mode recorded | Next is a big, fast-moving dependency (R5) | — |
| D4 | **Plain CSS** + CSS Modules + design tokens, RTL by logical properties | Native CSS covers what Sass did; no runtime, no build step | Sass/LESS, styled-components, Tailwind |
| D5 | `/styleguide` page + Playwright screenshots instead of Storybook | Storybook breaks the dependency policy (R10) | Storybook |
| D6 | **Python + FastAPI** back end | The bots, `maccabistats` and the data rules are Python | Node (Fastify/Hono) |
| D7 | **PostgreSQL 18**, self-hosted in Compose | Relational data, joins, FKs, JSONB, FTS + pgvector in one place (R19) | MongoDB; managed Postgres |
| D8 | Normalised source tables, precomputed read side (materialized views) | Facts once; pages stay instant | Fewer, wider tables |
| D9 | Build our own CMS (config engine), not Payload CMS | Few dependencies; Python owns the schema | Payload CMS |
| D10 | Portals defined by config (list, detail, edit generated), with escape hatches and a constrained block area | Fast to add portals, control kept in Git | Hand-building every portal; free-form Wix layout |
| D11 | Block content stored in our own validated format; Tiptap is only the editor | No lock-in, no XSS via stored editor JSON (R14) | Raw Tiptap JSON |
| D12 | REST + OpenAPI; `openapi.json` and TS types committed, CI checks drift | Cacheable, no extra dependency (R15) | GraphQL; types generated at build |
| D13 | Tests: pytest, Vitest, Playwright (+ axe) | Playwright already in the repo, WebKit, free parallel runs | Cypress |
| D14 | Minimal-dependency policy (see `stack.md`) | Lesson from MediaWiki | — |
| D15 | **One big launch**: every sport, portal and old URL on day one | Owner's choice | Portal-by-portal rollout |
| D16 | Every old URL keeps working (200 or one 301 hop) | Google traffic | — |
| D17 | Categories: hand-assigned → `tags`; data-derived → list pages; maintenance → admin reports | 18.8k categories do three different jobs | One generic category system |
| D18 | Docker Compose on Hetzner; Cloudflare CDN/DNS; R2; GitHub Actions + GHCR | Cheap, simple, one server is plenty | Kubernetes, Redis, a message queue |
| D19 | A `worker` container with a Postgres job queue | Outbox, view refresh, purge, thumbnails, sitemaps need a runner (R2) | A separate queue service |
| D20 | Cloudflare caches HTML; the worker purges by tag, or by the known URL list if tags aren't on our plan; short TTL as a safety net | `revalidateTag` alone never clears Cloudflare (R1) | Short TTL only |
| D21 | Images pre-generated with Pillow, served from R2; old image URLs 301 | 18k files, Google Images traffic (R3) | `next/image` on the VPS |
| D22 | Auth in FastAPI: Postgres sessions, magic link via **Resend**, hashed bot tokens, nullable email | A handful of human editors (`features.md` §1); no passwords to manage (R6) | Passwords; Amazon SES |
| D23 | Chatbot: Claude + tool use + full-text search; no vectors at launch; not launch-blocking; hard spend cap, rate limit, Turnstile | Cost has no ceiling otherwise (R4) | Vectors at launch |
| D24 | Launch: DNS on Cloudflare weeks early; 48 h rollback window with an export of edits; staging behind Cloudflare Access + noindex | Launch day becomes an origin switch (R8) | Nameserver change on launch day |
| D25 | Monitoring: JSON logs, Sentry free tier, uptime check → Telegram, `pg_stat_statements` | Nothing was planned (R12) | GlitchTip (self-hosted) |
| D26 | Rate limits: Cloudflare rules for chat/login, Postgres counters for per-user/token quotas | No Redis (R13) | In-process limits |
| D27 | Repository stays **public** | Free CI minutes; the data is public anyway (R20) | Private |
| D28 | The R7, R9, R16–R18, R21–R23 recommendations are adopted as written (URL normalisation, Hebrew search, lint tools, accessibility, JS budgets, local dev, RTL basics, zero-downtime deploys) | Technical, no trade-off for the owner | — |
| D29 | The new app is built on the `oren-playground` branch, not merged into `master` yet | Owner's choice (2026-11-09); answers O4 for now | A new repository |
| D30 | The branch is an orphan holding only the app, at its root | Owner's choice (2026-11-09): nothing unrelated in the playground. Merging later collides with `master`'s `README.md`/`docs/`, so at merge time the app moves into a subfolder or its own repo (O4) | A subfolder of the existing repo |
| D31 | Versions at project start: Node 24 LTS, Python 3.14, Next.js 16.4.5, React 19.3.1, **TypeScript 6.0.3**, PostgreSQL 18.6 + pgvector 0.8.7, pnpm 12.18.0 (Corepack), uv workspaces | Latest stable, pinned exactly (`stack.md`). TypeScript 7 (the native compiler) waits for its own upgrade PR: Next's build-time type check relies on the classic TypeScript API | TypeScript 7.0 |
| D32 | Locally, Next forwards `/api/*` to FastAPI (rewrite); Caddy does it only on the servers | No Caddy to run on a developer machine; URLs identical everywhere | Caddy in local Docker |
| D33 | Database access is synchronous (psycopg 3, later SQLAlchemy in sync mode) | FastAPI runs sync endpoints in a thread pool, plenty at our traffic; async psycopg needs a non-default event loop on Windows (R15: pick one) | Async SQLAlchemy |
| D34 | `httpx2` (not `httpx`) for the API client and tests | Starlette's test client deprecated `httpx` in favour of its successor | `httpx` |
| D35 | No pre-commit hook while the app lives in this repo; `pnpm check` is run by hand and in CI | Git hooks are shared by every worktree of the repo, so a hook here would also run on `master` | A shared hook |
| D36 | One person across sports: a football profile and a `כדורסל:` profile of the same human are one `people` row | Owner's choice (2026-11-09). How the person page looks is decided later; the database already has one person | One person row per sport |
| D37 | Opponent players are **name-only people** (`people.is_stub`): one per name per sport, no page, no URL, never matched to a Maccabi person automatically | Owner wants them distinguishable. Measured 2026-11-09: ~20k distinct names (football 11,902, basketball 5,958, volleyball 2,348) over ~108k opponent rows — a few MB. The cost is identity (namesakes, spelling variants), not space; wrong merges are fixed later by merging/splitting | A free-text name column only |
| D38 | MediaWiki history is imported later, not in the first build; the schema is ready for it now (`revisions.source`, `legacy_rev_id`, `legacy_text`; old authors as `users` with `legacy_name`) | Owner's choice (2026-11-09) | Starting history fresh |
| D39 | Stages are a table now (`competition_stages`); match day and leg are typed columns on `games` | Owner's choice (2026-11-09): no more free text. Match day and leg are numbers, so they need types, not a table | Free text |
| D40 | Handball stays a `sport` value with content pages only; its data model is shaped when handball data reaches the new site | Owner's choice (2026-11-09): not enough data today | Designing handball games now |
| D41 | Migrations are hand-written SQL (Alembic runs them); the reviewed draft became migration 0001, so `db/migrations/` is the one copy of the schema. Models only map onto it; a test fails when a model and its table disagree | Partial indexes, materialized views, enums and triggers can't be autogenerated; two copies would drift (M1, 2026-11-23) | Alembic autogenerate from the models |
| D42 | The data layer is one shared package, `packages/db` (`maccabipedia_db`): models, `revisions.save`, the job queue, the read side, slugs, name normalisation. Each entity kind extends `entities` by SQLAlchemy joined-table inheritance | The API, the worker and the importers need the same rules; inheritance is exactly the schema's "every page is an entity" rule | Data code inside `apps/api` |
| D43 | **Every save goes through `revisions.save`**: it checks the version (a stale save raises `EditConflict`), writes a full snapshot revision, and queues the follow-up jobs. A save always bumps the entity's version, even when only child rows (lineups, events) changed | One path means every change has history and the read side never goes stale | Saving rows directly |
| D44 | Job queue: claiming marks a job `running` and commits before the work; equal pending jobs collapse (`dedupe_key`); errors retry with backoff (30 s doubling, max 1 h) up to `max_attempts`; a `running` job older than a 15-minute lease is claimed again; a retry that collides with a newer equal job is marked done as superseded | A write during a refresh queues a new refresh instead of being lost or blocked; a dead worker never strands a job | Holding the row lock for the whole job |
| D45 | Name normalisation: `canonical_text` (stored, shown) decodes HTML entities, turns every quote variant (׳ ״ ’ ” `''`…) into ASCII `'` / `"`, NFC, `_` as space; `match_key` (lookups only) also drops quotes and niqqud and case-folds. An entity left after three decoding passes is refused | The old wiki's quote traps (edge cases §1) are handled in exactly one place | Matching raw strings |
| D46 | Tests that need the database run on their own `maccabipedia_test`, built by the real migrations, emptied after every test | Tests never touch development data, and the migrations are exercised on every run | Rolled-back transactions only (they can't test commits, NOTIFY or the queue) |
| D47 | ruff's "ambiguous unicode" rules (RUF001–003) are off | They flag Hebrew letters as look-alikes of Latin ones: always false in a Hebrew project | Per-line suppressions |
| D48 | The app lives in **its own repository** (`maccabipedia oren` locally; GitHub remote set up later). Supersedes D29 and D30, answers O4 | Owner's choice (2026-12-17): a fresh start, separate from the wiki bot repo | The `oren-playground` orphan branch |
| D49 | **Build in small bricks** (`bricks.md`), each reviewed and committed before the next. Replaces the milestone order of `dev-roadmap.md`; the plan, stack and launch model stay | Owner's choice (2026-12-17): more control over each step | Milestones M0–M19 in order |
| D50 | Start from data: a slice of the wiki's games, exported from Cargo, stored and hosted as **static JSON**; loaded into Postgres later | Owner's choice (2026-12-17): real data to build against from day one, no database to run yet | Postgres first |
| D51 | **No sync with the wiki for now.** Exports are snapshots that can be re-run; every record keeps the wiki's `_pageName` and `_pageID` so a later sync can match it | Owner's choice (2026-12-17): the sync is a large project of its own | Syncing from the start |
| D52 | Only the docs are carried over from `oren-playground`; its M0/M1 code is not. The schema there is the target, grown table by table | Owner's choice (2026-12-17): start smaller and grow | Copying the skeleton and the 39-table schema |
| D53 | First slice: basic game data only, three seasons per sport — football 1976/77, 1993/94, 2021/22; basketball 1976/77, 2011/12, 2025/26; volleyball 1976/77, 1997/98, 2022/23 | Most varied seasons (competitions, home/away/neutral, venues, opponents) across eras; 1976/77 in every sport, as the owner asked for basketball | The last three seasons |
| D54 | **Work runs as tasks through an agent team** (`CLAUDE.md`, Workflow): a roadmap of 10 open tasks (`roadmap.md`); the user picks one; owner (product manager or tech lead) writes it, tech lead plans it, the user approves the plan, two juniors build, code review, tech lead and owner approve, docs updated, the user commits. Supersedes the bricks of D49 (`bricks.md` became `data-slice.md`; the old `roadmap.md` became `launch-phases.md`) | Owner's choice (2026-12-17): control at each step, clear ownership | Bricks planned by one session |

## Open

| ID | Question | Options / note |
|---|---|---|
| O1 | Where do collection definitions live? | **Python (Pydantic)** — the back end generates tables/API/validation, TS gets generated types — or **TypeScript** — nearer the pages. Both were suggested during planning; pick one. |
| O3 | Public read API | Open with a rate limit, or a free API key |
| O5 | Chatbot production model | Measured on the eval set before launch of the chatbot |
| O6 | Embeddings vendor | After launch, when vectors are added |
