// One command for the whole app: the API and the web, prefixed output, both stopped on Ctrl+C.
// Usage (repo root): pnpm dev [--api-port N] [--web-port N] [--low-memory] [--sample] [--then <script>]
// It never shares a port and never touches a server it did not start (D84).
// Plain `pnpm dev` also restarts its own API when the back end's code changes (T102).
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import {
  buildRunning,
  createChanges,
  POLL_MS as LOOK_MS,
  restartApi,
  snapshot,
} from "./api-restart.mjs";
import {
  classify,
  describeApi,
  expectedIdentity,
  isPortHeld,
  looksLikeMaccabiWeb,
  probeHealth,
} from "./health.mjs";
import { startService, stopTree } from "./process-tree.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const READY_TIMEOUT_MS = 120_000;
const POLL_MS = 250;
const CRASH_GRACE_MS = 500;

export const USAGE = `Usage: pnpm dev [options]

  --api-port <n>     API port (default 8000)
  --web-port <n>     web port (default 3000)
  --low-memory       next build, then next start, instead of next dev
  --sample           serve the test sample (backend/.sample, rebuilt at each start), not data/
  --then <script>    low-memory, wait until ready, run \`pnpm run <script>\` in frontend/
                     against both servers, stop both, exit with its code
  --help             this text

Ports are 1024-65535 and must differ. Exit codes: 0 stopped (or --then script passed),
1 a held port, a failed start, a crashed child or a failed --then script, 2 bad arguments.`;

export class UsageError extends Error {}

/** Thrown by launch() once shutdown has begun: nothing may start after the stop snapshot. */
class Stopping extends Error {}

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

function parsePort(flag, text) {
  if (!/^\d+$/.test(text) || Number(text) < 1024 || Number(text) > 65535) {
    throw new UsageError(`${flag} must be an integer from 1024 to 65535 (got "${text}")`);
  }
  return Number(text);
}

/** Parse the command line (strict). Throws UsageError. */
export function parseCli(argv) {
  const args = argv[0] === "--" ? argv.slice(1) : argv;
  let values;
  try {
    ({ values } = parseArgs({
      args,
      allowPositionals: false,
      strict: true,
      options: {
        "api-port": { type: "string" },
        "web-port": { type: "string" },
        "low-memory": { type: "boolean" },
        sample: { type: "boolean" },
        // biome-ignore lint/suspicious/noThenProperty: the flag is named --then (parseArgs option, not a thenable)
        then: { type: "string" },
        help: { type: "boolean" },
      },
    }));
  } catch (error) {
    throw new UsageError(error instanceof Error ? error.message : String(error));
  }
  const apiPort = parsePort("--api-port", values["api-port"] ?? "8000");
  const webPort = parsePort("--web-port", values["web-port"] ?? "3000");
  if (apiPort === webPort) throw new UsageError("--api-port and --web-port must differ");
  if (values.then !== undefined && values.then.trim() === "") {
    throw new UsageError("--then needs a script name, e.g. --then e2e");
  }
  return {
    apiPort,
    webPort,
    help: values.help === true,
    sample: values.sample === true,
    thenScript: values.then,
    lowMemory: values["low-memory"] === true || values.then !== undefined,
  };
}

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

const short = (hash) => (typeof hash === "string" ? hash.slice(0, 8) : "none");

export function readyLine({ webPort, apiPort, health }) {
  return `ready  web http://localhost:${webPort}  api http://127.0.0.1:${apiPort}  data ${short(health?.data_version)}  openapi ${short(health?.openapi_sha256)}`;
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

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function pnpmCommand() {
  const exec = process.env.npm_execpath;
  if (!exec) return null;
  return /\.[cm]?js$/.test(exec)
    ? { command: process.execPath, args: [exec] }
    : { command: exec, args: [] };
}

async function main(argv) {
  let options;
  try {
    options = parseCli(argv);
  } catch (error) {
    if (!(error instanceof UsageError)) throw error;
    console.error(`${error.message}\n\n${USAGE}`);
    return 2;
  }
  if (options.help) {
    console.log(USAGE);
    return 0;
  }
  const { apiPort, webPort, lowMemory, thenScript, sample } = options;
  const frontendDir = path.join(REPO_ROOT, "frontend");
  const backendDir = path.join(REPO_ROOT, "backend");
  const nextBin = path.join(frontendDir, "node_modules", "next", "dist", "bin", "next");

  // 1. Preflight.
  if (!existsSync(nextBin)) {
    console.error("frontend dependencies are missing: run `pnpm install` in frontend/.");
    return 1;
  }
  const uvStart = startService("uv", "uv", ["--version"], {
    cwd: backendDir,
    stdout: { write() {} },
  });
  if ((await uvStart.exited) !== 0) {
    console.error("`uv` does not run: install uv (https://docs.astral.sh/uv/) and retry.");
    return 1;
  }
  const pnpm = thenScript === undefined ? null : pnpmCommand();
  if (thenScript !== undefined && pnpm === null) {
    console.error(
      "--then runs pnpm through npm_execpath, which is not set: start it as `pnpm dev --then <script>`.",
    );
    return 1;
  }
  const sampleDir = path.join(backendDir, ".sample");
  const dataDir = sample ? path.join(sampleDir, "data") : undefined;
  let expected;
  try {
    expected = expectedIdentity(REPO_ROOT, dataDir);
  } catch (error) {
    // The sample is built after the ports are checked: until then it may not exist.
    if (!sample) {
      console.error(`cannot read the checkout's identity files: ${error.message}`);
      return 1;
    }
    expected = { ...expectedIdentity(REPO_ROOT, path.join(REPO_ROOT, "data")), data_version: "" };
  }

  // 2. Ports: report every held one, then stop.
  const held = [];
  for (const [port, role] of [
    [apiPort, "api"],
    [webPort, "web"],
  ]) {
    if (await isPortHeld(port)) {
      held.push(portMessage(port, role, await inspectPort(port, role, expected)));
    }
  }
  if (held.length > 0) {
    for (const message of held) console.error(message);
    return 1;
  }

  // From here on, everything we start is tracked and stopped as a tree.
  const services = [];
  let shuttingDown = false;
  let resolveDone;
  const done = new Promise((resolve) => {
    resolveDone = resolve;
  });

  const shutdown = async (code, reason) => {
    if (shuttingDown) return;
    shuttingDown = true;
    if (reason) console.error(reason);
    await Promise.all(treesToStop(services).map((service) => stopTree(service.pid)));
    const deadline = Date.now() + 5000;
    for (const port of [apiPort, webPort]) {
      while ((await isPortHeld(port)) && Date.now() < deadline) await sleep(100);
      if (await isPortHeld(port)) {
        console.error(
          `warning: port ${port} is still held after stopping (find its PID: ${pidHint(port)}).`,
        );
      }
    }
    resolveDone(code);
  };

  for (const signal of process.platform === "win32"
    ? ["SIGINT", "SIGTERM", "SIGBREAK"]
    : ["SIGINT", "SIGTERM", "SIGHUP"]) {
    process.on(signal, () => {
      void shutdown(0, `\n${signal}: stopping`);
    });
  }

  const launch = (name, command, args, extraEnv, cwd) => {
    if (shuttingDown) throw new Stopping();
    const service = startService(name, command, args, {
      cwd,
      env: serviceEnv(process.env, extraEnv),
    });
    services.push(service);
    return service;
  };
  // A one-shot service (the build, the --then script) is forgotten once it has exited.
  const forget = (service) => {
    const index = services.indexOf(service);
    if (index !== -1) services.splice(index, 1);
  };
  // A child that exits while we are not shutting down is a crash, after a short grace: on
  // Windows Ctrl+C reaches the children too, and they can exit before our handler runs.
  // A service this loop stops on purpose is marked `replaced`: its exit is no crash.
  const watch = (name, service) => {
    void service.exited.then(async (code) => {
      await sleep(CRASH_GRACE_MS);
      if (service.replaced) return;
      await shutdown(1, `[${name}] exited with code ${code}`);
    });
  };
  const waitFor = async (name, service, check) => {
    const deadline = Date.now() + READY_TIMEOUT_MS;
    while (!shuttingDown && service.isRunning() && Date.now() < deadline) {
      const result = await check();
      if (shuttingDown) return null;
      if (result) return result;
      await sleep(POLL_MS);
    }
    if (!shuttingDown) {
      const why = service.isRunning()
        ? `did not become ready within ${READY_TIMEOUT_MS / 1000} s`
        : "exited before it was ready";
      await shutdown(1, `[${name}] ${why}`);
    }
    return null;
  };

  const apiEnv = { API_INTERNAL_URL: `http://127.0.0.1:${apiPort}` };
  const apiUrl = `http://127.0.0.1:${apiPort}`;
  const webUrl = `http://127.0.0.1:${webPort}`;

  const failed = (error) =>
    error instanceof Stopping
      ? undefined
      : shutdown(1, `dev loop failed: ${error?.stack ?? error}`);

  const run = async () => {
    // 2b. The sample (D111): rebuilt each start, from the test code, in backend/.sample.
    if (sample) {
      const build = launch(
        "sample",
        "uv",
        ["run", "python", "-m", "tests.sample", sampleDir],
        {},
        backendDir,
      );
      const code = await build.exited;
      forget(build);
      if (shuttingDown) return;
      if (code !== 0) {
        await shutdown(1, `[sample] building the sample failed (exit ${code})`);
        return;
      }
      expected = expectedIdentity(REPO_ROOT, dataDir);
    }

    // 3. Build (low memory): with no API running, as CI does (D68).
    if (lowMemory) {
      const build = launch("build", process.execPath, [nextBin, "build"], apiEnv, frontendDir);
      const code = await build.exited;
      forget(build);
      if (shuttingDown) return;
      if (code !== 0) {
        await shutdown(
          1,
          `[build] next build failed (exit ${code}). It downloads Google Fonts: offline, it fails here.`,
        );
        return;
      }
    }

    // The commands of a restart. They write only generated files, which are not watched.
    const uvApi = ["run", "--no-sync", "mp-api", "openapi"];
    const apiTypes = path.join(frontendDir, "scripts", "api-types.mjs");
    const commands = {
      "openapi-check": ["uv", [...uvApi, "--check"], backendDir],
      openapi: ["uv", uvApi, backendDir],
      "types-check": [process.execPath, [apiTypes, "--check"], frontendDir],
      types: [process.execPath, [apiTypes], frontendDir],
    };
    const runStep = async (step) => {
      const [command, args, cwd] = commands[step];
      const service = launch("restart", command, args, {}, cwd);
      const code = await service.exited;
      forget(service);
      if (shuttingDown) throw new Stopping();
      return code;
    };
    const say = (text) => console.log(`[restart] ${text}`);

    const replaceApi = async () => {
      if (api.isRunning()) {
        api.replaced = true;
        await stopTree(api.pid);
        await api.exited;
      }
      forget(api);
      const deadline = Date.now() + 10_000;
      while ((await isPortHeld(apiPort)) && Date.now() < deadline) await sleep(100);
      if (await isPortHeld(apiPort)) {
        say(`port ${apiPort} is still held: the next change tries again`);
        return;
      }
      api = launchApi("--no-sync");
      const readyBy = Date.now() + READY_TIMEOUT_MS;
      while (!shuttingDown && api.isRunning() && Date.now() < readyBy) {
        const probe = await probeHealth(apiUrl);
        if (probe.ok && probe.body?.status === "ok" && api.isRunning()) {
          watch("api", api);
          say("the API is up again");
          return;
        }
        await sleep(POLL_MS);
      }
      if (shuttingDown) return;
      // The web stays up: a failed start is a fault in the change, and the next one may mend it.
      api.replaced = true;
      if (api.isRunning()) await stopTree(api.pid);
      say("the API did not start (see above): the next change tries again");
    };

    const keepFresh = async () => {
      const changes = createChanges(atStart);
      while (!shuttingDown) {
        await sleep(LOOK_MS);
        const seen = changes.look(
          snapshot(backendDir, servedDir),
          buildRunning(servedDir),
          Date.now(),
          !api.isRunning(),
        );
        if (seen.deps) say("the back end's dependencies changed: restart `pnpm dev` by hand");
        if (seen.waiting) say("waiting for the data build to finish");
        if (seen.restart && !shuttingDown) {
          say("the back end changed: restarting the API");
          const done = await restartApi({
            ...seen.restart,
            run: runStep,
            replace: replaceApi,
            log: say,
          });
          if (done === "kept") changes.kept();
        }
      }
    };

    // 4. API. `--no-sync` for a restart: uv then never rewrites `mp-api.exe`, which Windows may
    // still hold.
    const launchApi = (...uvArgs) =>
      launch(
        "api",
        "uv",
        [
          "run",
          ...uvArgs,
          "mp-api",
          "serve",
          "--docs",
          "--port",
          String(apiPort),
          ...(dataDir === undefined ? [] : ["--data-dir", dataDir]),
        ],
        {},
        backendDir,
      );
    // Looked at before it starts, so a change made while it loads restarts it too.
    const servedDir = path.resolve(
      backendDir,
      dataDir ?? (process.env.MP_DATA_DIR || path.join(REPO_ROOT, "data")),
    );
    const atStart = snapshot(backendDir, servedDir);
    let api = launchApi();
    watch("api", api);
    const health = await waitFor("api", api, async () => {
      const probe = await probeHealth(apiUrl);
      return probe.ok && probe.body?.status === "ok" ? probe.body : null;
    });
    if (health === null) return;
    const mine = classify({ ok: true, body: health }, expected);
    if (mine.kind === "stale") {
      for (const key of mine.differs) {
        console.error(
          {
            contract:
              "warning: backend/openapi.json is out of date: run `uv run mp-api openapi`, then `pnpm api:types`.",
            data: "warning: the API's data differs from its data folder's manifest (rebuilt after it started?).",
            identity:
              "warning: the API's /api/health reports no data or contract hash (older code).",
          }[key],
        );
      }
    }

    // 5. Web, then check its /api rewrite reaches our API.
    const web = launch(
      "web",
      process.execPath,
      [nextBin, lowMemory ? "start" : "dev", "--port", String(webPort)],
      apiEnv,
      frontendDir,
    );
    watch("web", web);
    const through = await waitFor("web", web, async () => {
      const probe = await probeHealth(webUrl, 5000);
      if (!probe.ok || probe.body?.status !== "ok") return null;
      // Asked again: the API may have taken new data since it started (T132).
      const own = await probeHealth(apiUrl);
      return probe.body.data_version === own.body?.data_version &&
        probe.body.openapi_sha256 === health.openapi_sha256
        ? probe.body
        : null;
    });
    if (through === null) return;

    // 6. Ready.
    console.log(readyLine({ webPort, apiPort, health: through }));

    // 6b. Restart the API after a change. Not for a built site: it keeps its contract.
    if (!lowMemory) void keepFresh().catch(failed);

    // 7. --then <script>.
    if (thenScript !== undefined) {
      const script = launch(
        thenScript,
        pnpm.command,
        [...pnpm.args, "run", thenScript],
        { WEB_URL: webUrl },
        frontendDir,
      );
      const code = await script.exited;
      forget(script);
      await shutdown(code, code === 0 ? undefined : `[${thenScript}] failed with code ${code}`);
    }
  };

  void run().catch(failed);
  return await done;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(await main(process.argv.slice(2)));
}
