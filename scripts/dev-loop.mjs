// One command for the whole app: the API and the web, prefixed output, both stopped on Ctrl+C.
// Usage (repo root): pnpm dev [--api-port N] [--web-port N] [--own] [--low-memory] [--sample]
//                    [--then <script>]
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
import { BUILD_FOLDER_ENV, SAMPLE_FOLDER_ENV, SITES } from "./build-folder.mjs";
import { classify, expectedIdentity, isPortHeld, probeHealth } from "./health.mjs";
import { inspectPort, pidHint, pnpmCommand, portMessage } from "./preflight.mjs";
import { startService } from "./process-tree.mjs";
import { samplePicturesUrl, servePictures } from "./sample-pictures.mjs";
import { createRunner, Stopping, sleep } from "./services.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const USAGE = `Usage: pnpm dev [options]

  (no flag)          the owner's site: ${SITES.owner.web}, API ${SITES.owner.api}
  --own              an agent's own server, beside it: ${SITES.own.web}, API ${SITES.own.api}
  --sample           serve the test sample (rebuilt at each start), not data/: ${SITES.sample.web}, API ${SITES.sample.api}
  --low-memory       next build, then next start, instead of next dev: ${SITES.check.web}, API ${SITES.check.api}
  --then <script>    low-memory, wait until ready, run \`pnpm run <script>\` in frontend/
                     against both servers, stop both, exit with its code
  --api-port, --web-port <n>  other ports
  --help             this text

Ports are 1024-65535 and must differ. Exit codes: 0 stopped (or --then script passed),
1 a held port, a failed start, a crashed child or a failed --then script, 2 bad arguments.`;

export class UsageError extends Error {}

function parsePort(flag, text) {
  if (!/^\d+$/.test(text) || Number(text) < 1024 || Number(text) > 65535) {
    throw new UsageError(`${flag} must be an integer from 1024 to 65535 (got "${text}")`);
  }
  return Number(text);
}

/** The kind of server asked for. It gives the folders whatever the port, so two kinds never meet
 * (T167); on another port than the owner's, a plain loop is no owner's site. */
function siteOf({ sample, lowMemory, own, port }) {
  if (lowMemory) return "check";
  if (sample) return "sample";
  return own || Number(port ?? SITES.owner.web) !== SITES.owner.web ? "own" : "owner";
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
        own: { type: "boolean" },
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
  const sample = values.sample === true;
  const lowMemory = values["low-memory"] === true || values.then !== undefined;
  const kind = siteOf({ sample, lowMemory, own: values.own === true, port: values["web-port"] });
  const apiPort = parsePort("--api-port", values["api-port"] ?? String(SITES[kind].api));
  const webPort = parsePort("--web-port", values["web-port"] ?? String(SITES[kind].web));
  if (apiPort === webPort) throw new UsageError("--api-port and --web-port must differ");
  if (values.then !== undefined && values.then.trim() === "") {
    throw new UsageError("--then needs a script name, e.g. --then e2e");
  }
  return {
    kind,
    apiPort,
    webPort,
    help: values.help === true,
    sample,
    thenScript: values.then,
    lowMemory,
  };
}

const short = (hash) => (typeof hash === "string" ? hash.slice(0, 8) : "none");

export function readyLine({ webPort, apiPort, health }) {
  return `ready  web http://localhost:${webPort}  api http://127.0.0.1:${apiPort}  data ${short(health?.data_version)}  openapi ${short(health?.openapi_sha256)}`;
}

/** What must be there before anything starts: `{error}`, or `{pnpm}` for `--then`. */
async function preflight({ nextBin, backendDir, thenScript }) {
  if (!existsSync(nextBin)) {
    return { error: "frontend dependencies are missing: run `pnpm install` in frontend/." };
  }
  const uvStart = startService("uv", "uv", ["--version"], {
    cwd: backendDir,
    stdout: { write() {} },
  });
  if ((await uvStart.exited) !== 0) {
    return { error: "`uv` does not run: install uv (https://docs.astral.sh/uv/) and retry." };
  }
  const pnpm = thenScript === undefined ? null : pnpmCommand();
  if (thenScript !== undefined && pnpm === null) {
    return {
      error:
        "--then runs pnpm through npm_execpath, which is not set: start it as `pnpm dev --then <script>`.",
    };
  }
  return { pnpm };
}

/** A line for every held port, so that all are told at once. */
async function heldPorts({ kind, apiPort, webPort }, expected) {
  // Two of one kind share their folders whatever the port; the owner's loop on another port is no
  // owner's site (`siteOf`), so there the port helps.
  const otherWay =
    kind === "owner" ? undefined : "wait: another port would build in the same folders";
  const held = [];
  for (const [port, role] of [
    [apiPort, "api"],
    [webPort, "web"],
  ]) {
    if (await isPortHeld(port)) {
      const holder = await inspectPort(port, role, expected);
      held.push(portMessage(port, role, holder, process.platform, otherWay));
    }
  }
  return held;
}

/** After the stop: the ports should be free again. */
async function waitForFreePorts(ports) {
  const deadline = Date.now() + 5000;
  for (const port of ports) {
    while ((await isPortHeld(port)) && Date.now() < deadline) await sleep(100);
    if (await isPortHeld(port)) {
      console.error(
        `warning: port ${port} is still held after stopping (find its PID: ${pidHint(port)}).`,
      );
    }
  }
}

function warnStale(differs) {
  const warnings = {
    contract:
      "warning: backend/openapi.json is out of date: run `uv run mp-api openapi`, then `pnpm api:types`.",
    data: "warning: the API's data differs from its data folder's manifest (rebuilt after it started?).",
    identity: "warning: the API's /api/health reports no data or contract hash (older code).",
  };
  for (const key of differs) console.error(warnings[key]);
}

/** A failure of the loop itself stops the run; `Stopping` only says it already stops. */
const failed = (runner) => (error) =>
  error instanceof Stopping
    ? undefined
    : runner.shutdown(1, `dev loop failed: ${error?.stack ?? error}`);

/** Restarts the API after a change of the back end (T102), until the run stops. */
async function keepApiFresh(runner, { api: first, launchApi, apiPort, apiUrl, watched }) {
  const { backendDir, frontendDir, servedDir, atStart } = watched;
  let api = first;
  // The commands of a restart. They write only generated files, which are not watched.
  const uvApi = ["run", "--no-sync", "mp-api", "openapi"];
  const apiTypes = path.join(frontendDir, "scripts", "api-types.mjs");
  const commands = {
    "openapi-check": ["uv", [...uvApi, "--check"], backendDir],
    openapi: ["uv", uvApi, backendDir],
    "types-check": [process.execPath, [apiTypes, "--check"], frontendDir],
    types: [process.execPath, [apiTypes], frontendDir],
  };
  const runStep = (step) => {
    const [command, args, cwd] = commands[step];
    return runner.run("restart", command, args, { cwd });
  };
  const say = (text) => console.log(`[restart] ${text}`);

  const replaceApi = async () => {
    await runner.stop(api);
    const deadline = Date.now() + 10_000;
    while ((await isPortHeld(apiPort)) && Date.now() < deadline) await sleep(100);
    if (await isPortHeld(apiPort)) {
      say(`port ${apiPort} is still held: the next change tries again`);
      return;
    }
    api = launchApi("--no-sync");
    const up = await runner.poll(api, async () => {
      const probe = await probeHealth(apiUrl);
      return probe.ok && probe.body?.status === "ok" && api.isRunning();
    });
    if (up) {
      runner.watch("api", api);
      say("the API is up again");
      return;
    }
    if (runner.stopping) return;
    // The web stays up: a failed start is a fault in the change, and the next one may mend it.
    await runner.stop(api);
    say("the API did not start (see above): the next change tries again");
  };

  const changes = createChanges(atStart);
  while (!runner.stopping) {
    await sleep(LOOK_MS);
    const seen = changes.look(
      snapshot(backendDir, servedDir),
      buildRunning(servedDir),
      Date.now(),
      !api.isRunning(),
    );
    if (seen.deps) say("the back end's dependencies changed: restart `pnpm dev` by hand");
    if (seen.waiting) say("waiting for the data build to finish");
    if (seen.restart && !runner.stopping) {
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
}

/** Everything that runs once the ports are free; it ends only for `--then`. */
async function serve(runner, options, { frontendDir, backendDir, nextBin, pnpm, expected }) {
  const { apiPort, webPort, lowMemory, thenScript, sample } = options;
  const site = SITES[options.kind];
  const sampleDir = path.join(backendDir, site.sample ?? "");
  const dataDir = sample ? path.join(sampleDir, "data") : undefined;
  const apiUrl = `http://127.0.0.1:${apiPort}`;
  const webUrl = `http://127.0.0.1:${webPort}`;
  // The sample asks no outside network: its pictures come from a local server (T53), whatever
  // `frontend/.env.local` says.
  const webEnv = {
    API_INTERNAL_URL: apiUrl,
    [BUILD_FOLDER_ENV]: site.folder,
    ...(sample && { PICTURES_URL: samplePicturesUrl(webPort), SITE_URL: webUrl }),
  };
  let identity = expected;

  // 2b. The sample (D111): rebuilt each start, from the test code.
  if (sample) {
    const code = await runner.run(
      "sample",
      "uv",
      ["run", "python", "-m", "tests.sample", sampleDir],
      {
        cwd: backendDir,
      },
    );
    if (code !== 0) {
      await runner.shutdown(1, `[sample] building the sample failed (exit ${code})`);
      return;
    }
    identity = expectedIdentity(REPO_ROOT, dataDir);
    await servePictures(samplePicturesUrl(webPort));
  }

  // 3. Build (low memory): with no API running, as CI does (D68).
  if (lowMemory) {
    const code = await runner.run("build", process.execPath, [nextBin, "build"], {
      cwd: frontendDir,
      env: webEnv,
    });
    if (code !== 0) {
      await runner.shutdown(
        1,
        `[build] next build failed (exit ${code}). It downloads Google Fonts: offline, it fails here.`,
      );
      return;
    }
  }

  // 4. API. `--no-sync` for a restart: uv then never rewrites `mp-api.exe`, which Windows may
  // still hold.
  const launchApi = (...uvArgs) =>
    runner.launch(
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
      { cwd: backendDir },
    );
  // Looked at before it starts, so a change made while it loads restarts it too.
  const servedDir = path.resolve(
    backendDir,
    dataDir ?? (process.env.MP_DATA_DIR || path.join(REPO_ROOT, "data")),
  );
  const atStart = snapshot(backendDir, servedDir);
  const api = launchApi();
  runner.watch("api", api);
  const health = await runner.waitFor("api", api, async () => {
    const probe = await probeHealth(apiUrl);
    return probe.ok && probe.body?.status === "ok" ? probe.body : null;
  });
  if (health === null) return;
  const mine = classify({ ok: true, body: health }, identity);
  if (mine.kind === "stale") warnStale(mine.differs);

  // 5. Web, then check its /api rewrite reaches our API.
  const web = runner.launch(
    "web",
    process.execPath,
    [nextBin, lowMemory ? "start" : "dev", "--port", String(webPort)],
    { cwd: frontendDir, env: webEnv },
  );
  runner.watch("web", web);
  const through = await runner.waitFor("web", web, async () => {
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
  if (!lowMemory) {
    const watched = { backendDir, frontendDir, servedDir, atStart };
    void keepApiFresh(runner, { api, launchApi, apiPort, apiUrl, watched }).catch(failed(runner));
  }

  // 7. --then <script>.
  if (thenScript !== undefined) {
    const code = await runner.run(thenScript, pnpm.command, [...pnpm.args, "run", thenScript], {
      cwd: frontendDir,
      env: { WEB_URL: webUrl, [BUILD_FOLDER_ENV]: site.folder, [SAMPLE_FOLDER_ENV]: site.sample },
    });
    await runner.shutdown(
      code,
      code === 0 ? undefined : `[${thenScript}] failed with code ${code}`,
    );
  }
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
  const { kind, apiPort, webPort, thenScript, sample } = options;
  const frontendDir = path.join(REPO_ROOT, "frontend");
  const backendDir = path.join(REPO_ROOT, "backend");
  const nextBin = path.join(frontendDir, "node_modules", "next", "dist", "bin", "next");

  // 1. Preflight.
  const { error: problem, pnpm } = await preflight({ nextBin, backendDir, thenScript });
  if (problem) {
    console.error(problem);
    return 1;
  }
  let expected;
  try {
    const dataDir = sample ? path.join(backendDir, SITES[kind].sample, "data") : undefined;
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
  const held = await heldPorts(options, expected);
  if (held.length > 0) {
    for (const message of held) console.error(message);
    return 1;
  }

  // From here on, everything we start is tracked and stopped as a tree.
  const runner = createRunner({ afterStop: () => waitForFreePorts([apiPort, webPort]) });
  for (const signal of process.platform === "win32"
    ? ["SIGINT", "SIGTERM", "SIGBREAK"]
    : ["SIGINT", "SIGTERM", "SIGHUP"]) {
    process.on(signal, () => {
      void runner.shutdown(0, `\n${signal}: stopping`);
    });
  }
  void serve(runner, options, { frontendDir, backendDir, nextBin, pnpm, expected }).catch(
    failed(runner),
  );
  return await runner.done;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(await main(process.argv.slice(2)));
}
