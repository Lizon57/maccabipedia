// Under `pnpm dev`, when the API must restart itself (T102): after its code changed. New data it
// takes by itself (T132), so that restarts only an API that is down, which cannot look.
// A look once a second, never `fs.watch`: an open folder handle could block the rename that ends a
// data build on Windows. Only file times and sizes are read.
import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

export const POLL_MS = 1000;
export const QUIET_MS = 2000;
export const BUILD_WAIT_MS = 120_000;

function stamp(file) {
  try {
    const { mtimeMs, size } = statSync(file);
    return `${mtimeMs}:${size}`;
  } catch {
    return "-"; // gone, or in the middle of a rename
  }
}

/** The `.py` files under `dir`: the generated files and `__pycache__` can never start a restart. */
function sources(dir) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries.flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sources(full);
    return entry.name.endsWith(".py") ? [`${full}:${stamp(full)}`] : [];
  });
}

/** What is watched, as three strings: `code`, `data` and `deps` (which only a person can apply). */
export function snapshot(backendDir, dataDir) {
  return {
    code: sources(path.join(backendDir, "src")).sort().join("\n"),
    data: stamp(path.join(dataDir, "static", "manifest.json")),
    deps: ["pyproject.toml", "uv.lock"].map((file) => stamp(path.join(backendDir, file))).join(" "),
  };
}

/** Is `mp-data build` writing now? */
export function buildRunning(dataDir) {
  return existsSync(path.join(dataDir, "static.new"));
}

/**
 * Turns snapshots into what to do. `look(snapshot, building, now, apiDown)` returns
 * `{deps, waiting, restart}`: `deps` true once per change of the dependencies; `waiting` true when a
 * wait for a data build begins; `restart` null, or `{codeChanged}` after a quiet time.
 * A change of the data counts only when `apiDown`. `kept()` says the last restart kept the old
 * API: the code's checks are still owed, so the next restart makes them.
 */
export function createChanges(first) {
  let last = first;
  let changedAt = null;
  let codeChanged = false;
  let waitingSince = null;
  return {
    kept() {
      codeChanged = true;
    },
    look(next, building, now, apiDown = false) {
      const result = { deps: next.deps !== last.deps, waiting: false, restart: null };
      if (next.code !== last.code || (apiDown && next.data !== last.data)) {
        codeChanged ||= next.code !== last.code;
        changedAt = now;
      }
      last = next;
      if (changedAt === null || now - changedAt < QUIET_MS) return result;
      if (building) {
        result.waiting = waitingSince === null;
        waitingSince ??= now;
        // A build that crashed leaves its folder behind: do not wait for ever.
        if (now - waitingSince < BUILD_WAIT_MS) return result;
      }
      result.restart = { codeChanged };
      changedAt = null;
      codeChanged = false;
      waitingSince = null;
      return result;
    },
  };
}

/**
 * One restart. When the code changed, first bring `openapi.json` and the web's types up to date, so
 * the web keeps accepting the API. A step that fails keeps the old API running (code that does not
 * import stops here), and the next change tries again.
 *
 * `run(command)` runs one of `"openapi-check" | "openapi" | "types-check" | "types"` to its exit
 * code. Returns `"kept"`, or what `replace()` (stop the old API, start the new one) returns.
 */
export async function restartApi({ codeChanged, run, replace, log }) {
  if (codeChanged) {
    for (const name of ["openapi", "types"]) {
      if ((await run(`${name}-check`)) === 0) continue;
      log(`the ${name} check failed (see above): writing ${name}`);
      if ((await run(name)) !== 0) {
        log(`writing ${name} failed: the old API keeps running until the next change`);
        return "kept";
      }
    }
  }
  return await replace();
}
