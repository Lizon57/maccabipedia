// Stops the run before the first test unless the server answers with the sample's data and this
// checkout's contract (D85, D111): a run against the committed data would fail in confusing ways.
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { classify, describeApi, expectedIdentity, probeHealth } from "../../scripts/health.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SAMPLE_DATA = path.join(REPO_ROOT, "backend", ".sample", "data");
const FIX = "start it with `pnpm dev --sample --then e2e` (from the repo root)";

export default async function globalSetup() {
  const web = (process.env.WEB_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
  if (!existsSync(path.join(SAMPLE_DATA, "static", "manifest.json"))) {
    throw new Error(`the sample is not built (${SAMPLE_DATA}): ${FIX}`);
  }
  const probe = await probeHealth(web, 5000);
  if (!probe.ok) throw new Error(`${web}/api/health: ${probe.reason}: ${FIX}`);
  const verdict = classify(probe, expectedIdentity(REPO_ROOT, SAMPLE_DATA));
  if (verdict.kind !== "current") {
    throw new Error(
      `the API behind ${web} does not serve the test sample: ${describeApi(verdict)}. ${FIX}`,
    );
  }
}
