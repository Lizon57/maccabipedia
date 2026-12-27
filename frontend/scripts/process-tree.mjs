// Start a service and stop its whole process tree. `child.kill()` ends only the direct child:
// `uv` -> `python` and `node next` -> its workers would live on and keep their ports.
import { execFile, spawn } from "node:child_process";
import readline from "node:readline";

const isWindows = process.platform === "win32";
const KILL_AFTER_MS = 5000;

/**
 * Spawn `command args` with no shell, each output line prefixed `[name] ` (stderr to stderr).
 * Returns `{pid, exited, isRunning}`; `exited` resolves with the exit code (never rejects:
 * a failed spawn or a signal death resolves with a non-zero code).
 */
export function startService(name, command, args, options = {}) {
  const { cwd, env, stdout = process.stdout, stderr = process.stderr } = options;
  const child = spawn(command, args, {
    cwd,
    env: env ?? process.env,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
    // Its own process group on POSIX, so the group can be killed. Never on Windows: it
    // would open a console window.
    detached: !isWindows,
  });
  let running = true;
  const pipe = (stream, target) =>
    readline.createInterface({ input: stream }).on("line", (line) => {
      target.write(`[${name}] ${line}\n`);
    });
  pipe(child.stdout, stdout);
  pipe(child.stderr, stderr);
  const exited = new Promise((resolve) => {
    child.once("error", (error) => {
      stderr.write(`[${name}] cannot start ${command}: ${error.message}\n`);
      running = false;
      resolve(127);
    });
    child.once("close", (code, signal) => {
      running = false;
      resolve(code ?? (signal ? 128 : 1));
    });
  });
  return { pid: child.pid, exited, isRunning: () => running };
}

function groupAlive(pid) {
  try {
    process.kill(-pid, 0);
    return true;
  } catch {
    return false;
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const stopping = new Map();

async function stopPosix(pid) {
  try {
    process.kill(-pid, "SIGTERM");
  } catch {
    return; // already gone
  }
  const deadline = Date.now() + KILL_AFTER_MS;
  while (groupAlive(pid) && Date.now() < deadline) await sleep(50);
  if (groupAlive(pid)) {
    try {
      process.kill(-pid, "SIGKILL");
    } catch {
      // gone in the meantime
    }
  }
}

function stopWindows(pid) {
  // A "not found" answer (the tree already exited) is fine.
  return new Promise((resolve) => {
    execFile("taskkill", ["/PID", String(pid), "/T", "/F"], { windowsHide: true }, () => resolve());
  });
}

/**
 * Stop a process and everything it started. A second call while the first runs joins it. The ID is
 * forgotten afterwards: the system reuses it, and a later service with it must still be stopped.
 */
export function stopTree(pid) {
  if (pid === undefined) return Promise.resolve();
  if (!stopping.has(pid)) {
    const stop = isWindows ? stopWindows(pid) : stopPosix(pid);
    stopping.set(
      pid,
      stop.finally(() => stopping.delete(pid)),
    );
  }
  return stopping.get(pid);
}
