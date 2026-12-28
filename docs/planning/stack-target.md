# The stack we planned to reach

Written 2026-11-07, reviewed by a tech lead, **not kept current**. What is used today: `../stack.md`. Nothing below is built, but for the "why" of Next.js, Python and plain CSS. The task that builds a part checks it again and says so in its task file.

## The live wiki in numbers (measured 2026-11-06)

57k pages (5.6k articles, 18.8k categories, 18.3k files), 227k event / box-score rows, 65 Cargo tables, 12.8 GB of files. About two thirds of edits are by bots; a handful of people edit by hand. Readers come from Google. Pages render in 0.6 to 3.4 s and nothing is cached. The data is small; the problem is render cost, caching and editing, not scale.

## Not built yet

| Layer | Choice |
|---|---|
| Libraries still allowed | **Tiptap** (block editor only: content is stored in our own block format), **Apache ECharts** (tree-shaken) |
| Database | **PostgreSQL 18** with **pg_trgm** (typo-tolerant names) and **pgvector** (after launch); full-text search in the same database; **SQLAlchemy** + **Alembic**; tests on a real Postgres. The design: `schema/` |
| Background jobs | A **`worker`** container: Postgres job queue (`SKIP LOCKED` + `NOTIFY`) for page refresh, Cloudflare purge, thumbnails, sitemaps |
| Images | Fixed widths made ahead with **Pillow** in the worker, served from **R2** on our own domain (T53) |
| Auth | Sessions owned by **FastAPI**, stored in Postgres (opaque cookie, CSRF / Origin checks); editors log in by **email magic link** via **Resend**; bots use hashed API tokens |
| Chatbot | **Anthropic Python SDK**, Claude with tool use over our own API and full-text search; not launch-blocking; hard monthly spend cap |
| Monitoring | **Sentry** free tier (web and api), an uptime check alerting to Telegram, `pg_stat_statements` |
| Runtime | **Docker Compose** on one VPS: `caddy`, `web`, `api`, `worker`, `db` |
| Hosting | **Hetzner** VPS (prod and staging), **Cloudflare** CDN and DNS, **R2** for files and backups; images in GitHub Container Registry |

## Why

- **Next.js over Astro.** Astro wins when pages are almost all reading. We plan far more JavaScript than today (charts, sortable tables, filters, toasts, a chat that stays open across pages): one React tree with shared state and layouts that persist. It is itself a big dependency (its caching changed in 13, 14, 15 and 16), so it stays thin: no database access, no auth logic.
- **Plain CSS over Sass / LESS, styled-components, Tailwind.** Native CSS has variables, nesting, `color-mix`, `:has()` and container queries. styled-components runs in the browser; Tailwind fills markup with long class lists.
- **Python over Node.** Everything the project has is Python: the upload bots, `maccabistats`, 18 GitHub Actions jobs, the data-trap knowledge. The bots' parsing carries over; only their output side changes: they, `maccabistats` and the MCP server share one Python API client instead of pywikibot. 5 of the 18 workflows exist only for the wiki and are dropped (`features.md` §7).
- **PostgreSQL over MongoDB.** The data is relational: a goal belongs to a player, game, opponent, season, competition and venue, and almost every stats question joins them.
- **Our own CMS, not Payload.** Payload puts content in Node, owns the schema and adds a large dependency. We build a `defineCollection` engine (not designed yet; O1).
- **REST over GraphQL.** Easier to cache at the CDN, no extra dependency.
- **Docker Compose, not Kubernetes.** One server behind a CDN is plenty. No Redis, no message queue: Postgres does both jobs.

## Cost (monthly, estimate)

| Item | Cost |
|---|---|
| Prod VPS (8 GB+ RAM) and staging VPS | about €20–30 |
| R2 (files, thumbnails, backups) | about $1–3 |
| Second backup copy outside Cloudflare | about $1–2 |
| Cloudflare, Resend, Sentry, GitHub Actions and registry | free tiers |
| Chatbot (1,000 questions a day) | about $135 (Haiku), $1,600 (Sonnet), $3,000 (Opus): to be measured on the eval set; capped by a hard limit |

**Rejected:** Astro · MongoDB · Payload CMS · Sass / LESS · styled-components · Tailwind · GraphQL · Kubernetes · Redis · a message queue · managed Postgres (Neon auto-suspends; self-hosted is cheaper and closer). **Open:** the embeddings vendor (O6).
