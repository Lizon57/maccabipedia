// The programs the dev loop runs: what it starts is tracked, stopped as a tree at shutdown, and a
// watched one that exits stops the rest.
import { startService, stopTree } from "./process-tree.mjs";

const READY_TIMEOUT_MS = 120_000;
const POLL_MS = 250;
const CRASH_GRACE_MS = 500;

/** Thrown once shutdown has begun: nothing may start after the stop snapshot. */
export class Stopping extends Error {}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * The services whose trees shutdown must stop. On Windows a tree whose root has exited is
 * skipped: `taskkill /T` on a dead (possibly reused) PID could end an unrelated program.
 * On POSIX the process group outlives its leader while members live, so all are kept.
 */
export function treesToStop(services, platform = process.platform) {
  return platform === "win32" ? services.filter((service) => service.isRunning()) : services;
}

/** The environment of a service: short text log lines for a person, unless the caller chose (T62). */
export function serviceEnv(env, extraEnv = {}) {
  return { LOG_FORMAT: "text", ...env, PYTHONUNBUFFERED: "1", ...extraEnv };
}

/**
 * One run's services. `done` resolves with the exit code once `shutdown` has stopped them all and
 * `afterStop` has returned.
 */
export function createRunner({
  afterStop = async () => {},
  log = console.error,
  crashGraceMs = CRASH_GRACE_MS,
} = {}) {
  const services = [];
  let stopping = false;
  let resolveDone;
  const done = new Promise((resolve) => {
    resolveDone = resolve;
  });

  const shutdown = async (code, reason) => {
    if (stopping) return;
    stopping = true;
    if (reason) log(reason);
    await Promise.all(treesToStop(services).map((service) => stopTree(service.pid)));
    await afterStop();
    resolveDone(code);
  };

  const launch = (name, command, args, { cwd, env, stdout, stderr } = {}) => {
    if (stopping) throw new Stopping();
    const service = startService(name, command, args, {
      cwd,
      env: serviceEnv(process.env, env),
      stdout,
      stderr,
    });
    services.push(service);
    return service;
  };

  const forget = (service) => {
    const index = services.indexOf(service);
    if (index !== -1) services.splice(index, 1);
  };

  /** A one-shot program (a build, a script): its exit code, and it is forgotten. */
  const run = async (name, command, args, options) => {
    const service = launch(name, command, args, options);
    const code = await service.exited;
    forget(service);
    if (stopping) throw new Stopping();
    return code;
  };

  /** Stop one service on purpose: it is marked `replaced`, so its exit is no crash. */
  const stop = async (service) => {
    if (service.isRunning()) service.replaced = true;
    for (const { pid } of treesToStop([service])) await stopTree(pid);
    await service.exited;
    forget(service);
  };

  // A child that exits while we are not shutting down is a crash, after a short grace: on
  // Windows Ctrl+C reaches the children too, and they can exit before our handler runs.
  const watch = (name, service) => {
    void service.exited.then(async (code) => {
      await sleep(crashGraceMs);
      if (service.replaced) return;
      await shutdown(1, `[${name}] exited with code ${code}`);
    });
  };

  /**
   * Ask `check` until it answers something true, while the service runs and there is time.
   * Returns that answer, or null.
   */
  const poll = async (service, check, timeoutMs = READY_TIMEOUT_MS) => {
    const deadline = Date.now() + timeoutMs;
    while (!stopping && service.isRunning() && Date.now() < deadline) {
      const result = await check();
      if (stopping) return null;
      if (result) return result;
      await sleep(POLL_MS);
    }
    return null;
  };

  /** `poll` for a service this run cannot do without: not ready stops everything. */
  const waitFor = async (name, service, check, timeoutMs = READY_TIMEOUT_MS) => {
    const result = await poll(service, check, timeoutMs);
    if (result === null && !stopping) {
      const why = service.isRunning()
        ? `did not become ready within ${timeoutMs / 1000} s`
        : "exited before it was ready";
      await shutdown(1, `[${name}] ${why}`);
    }
    return result;
  };

  return {
    done,
    shutdown,
    launch,
    run,
    stop,
    watch,
    poll,
    waitFor,
    get stopping() {
      return stopping;
    },
  };
}
