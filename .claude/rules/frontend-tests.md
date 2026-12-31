---
paths:
  - "frontend/**/*.test.*"
  - "frontend/e2e/**"
  - "scripts/**/*.test.mjs"
---

# Front-end test rules

- A rule is tested once, where it lives; a higher layer (render, page, browser) tests only what it adds, so a change breaks one test, not five (D123).
- No test matches the text of a source file outside `styles/`, except a guard that keeps two files in agreement (the breakpoint in CSS and in `DESKTOP_QUERY`): a text match passes when the page is broken and fails on a harmless rewrite (D123).
- Vitest files share their workers (`isolate: false`, less than half the time): globals, env and spies are put back by the config and `vitest.setup.ts`, and loaded modules are cleared before each file, so a test needs no `afterEach` for them. Still a test's own job: fake timers, and anything else it changes (the DOM, `process`, the clock).
- **A browser test only for what a reader does** (T167): a press, a way through, no scripts. Logic goes to a unit test. A look (widths, paper, colours, spacing) gets no test of its own: it is seen once in pictures, and `pages`, `large-text` and `focus` measure every page.
- **Browser tests** (`frontend/e2e/`, D125), on the sample. Wait for `data-hydrated`, never a fixed sleep or `networkidle`; find a game by wiki page, never by ID; find a link inside its named section, never the first on the page (a new link breaks it), and a task that adds a kind of link runs every spec that presses that kind (T126); assert rules (boxes, scroll, visibility), never picture comparisons, because fonts differ per OS.
- What goes away (a link, a class, a text) is searched for in all of `e2e/` before the gate. A new page is a line in `e2e/targets.ts`, and passes `pages`, `large-text` and `focus` before its pictures are shown.
- Do not write another harness: pages on the committed data are checked with `page-check.mjs`; a one-off browser script imports `chromium` from `@playwright/test`. More: `docs/frontend-checks.md`.
- **An unsteady test** (fails now and then) holds no task (T178). One of this task's own is fixed: find what it does not wait for. Another's, which passed on GitHub's second try, waits for the health review; one that fails twice for no fault of the site gets `test.fixme` with the ID of a parked task. First show that the site is not at fault: the same test, on the code before the change or on a built site.
- **A long run goes to a built site** (T178): whole files, or anything over a minute. `next dev` takes twice as long, compiles under the other developer's edits, and fails tests of its own accord (Next's badge on a phone). `pnpm dev --sample --low-memory` stays up while only tests change, then, in `frontend/`, `WEB_URL=http://localhost:3300 NEXT_BUILD_FOLDER=.next-checks SAMPLE_FOLDER=.sample-checks pnpm e2e <spec>`; stop it before a gate, which has the same port. One test by name stays on the standing sample.
