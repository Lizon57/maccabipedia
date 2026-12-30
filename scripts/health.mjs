// Shared helpers for the dev loop and the browser tests' setup: what the checkout's API should say
// about itself, how to ask a running server, and how to tell a stale one from a current one.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import net from "node:net";
import path from "node:path";

/** SHA-256 (hex) of a file's bytes; never re-encoded, so LF checkouts hash the same everywhere. */
export function sha256File(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

/**
 * What `/api/health` must report for this checkout (D85). `dataDir` is the data folder the API
 * serves: the checkout's `data/`, or the sample's (`pnpm dev --sample`).
 */
export function expectedIdentity(repoRoot, dataDir = path.join(repoRoot, "data")) {
  return {
    data_version: sha256File(path.join(dataDir, "static", "manifest.json")),
    openapi_sha256: sha256File(path.join(repoRoot, "backend", "openapi.json")),
  };
}

/**
 * GET `<baseUrl>/api/health`. Never throws: `{ok: true, body}` or `{ok: false, reason}`
 * (refused, timeout, not 200, not application/json, bad JSON).
 */
export async function probeHealth(baseUrl, timeoutMs = 2000) {
  const url = `${baseUrl.replace(/\/$/, "")}/api/health`;
  let response;
  try {
    response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(timeoutMs) });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    return { ok: false, reason: timedOut ? "no answer in time" : "connection refused" };
  }
  if (response.status !== 200)
    return { ok: false, reason: `/api/health answers ${response.status}` };
  const type = response.headers.get("content-type") ?? "";
  if (!type.includes("application/json")) {
    return { ok: false, reason: `/api/health is ${type || "not JSON"}` };
  }
  try {
    return { ok: true, body: await response.json() };
  } catch {
    return { ok: false, reason: "/api/health is not valid JSON" };
  }
}

/**
 * Compare a probe result with the checkout's identity.
 * `{kind: "current"}`, `{kind: "stale", differs: ["identity" | "data" | "contract", ...]}`
 * (`identity`: a pre-T10 health with no hashes) or `{kind: "foreign", reason}`.
 */
export function classify(probe, expected) {
  if (!probe.ok) return { kind: "foreign", reason: probe.reason };
  const body = probe.body;
  if (body === null || typeof body !== "object" || body.status !== "ok") {
    return { kind: "foreign", reason: "/api/health does not answer status ok" };
  }
  if (typeof body.data_version !== "string" || typeof body.openapi_sha256 !== "string") {
    return { kind: "stale", differs: ["identity"] };
  }
  const differs = [];
  if (body.data_version !== expected.data_version) differs.push("data");
  if (body.openapi_sha256 !== expected.openapi_sha256) differs.push("contract");
  return differs.length === 0 ? { kind: "current" } : { kind: "stale", differs };
}

const STALE_REASON = {
  identity: "its /api/health has no data or contract hash: older code",
  data: "its data differs from this checkout: another worktree, or started before a rebuild",
  contract: "its contract differs from this checkout: another worktree, or older code",
};

/** One phrase naming what a classification found ("a current MaccabiPedia API", ...). */
export function describeApi(classification) {
  if (classification.kind === "current") {
    return "a current MaccabiPedia API (same data and contract as this checkout)";
  }
  if (classification.kind === "stale") {
    const reasons = classification.differs.map((key) => STALE_REASON[key]).join("; ");
    return `a stale MaccabiPedia API (${reasons})`;
  }
  return `a program that is not a MaccabiPedia API (${classification.reason})`;
}

/** Does `<baseUrl>/` serve the MaccabiPedia web shell? Never throws. */
export async function looksLikeMaccabiWeb(baseUrl, timeoutMs = 3000) {
  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/`, {
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    const html = await response.text();
    return html.includes("/maccabi-symbol.svg") && html.includes('id="main-content"');
  } catch {
    return false;
  }
}

/**
 * Is `baseUrl` a production site of ours? Only `next start` sends the 30-day header on the
 * pictures of `public/` (T76); `next dev` does not. `null`: something is there and did not answer
 * in time, so it cannot be told.
 */
export async function isProductionSite(baseUrl, timeoutMs = 60_000) {
  try {
    const response = await fetch(`${baseUrl}/maccabi-symbol.svg`, {
      method: "HEAD",
      signal: AbortSignal.timeout(timeoutMs),
    });
    return (response.headers.get("cache-control") ?? "").includes("max-age=2592000");
  } catch (error) {
    return error.name === "TimeoutError" ? null : false; // false: nothing there
  }
}

function connects(host, port, timeoutMs) {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port });
    const finish = (held) => {
      socket.destroy();
      resolve(held);
    };
    socket.setTimeout(timeoutMs, () => finish(false));
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
  });
}

/**
 * Is anything listening on the port? A TCP connect to 127.0.0.1 and ::1 (a test bind can
 * succeed beside a wildcard listener on Windows). Held when either accepts.
 */
export async function isPortHeld(port, timeoutMs = 500) {
  const results = await Promise.all([
    connects("127.0.0.1", port, timeoutMs),
    connects("::1", port, timeoutMs),
  ]);
  return results.some(Boolean);
}
