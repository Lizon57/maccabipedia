// Stops the run before the first test unless the server answers with the sample's data and this
// checkout's contract (D85, D111): a run against the committed data would fail in confusing ways.
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SAMPLE_FOLDER_ENV } from "../../scripts/build-folder.mjs";
import { classify, describeApi, expectedIdentity, probeHealth } from "../../scripts/health.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const FIX = "start it with `pnpm dev --sample` (from the repo root)";
export default async function globalSetup() {
  const web = process.env.WEB_URL.replace(/\/$/, "");
  const sampleData = path.join(REPO_ROOT, "backend", process.env[SAMPLE_FOLDER_ENV], "data");
  if (!existsSync(path.join(sampleData, "static", "manifest.json"))) {
    throw new Error(`the sample is not built (${sampleData}): ${FIX}`);
  }
  const probe = await probeHealth(web, 5000);
  if (!probe.ok) throw new Error(`${web}/api/health: ${probe.reason}: ${FIX}`);
  const verdict = classify(probe, expectedIdentity(REPO_ROOT, sampleData));
  if (verdict.kind !== "current") {
    throw new Error(
      `the API behind ${web} does not serve the test sample: ${describeApi(verdict)}. ${FIX}`,
    );
  }
}
