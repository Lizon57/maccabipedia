// The whole quality gate in one command (T102): the back end beside `pnpm check`, then the speed
// check alone, then the browser tests. Usage (repo root): pnpm gate [--force]
// A step that passes leaves a stamp of the files it reads in `.gate/`; until one of them changes it
// is not run again (T140).
// It serves on 8100 and 3100, never the owner's ports, and stops only what it started.
import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  copyFileSync,
  createWriteStream,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { expectedIdentity, isPortHeld } from "./health.mjs";
import { inspectPort, pnpmCommand, portMessage } from "./preflight.mjs";
import { startService, stopTree } from "./process-tree.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const API_PORT = 8100;
const WEB_PORT = 3100;
const OWNER_WEB = "http://127.0.0.1:3000";
const TAIL_LINES = 30;

/** Docs, the agents' rules, every `CLAUDE.md` and the root `*.md` may change beside a run. */
export function isStamped(file) {
  if (file.startsWith("docs/") || file.startsWith(".claude/")) return false;
  return !/^[^/]+\.md$|\/CLAUDE\.md$/.test(file);
}

const isTest = (file) =>
  /\.test\.[a-z]+$/.test(file) || /^backend\/tests\/.*\btest_\w+\.py$/.test(file);

/** What `pnpm sync-wiki send` writes. */
const PHOTO_LISTS = new Set([
  "frontend/src/lib/pictures-held.json",
  "frontend/src/lib/player/photos.json",
  "frontend/src/lib/season/squad-photos.json",
]);

/**
 * The steps in their order, and the files each does NOT read. Only what is known not to matter is
 * listed: a file nobody thought of runs every step. `frontend` reads them all (its test of the
 * decision numbers goes over the back end too).
 */
export const SKIPS = {
  // Its commands are in `scripts/gate.mjs`; no other repo tool is part of it.
  backend: (file) =>
    file.startsWith("frontend/") ||
    (file.startsWith("scripts/") && file !== "scripts/gate.mjs") ||
    file.startsWith(".github/"),
  frontend: () => false,
  // The site on the committed data: the sample's code is not in it. It has no picture address
  // (`gateEnv`), so a photo sync, which changes only the lists, changes nothing it measures.
  speed: (file) =>
    isTest(file) ||
    PHOTO_LISTS.has(file) ||
    file.startsWith("frontend/e2e/") ||
    file.startsWith("backend/tests/") ||
    file.startsWith(".github/"),
  // The site on the sample, which `backend/tests/` builds without reading `data/`.
  e2e: (file) => isTest(file) || file.startsWith("data/") || file.startsWith(".github/"),
};
export const STEPS = Object.keys(SKIPS);

/** The gate's own last line, always, whatever a log's tail said before it (under a failure pnpm adds
 * one of its own, `ELIFECYCLE`). `why`: the step that failed or the reason nothing passed, null when
 * all did. */
export const verdict = (why) => (why === null ? "gate: PASSED" : `gate: FAILED (${why})`);

const run = promisify(execFile);

/**
 * Per step, a hash of the files of the working tree that it reads, untracked ones included. Taken
 * from a throwaway copy of the index, so the real one is untouched and a commit changes nothing.
 */
export async function treeStamps(root, workDir = path.join(root, ".gate")) {
  mkdirSync(workDir, { recursive: true });
  const git = async (args, env = process.env) =>
    (await run("git", args, { cwd: root, env, maxBuffer: 1 << 28 })).stdout;
  const real = path.resolve(root, (await git(["rev-parse", "--git-path", "index"])).trim());
  // A name per call: the two halves of the gate take their stamps at the same moment.
  const copy = path.join(workDir, `index-${process.pid}-${randomUUID()}`);
  try {
    copyFileSync(real, copy);
    // Git trusts a file's cached stat only if the index is newer than the file: the copy must not
    // look newer than the real one, or a change made in the same moment is missed.
    const seconds = Math.floor(statSync(real).mtimeMs / 1000) - 1;
    utimesSync(copy, seconds, seconds);
  } catch (error) {
    if (error.code !== "ENOENT") throw error; // a repository with no index yet
  }
  try {
    const env = { ...process.env, GIT_INDEX_FILE: copy };
    await git(["add", "-A"], env);
    const listed = await git(["ls-files", "-s", "-z"], env);
    const files = listed
      .split("\0")
      .filter((entry) => entry !== "")
      .map((entry) => ({ entry, file: entry.slice(entry.indexOf("\t") + 1) }))
      .filter(({ file }) => isStamped(file));
    return Object.fromEntries(
      STEPS.map((step) => {
        const read = files.filter(({ file }) => !SKIPS[step](file)).map(({ entry }) => entry);
        return [step, createHash("sha256").update(read.join("\n")).digest("hex")];
      }),
    );
  } finally {
    rmSync(copy, { force: true });
  }
}

const stampFile = (workDir, step) => path.join(workDir, `stamp-${step}`);

/** The steps whose last pass was on other files than `stamps`, in their order. */
export function stepsToRun(stamps, workDir) {
  return STEPS.filter((step) => {
    try {
      return readFileSync(stampFile(workDir, step), "utf8").trim() !== stamps[step];
    } catch {
      return true; // no pass yet
    }
  });
}

/** Keep the pass of a step, or with `null` forget it: a step that starts has not passed. */
export function keepStamp(workDir, step, stamp) {
  if (stamp === null) rmSync(stampFile(workDir, step), { force: true });
  else writeFileSync(stampFile(workDir, step), `${stamp}\n`, "utf8");
}

/**
 * Runs one step (`runStep` answers whether it passed) and stamps it at once when it passed, so a
 * run that fails later does not repeat it. No stamp when its files changed under it, or when they
 * could not be read: that never throws, for the other half of the gate may still be running.
 */
export async function runStamped(step, workDir, takeStamps, runStep) {
  const stamp = async () => {
    try {
      return (await takeStamps())[step];
    } catch (error) {
      console.error(`${step}: its files could not be read, so no stamp: ${error.message}`);
      return null;
    }
  };
  keepStamp(workDir, step, null);
  const before = await stamp();
  const passed = await runStep();
  if (passed && before !== null && (await stamp()) === before) keepStamp(workDir, step, before);
  return passed;
}

function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
}

/** Take the one-gate-at-a-time lock. Returns null, or the PID of the live gate that holds it. */
export function takeLock(file, pid = process.pid) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      writeFileSync(file, String(pid), { flag: "wx" });
      return null;
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      const holder = Number(readFileSync(file, "utf8"));
      if (Number.isInteger(holder) && holder > 0 && isAlive(holder)) return holder;
      rmSync(file, { force: true }); // left by a gate that died
    }
  }
  throw new Error(`cannot take the lock ${file}`);
}

/**
 * Is `baseUrl` a production site of ours? Only `next start` sends the 30-day header on the
 * pictures of `public/` (T76), and a build would replace the files it serves. `null`: something
 * is there and did not answer in time, so it cannot be told.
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

/** The environment of the steps: nothing from the caller may shrink or redirect a check. No address
 * of the pictures, not even the one in `frontend/.env.local`: a check asks no outside network (T53;
 * the dev loop gives the sample a local one). */
export function gateEnv(env) {
  const { MP_DATA_DIR, ...kept } = env;
  return { ...kept, PICTURES_URL: "" };
}

async function refusal() {
  const production = await isProductionSite(OWNER_WEB);
  if (production === null) {
    return "the site on :3000 did not answer in 60 s, so the gate cannot tell whether its builds would harm it. Ask the owner, or run it again once the site answers.";
  }
  if (production) {
    return "a production site runs on :3000 (`--low-memory`), and the gate's builds would replace its files. The gate never stops it: ask the owner, or wait.";
  }
  const expected = expectedIdentity(REPO_ROOT);
  for (const [port, role] of [
    [API_PORT, "api"],
    [WEB_PORT, "web"],
  ]) {
    if (await isPortHeld(port)) {
      const holder = await inspectPort(port, role, expected);
      return portMessage(port, role, holder, process.platform, "wait: the gate has no other port");
    }
  }
  return null;
}

/** Runs the gate. Returns null when it passed, or why not. */
async function main(argv) {
  const args = argv[0] === "--" ? argv.slice(1) : argv;
  if (args.some((arg) => arg !== "--force")) {
    console.error("Usage: pnpm gate [--force]");
    return "wrong usage";
  }
  const pnpm = pnpmCommand();
  if (pnpm === null) {
    console.error("start it as `pnpm gate` from the repo root (npm_execpath is not set).");
    return "not started by pnpm";
  }
  const workDir = path.join(REPO_ROOT, ".gate");
  mkdirSync(workDir, { recursive: true });
  const lockFile = path.join(workDir, "lock");
  const holder = takeLock(lockFile);
  if (holder !== null) {
    console.error(
      `another gate runs (PID ${holder}). Wait for it. If that process is no gate (the system reuses IDs), delete ${lockFile}.`,
    );
    return "another gate runs";
  }

  const running = new Set();
  let interrupted = false;
  const interrupt = () => {
    interrupted = true;
    for (const service of running) void stopTree(service.pid);
  };
  for (const signal of [
    "SIGINT",
    "SIGTERM",
    process.platform === "win32" ? "SIGBREAK" : "SIGHUP",
  ]) {
    process.on(signal, interrupt);
  }

  const results = [];
  let todo = STEPS;
  const takeStamps = () => treeStamps(REPO_ROOT, workDir);
  const step = async (name, commands) =>
    // Its files passed already.
    !todo.includes(name) ||
    runStamped(name, workDir, takeStamps, () => runCommands(name, commands));
  const runCommands = async (name, commands) => {
    const log = path.join(workDir, `${name}.log`);
    const out = createWriteStream(log);
    const started = Date.now();
    console.log(`${name}: running (log ${path.relative(REPO_ROOT, log)})`);
    let code = 0;
    for (const [command, commandArgs, cwd] of commands) {
      if (interrupted) break;
      out.write(`$ ${path.basename(command)} ${commandArgs.join(" ")}\n`);
      const service = startService(name, command, commandArgs, {
        cwd: path.join(REPO_ROOT, cwd),
        env: gateEnv(process.env),
        stdout: out,
        stderr: out,
      });
      running.add(service);
      code = await service.exited;
      running.delete(service);
      if (code !== 0) break;
    }
    await new Promise((resolve) => out.end(resolve));
    // On Ctrl+C a child can exit 0 (the dev loop does) before this process has heard of it.
    await new Promise((resolve) => setTimeout(resolve, 500));
    const seconds = Math.round((Date.now() - started) / 1000);
    const passed = code === 0 && !interrupted;
    results.push({ name, passed, seconds, log });
    console.log(`${name}: ${passed ? "passed" : "FAILED"} in ${seconds} s`);
    return passed;
  };

  const uv = (...uvArgs) => ["uv", ["run", ...uvArgs], "backend"];
  const devLoop = (...loopArgs) => [
    process.execPath,
    [
      path.join(REPO_ROOT, "scripts", "dev-loop.mjs"),
      "--api-port",
      String(API_PORT),
      "--web-port",
      String(WEB_PORT),
      ...loopArgs,
    ],
    ".",
  ];

  try {
    todo = args.includes("--force") ? STEPS : stepsToRun(await takeStamps(), workDir);
    if (todo.length === 0) {
      console.log("gate: this tree has already passed; nothing to run (`--force` runs it anyway).");
      return null;
    }
    const skipped = STEPS.filter((name) => !todo.includes(name));
    if (skipped.length > 0) {
      console.log(`passed before, and no file of theirs changed: ${skipped.join(", ")}`);
    }
    const refused = await refusal();
    if (refused) {
      console.error(refused);
      return "refused to start";
    }
    // Also those a failure would keep from starting: `--force` leaves no older pass standing.
    for (const name of todo) keepStamp(workDir, name, null);

    // Each half finishes even if the other fails.
    const halves = await Promise.all([
      step("backend", [
        uv("ruff", "check", "."),
        uv("ruff", "format", "--check", "."),
        uv("mypy"),
        uv("pytest", "-n", "6", "--dist", "loadgroup"),
        uv("mp-data", "check"),
      ]),
      step("frontend", [[pnpm.command, [...pnpm.args, "check"], "frontend"]]),
    ]);
    let passed = halves.every(Boolean);
    let refusedLate = false;
    for (const [name, loopArgs] of [
      ["speed", ["--then", "speed"]],
      ["e2e", ["--sample", "--then", "e2e"]],
    ]) {
      if (!passed) break;
      if (!todo.includes(name)) continue;
      // Asked again: the owner's site or another server may have started meanwhile.
      const late = await refusal();
      if (late) {
        console.error(late);
        refusedLate = true;
        passed = false;
        break;
      }
      passed = await step(name, [devLoop(...loopArgs)]);
    }

    console.log("\ngate summary");
    for (const name of STEPS) {
      const result = results.find((entry) => entry.name === name);
      console.log(
        result
          ? `  ${name.padEnd(9)} ${result.passed ? "passed" : "FAILED"}  ${result.seconds} s`
          : `  ${name.padEnd(9)} ${todo.includes(name) ? "not run" : "passed before"}`,
      );
    }
    for (const failed of results.filter((entry) => !entry.passed)) {
      const tail = readFileSync(failed.log, "utf8").trimEnd().split("\n").slice(-TAIL_LINES);
      console.log(`\nlast lines of ${path.relative(REPO_ROOT, failed.log)}\n${tail.join("\n")}`);
    }
    if (interrupted) return "stopped";
    if (!passed) {
      const failed = results.filter((entry) => !entry.passed).map((entry) => entry.name);
      return refusedLate ? "refused to go on" : failed.join(", ");
    }
    const changed = stepsToRun(await takeStamps(), workDir);
    if (changed.length > 0) {
      console.error(
        `every step passed, but files changed during the run (or could not be read), so there is no stamp for: ${changed.join(", ")}. Run it again.`,
      );
      return "files changed during the run";
    }
    return null;
  } finally {
    rmSync(lockFile, { force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let why;
  try {
    why = await main(process.argv.slice(2));
  } catch (error) {
    console.error(error);
    why = "the gate itself broke";
  }
  // Out as soon as the line is written: a half still running must print nothing after it.
  process.stdout.write(`${verdict(why)}\n`, () => process.exit(why === null ? 0 : 1));
}
