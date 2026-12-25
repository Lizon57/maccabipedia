import { defineConfig } from "@playwright/test";

// `E2E_SHARD=1/2` runs the first of two halves (T56); unset or empty runs every test. The dev loop
// hands its environment on, so `pnpm dev --sample --then e2e` needs nothing else.
function shardFromEnv(): { current: number; total: number } | undefined {
  const text = process.env.E2E_SHARD?.trim();
  if (!text) return undefined;
  const match = /^([1-9]\d*)\/([1-9]\d*)$/.exec(text);
  const current = Number(match?.[1]);
  const total = Number(match?.[2]);
  if (!match || current > total) {
    throw new Error(`E2E_SHARD must look like 1/2 (shard/total), not "${text}"`);
  }
  return { current, total };
}

// Browser tests (T17, D125): the installed Chrome, never a downloaded browser, against the sample
// that `pnpm dev --sample --then e2e` serves. `WEB_URL` names the web server (the dev loop sets it).
export default defineConfig({
  shard: shardFromEnv(),
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.mjs",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // Windows is slower (uv, the build, Chrome): no short timeout (T17). Pinned to 2 CPUs the whole
  // suite took 120 s with 4 workers and 117 s with 2, so CI (2 cores) uses 2.
  workers: process.env.CI ? 2 : 4,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: process.env.WEB_URL ?? "http://127.0.0.1:3000",
    channel: "chrome",
    // Off: a trace records every test and keeps it only on failure. A failure is rerun locally
    // with `--trace on`; the screenshot of the failed page is kept.
    trace: "off",
    screenshot: "only-on-failure",
  },
});
