// The whole quality gate in one command (T102): the back end beside `pnpm check`, then the browser
// tests, then the speed check alone. Usage (repo root): pnpm gate [--force]
// A pass leaves a stamp of the checked tree in `.gate/`; the same tree is not checked again.
// It serves on 8100 and 3100, never the owner's ports, and stops only what it started.
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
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
import { inspectPort, pnpmCommand, portMessage } from "./dev-loop.mjs";
import { expectedIdentity, isPortHeld } from "./health.mjs";
import { startService, stopTree } from "./process-tree.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const API_PORT = 8100;
const WEB_PORT = 3100;
const OWNER_WEB = "http://127.0.0.1:3000";
const TAIL_LINES = 30;

/** Docs, the agents' rules, every `CLAUDE.md` and the root `*.md` may change beside a run. */
export function isStamped(file) {
  if (file.startsWith("docs/") || file.startsWith(".claude/")) return false;
  return !/^[^/]+\.md$|\/CLAUDE\.md$/.test(file);
}

const run = promisify(execFile);

/**
 * A hash of every file of the working tree that the gate checks, untracked ones included. Taken
 * from a throwaway copy of the index, so the real one is untouched and a commit changes nothing.
 */
export async function treeStamp(root, workDir = path.join(root, ".gate")) {
  mkdirSync(workDir, { recursive: true });
  const git = async (args, env = process.env) =>
    (await run("git", args, { cwd: root, env, maxBuffer: 1 << 28 })).stdout;
  const real = path.resolve(root, (await git(["rev-parse", "--git-path", "index"])).trim());
  const copy = path.join(workDir, `index-${process.pid}`);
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
    const kept = listed
      .split("\0")
      .filter((entry) => entry !== "" && isStamped(entry.slice(entry.indexOf("\t") + 1)));
    return createHash("sha256").update(kept.join("\n")).digest("hex");
  } finally {
    rmSync(copy, { force: true });
  }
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

/** The environment of the steps: nothing from the caller may shrink or redirect a check. */
export function gateEnv(env) {
  const { MP_DATA_DIR, ...kept } = env;
  return kept;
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

async function main(argv) {
  const args = argv[0] === "--" ? argv.slice(1) : argv;
  if (args.some((arg) => arg !== "--force")) {
    console.error("Usage: pnpm gate [--force]");
    return 2;
  }
  const pnpm = pnpmCommand();
  if (pnpm === null) {
    console.error("start it as `pnpm gate` from the repo root (npm_execpath is not set).");
    return 1;
  }
  const workDir = path.join(REPO_ROOT, ".gate");
  mkdirSync(workDir, { recursive: true });
  const lockFile = path.join(workDir, "lock");
  const holder = takeLock(lockFile);
  if (holder !== null) {
    console.error(
      `another gate runs (PID ${holder}). Wait for it. If that process is no gate (the system reuses IDs), delete ${lockFile}.`,
    );
    return 1;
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
  const step = async (name, commands) => {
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
      path.join(REPO_ROOT, "frontend", "scripts", "dev-loop.mjs"),
      "--api-port",
      String(API_PORT),
      "--web-port",
      String(WEB_PORT),
      ...loopArgs,
    ],
    ".",
  ];

  try {
    const stampFile = path.join(workDir, "stamp");
    const before = await treeStamp(REPO_ROOT, workDir);
    let stamped = null;
    try {
      stamped = readFileSync(stampFile, "utf8").trim();
    } catch {
      // no pass yet
    }
    if (stamped === before && !args.includes("--force")) {
      console.log("gate: this tree has already passed; nothing to run (`--force` runs it anyway).");
      return 0;
    }
    const refused = await refusal();
    if (refused) {
      console.error(refused);
      return 1;
    }
    // A run that fails must not leave an older pass of this tree standing; a refused start keeps it.
    rmSync(stampFile, { force: true });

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
    for (const [name, loopArgs] of [
      ["e2e", ["--sample", "--then", "e2e"]],
      ["speed", ["--then", "speed"]],
    ]) {
      if (!passed) break;
      // Asked again: the owner's site or another server may have started meanwhile.
      const late = await refusal();
      if (late) {
        console.error(late);
        passed = false;
        break;
      }
      passed = await step(name, [devLoop(...loopArgs)]);
    }

    console.log("\ngate summary");
    for (const name of ["backend", "frontend", "e2e", "speed"]) {
      const result = results.find((entry) => entry.name === name);
      console.log(
        result
          ? `  ${name.padEnd(9)} ${result.passed ? "passed" : "FAILED"}  ${result.seconds} s`
          : `  ${name.padEnd(9)} not run`,
      );
    }
    for (const failed of results.filter((entry) => !entry.passed)) {
      const tail = readFileSync(failed.log, "utf8").trimEnd().split("\n").slice(-TAIL_LINES);
      console.log(`\nlast lines of ${path.relative(REPO_ROOT, failed.log)}\n${tail.join("\n")}`);
    }
    if (!passed || interrupted) return 1;
    if ((await treeStamp(REPO_ROOT, workDir)) !== before) {
      console.error(
        "the tree changed during the run: what is there now is not checked. Run it again.",
      );
      return 1;
    }
    writeFileSync(stampFile, `${before}\n`, "utf8");
    console.log("passed; this tree is stamped.");
    return 0;
  } finally {
    rmSync(lockFile, { force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(await main(process.argv.slice(2)));
}
