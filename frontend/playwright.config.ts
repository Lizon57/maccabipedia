import { defineConfig } from "@playwright/test";
import { BUILD_FOLDER_ENV, SAMPLE_FOLDER_ENV, SITES } from "../scripts/build-folder.mjs";

// Browser tests (T17, D125): the installed Chrome, never a downloaded browser, against the sample
// that `pnpm dev --sample` keeps up, or `pnpm dev --sample --then e2e` serves (the dev loop then names
// its web server and its folders in the environment).
//
// The gate (T157) runs only the files it names in `E2E_FILES`, those that changed or did not pass,
// and reads what passed in `E2E_REPORT`.
const files = process.env.E2E_FILES?.split(" ").map((name) => `**/${name}`);
const report = process.env.E2E_REPORT;
// Set for the tests too: their own look-ups ask the same server.
process.env.WEB_URL ??= `http://localhost:${SITES.sample.web}`;
process.env[BUILD_FOLDER_ENV] ??= SITES.sample.folder;
process.env[SAMPLE_FOLDER_ENV] ??= SITES.sample.sample;

export default defineConfig({
  testDir: "e2e",
  ...(files && { testMatch: files }),
  globalSetup: "./e2e/global-setup.mjs",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // Windows is slower (uv, the build, Chrome): no short timeout (T17). Pinned to 2 CPUs the whole
  // suite took 120 s with 4 workers and 117 s with 2, so CI (2 cores) uses 2. Locally 6 are slower
  // than 4 (a quarter of the suite: 85 s against 68 s, T106).
  workers: process.env.CI ? 2 : 4,
  // On GitHub a failed test runs once more: one that then passes is "flaky" at the end of
  // the log and holds no task (T178). Not here: an unsteady test must be seen by who writes it.
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [
    ["list"],
    ...(process.env.CI ? [["html", { open: "never" }] as const] : []),
    ...(report ? [["json", { outputFile: report }] as const] : []),
  ],
  use: {
    baseURL: process.env.WEB_URL,
    channel: "chrome",
    // Off: a trace records every test and keeps it only on failure. A failure is rerun locally
    // with `--trace on`; the screenshot of the failed page is kept.
    trace: "off",
    screenshot: "only-on-failure",
  },
});
