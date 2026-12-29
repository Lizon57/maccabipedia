// What `pnpm dev` and `pnpm gate` ask before they start anything: who holds a port, and how to run
// pnpm from a script.
import { classify, describeApi, looksLikeMaccabiWeb, probeHealth } from "./health.mjs";

export function pidHint(port, platform = process.platform) {
  return platform === "win32" ? `netstat -ano | findstr :${port}` : `lsof -i :${port}`;
}

/**
 * The message for a held port. `holder` is `{kind: "api", classification}`,
 * `{kind: "web", classification | null}` (what its /api reaches) or `{kind: "foreign", reason}`.
 */
export function portMessage(port, role, holder, platform = process.platform, otherWay) {
  let what;
  if (holder.kind === "web") {
    const behind = holder.classification
      ? `; its /api reaches ${describeApi(holder.classification)}`
      : "";
    what = `a MaccabiPedia web server${behind}`;
  } else if (holder.kind === "api") {
    what = describeApi(holder.classification);
  } else {
    what = `a foreign program (${holder.reason})`;
  }
  const flag = role === "api" ? "--api-port" : "--web-port";
  const way = otherWay ?? `use ${flag}`;
  return `port ${port} is held by ${what}. Find who holds it (${pidHint(port, platform)}) and ask them (the owner, for the owner's site), or ${way}.`;
}

export async function inspectPort(port, role, expected) {
  const base = `http://127.0.0.1:${port}`;
  const probe = await probeHealth(base);
  const classification = classify(probe, expected);
  if (role === "api") {
    return classification.kind === "foreign"
      ? { kind: "foreign", reason: classification.reason }
      : { kind: "api", classification };
  }
  if (classification.kind !== "foreign") return { kind: "web", classification };
  if (await looksLikeMaccabiWeb(base)) return { kind: "web", classification: null };
  return { kind: "foreign", reason: classification.reason };
}

export function pnpmCommand() {
  const exec = process.env.npm_execpath;
  if (!exec) return null;
  return /\.[cm]?js$/.test(exec)
    ? { command: process.execPath, args: [exec] }
    : { command: exec, args: [] };
}
