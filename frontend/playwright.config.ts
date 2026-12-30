import { defineConfig } from "@playwright/test";

// Browser tests (T17, D125): the installed Chrome, never a downloaded browser, against the sample
// that `pnpm dev --sample --then e2e` serves. `WEB_URL` names the web server (the dev loop sets it).
//
// The gate (T157) runs only the files it names in `E2E_FILES`, those that changed or did not pass,
// and reads what passed in `E2E_REPORT`.
const files = process.env.E2E_FILES?.split(" ").map((name) => `**/${name}`);
const report = process.env.E2E_REPORT;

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
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [
    ["list"],
    ...(process.env.CI ? [["html", { open: "never" }] as const] : []),
    ...(report ? [["json", { outputFile: report }] as const] : []),
  ],
  use: {
    baseURL: process.env.WEB_URL ?? "http://localhost:3100",
    channel: "chrome",
    // Off: a trace records every test and keeps it only on failure. A failure is rerun locally
    // with `--trace on`; the screenshot of the failed page is kept.
    trace: "off",
    screenshot: "only-on-failure",
  },
});
