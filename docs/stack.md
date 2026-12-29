# Stack

What is used today, and the rule for adding to it. Exact versions are in `frontend/package.json` and `backend/pyproject.toml`. What is planned and not built (Postgres, workers, auth, hosting) and why each was chosen: `planning/stack-target.md`.

| Layer | Used |
|---|---|
| Front end | **Next.js** (App Router, server components) with **TypeScript**, **pnpm**. Kept thin: no database access, no auth logic. Its page cache is off: the web server keeps the API's answers (D132) |
| Styling | Plain CSS, CSS Modules, design tokens, right-to-left by logical properties. No Sass, no Tailwind, no styled-components (D4) |
| Components | Our own: tables, tabs, toasts, banners. No Storybook and no style-guide page (D133) |
| Back end | **Python**, **FastAPI**, **Pydantic**, **uv**; the data is static JSON read into memory, no database yet |
| Pictures | A private **Cloudflare R2** bucket behind our Worker, which resizes with Cloudflare Images (`pictures.md`) |
| API contract | REST and OpenAPI made by FastAPI; `openapi.json` and the TypeScript types are committed, and CI checks that they match |
| Tests | **pytest**, **Vitest** with Testing Library, **Playwright** with axe on the installed Chrome; no pictures are compared (D124) |
| Code quality | **ruff** and **mypy**; strict **tsc** and **Biome**; our own check that blocks left / right CSS properties |
| Logs | One JSON line per event on stdout, no library (D148) |
| CI | **GitHub Actions**; Dependabot opens the update PRs weekly (D92) |

## Dependency policy (D14)

1. Add a library only when building it ourselves would be large and risky: the framework, test tools, later the block editor and charts. Small things are ours: tables, tabs, toasts, modals, forms.
2. Every version is pinned exactly, lockfiles are committed, installs are frozen in CI; upgrades are deliberate PRs (D31, D64).
3. A release is used only once it is 3 days old, enforced by pnpm `minimumReleaseAge` and uv `exclude-newer` (D93). A security exception is a per-package entry, removed at the next upgrade.
4. Security fixes within 48 hours, with no waiting (Dependabot security updates).
5. Each new dependency gets a row in `decisions.md` with the reason, always.
