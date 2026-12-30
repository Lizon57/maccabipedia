// Stops the run before the first test unless the server answers with the sample's data and this
// checkout's contract (D85, D111): a run against the committed data would fail in confusing ways.
// Then it serves the pictures, until the run ends.
import { existsSync, readFileSync } from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { classify, describeApi, expectedIdentity, probeHealth } from "../../scripts/health.mjs";
import worker from "../../scripts/pictures-worker.mjs";
import { samplePicturesUrl } from "../../scripts/sample-pictures.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SAMPLE_DATA = path.join(REPO_ROOT, "backend", ".sample", "data");
const FIX = "start it with `pnpm dev --sample --then e2e` (from the repo root)";
const HELD_FILE = path.join(REPO_ROOT, "frontend", "src", "lib", "pictures-held.json");
/** A tiny WebP, 16x9: every picture of the sample. */
const TINY = Buffer.from(
  "UklGRjIAAABXRUJQVlA4ICYAAACQAQCdASoQAAkAAUAmJYgCdLoAA5gA/u4KZ8kj1cx0H4rfUDHoAA==",
  "base64",
);

const LIB = path.join(REPO_ROOT, "frontend", "src", "lib");
const readLib = (file) => JSON.parse(readFileSync(path.join(LIB, file), "utf8"));

/** The sha1 the bucket keeps with each synced picture (T141), from the lists. */
function sha1s() {
  const listed = (folder, list) =>
    Object.values(readLib(list)).map(({ file, sha1 }) => [folder + file, sha1]);
  return new Map([
    ...listed("players/profiles/", "player/photos.json"),
    ...listed("seasons/squads/", "season/squad-photos.json"),
  ]);
}

/** The real Worker (T53) on a local port: its bucket has the names we hold, and a resize gives the
 * picture back. */
async function servePictures(address) {
  const held = new Set(Object.keys(JSON.parse(readFileSync(HELD_FILE, "utf8"))));
  const stored = sha1s();
  const env = {
    BUCKET: {
      get: async (name) =>
        held.has(name)
          ? {
              body: TINY,
              httpMetadata: { contentType: "image/webp" },
              customMetadata: { sha1: stored.get(name) },
            }
          : null,
    },
    IMAGES: {
      input: (body) => ({
        transform: () => ({ output: async () => ({ response: () => new Response(body) }) }),
      }),
    },
  };
  const { hostname, port } = new URL(address);
  const server = http.createServer(async (request, response) => {
    const answer = await worker.fetch(
      new Request(new URL(request.url, address), { method: request.method }),
      env,
    );
    response.writeHead(answer.status, Object.fromEntries(answer.headers));
    response.end(Buffer.from(await answer.arrayBuffer()));
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(Number(port), hostname, resolve);
  });
  return () => {
    server.closeAllConnections();
    server.close();
  };
}

export default async function globalSetup() {
  const web = (process.env.WEB_URL ?? "http://localhost:3100").replace(/\/$/, "");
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
  return servePictures(samplePicturesUrl(new URL(web).port));
}
