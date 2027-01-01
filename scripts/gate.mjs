// The quality gate in one command (T102): the back end beside `pnpm check` and the build of one site
// on the sample, on which what the pages weigh (T155) and then the browser tests run (T178).
// Usage (repo root): pnpm gate [<spec>...] [--speed] [--full] [--force]
//   `print shell`: of the browser tests only the files named and those changed since the last commit;
//   GitHub runs them all after the push (D212). `--speed` adds the speed check, for the health
//   review (D218); `--full` runs that and every browser test.
//   A named file of a kind of page narrows `pages`, `large-text` and `focus` to that kind.
// A step that passes leaves a stamp of the files it reads in `.gate/`; until one of them changes it
// is not run again (T140). Of the browser tests, only the files that changed or did not pass (T157).
// It serves on ports of its own and builds in a folder of its own (`build-folder.mjs`), beside every
// other server, and stops only what it started.
import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  copyFileSync,
  createWriteStream,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { BUILD_FOLDER_ENV, SAMPLE_FOLDER_ENV, SITES } from "./build-folder.mjs";
import { expectedIdentity, isPortHeld } from "./health.mjs";
import { inspectPort, pnpmCommand, portMessage } from "./preflight.mjs";
import { startService, stopTree } from "./process-tree.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEV_LOOP = path.join(REPO_ROOT, "scripts", "dev-loop.mjs");
const TAIL_LINES = 30;
/** What the dev loop gives a `--then` script, for the steps on the site the gate keeps up. */
const SITE_ENV = {
  WEB_URL: `http://127.0.0.1:${SITES.check.web}`,
  [BUILD_FOLDER_ENV]: SITES.check.folder,
  [SAMPLE_FOLDER_ENV]: SITES.check.sample,
};
/** The files of browser tests that go over every page of `e2e/targets.ts`. */
const BY_KIND = new Set(["pages.spec.ts", "large-text.spec.ts", "focus.spec.ts"]);

/** The kinds of page in the text of `e2e/targets.ts`: plain Node cannot import it. */
export const pageKinds = (text) => [
  ...new Set([...text.matchAll(/\bkind: "([a-z-]+)"/g)].map((match) => match[1])),
];

/** The kinds the named files are of: `season.spec.ts` and `season-tables.spec.ts` name `season`. */
export const namedKinds = (kinds, named) =>
  kinds.filter((kind) =>
    named.some((name) => name === `${kind}.spec.ts` || name.startsWith(`${kind}-`)),
  );

/** Docs, the agents' rules, every `CLAUDE.md` and the root `*.md` may change beside a run; the record
 * of the weights is written by one (T168). */
export function isStamped(file) {
  if (file === "frontend/scripts/page-record.json") return false;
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
  "frontend/src/lib/collectibles/pictures.json",
  "frontend/src/lib/library/covers.json",
]);

/** Of the steps with a site, the only one that reads the file: a changed limit runs that one again. */
const READ_BY_ONE = {
  "frontend/e2e/weight.spec.ts": "weight",
  "frontend/scripts/page-weight.mjs": "weight",
  "frontend/scripts/page-limits.mjs": "speed",
};
const isOthers = (file, step) => (READ_BY_ONE[file] ?? step) !== step;

/** The site on the sample, which `backend/tests/` builds without reading `data/`. */
const isNotSample = (file) =>
  isTest(file) || file.startsWith("data/") || file.startsWith(".github/");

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
  // One file of the browser tests: no other one is read.
  weight: (file) =>
    isNotSample(file) ||
    isOthers(file, "weight") ||
    /^frontend\/e2e\/(?!weight\.)[^/]+\.spec\.ts$/.test(file),
  // The site on the committed data: the sample's code is not in it. It has no picture address
  // (`gateEnv`), so a photo sync, which changes only the lists, changes nothing it measures.
  speed: (file) =>
    isTest(file) ||
    PHOTO_LISTS.has(file) ||
    isOthers(file, "speed") ||
    file.startsWith("frontend/e2e/") ||
    file.startsWith("backend/tests/") ||
    file.startsWith(".github/"),
  e2e: (file) => isNotSample(file) || isOthers(file, "e2e"),
};
export const STEPS = Object.keys(SKIPS);

/** The gate's own last line, always, whatever a log's tail said before it (under a failure pnpm adds
 * one of its own, `ELIFECYCLE`). `why`: the step that failed or the reason nothing passed, null when
 * all did. */
export const verdict = (why) => (why === null ? "gate: PASSED" : `gate: FAILED (${why})`);

/** The table at the end: each step's result, or why it did not run. `specs`: the files of browser
 * tests that ran and how many were left out, or null when that step was not reached. */
export function summaryLines({ results, todo, due, specs }) {
  const state = (name) => {
    const result = results.find((entry) => entry.name === name);
    if (name === "e2e" && specs?.ran.length === 0)
      return "NONE RAN: none named, or those named had passed";
    if (result) return `${result.passed ? "passed" : "FAILED"}  ${result.seconds} s`;
    if (todo.includes(name)) return "not run";
    return due.includes(name) ? "not asked for" : "passed before";
  };
  const left = specs?.left > 0 ? `; ${specs.left} files left to GitHub` : "";
  return STEPS.map((name) => `  ${name.padEnd(9)} ${state(name)}${name === "e2e" ? left : ""}`);
}

const FLAGS = ["--speed", "--full", "--force"];

/** The arguments, or null when they are wrong. `named`: the files of browser tests to run beside the
 * changed ones, or null for all of them. `steps`: those asked for. */
export function parseArgs(argv) {
  const args = argv[0] === "--" ? argv.slice(1) : argv;
  const flags = args.filter((arg) => arg.startsWith("-"));
  const names = args.filter((arg) => !arg.startsWith("-"));
  const full = flags.includes("--full");
  if (flags.some((flag) => !FLAGS.includes(flag)) || (full && names.length > 0)) return null;
  return {
    force: flags.includes("--force"),
    named: full ? null : names.map((name) => `${name.replace(/\.spec\.ts$/, "")}.spec.ts`),
    steps: STEPS.filter((step) => step !== "speed" || full || flags.includes("--speed")),
  };
}

/** Of the files of tests left to run, those named or changed (paths). */
export const askedSpecs = (left, named, changed) => {
  const wanted = new Set([...named, ...changed.map((file) => SPEC.exec(file)?.[1])]);
  return left.filter((name) => wanted.has(name));
};

const run = promisify(execFile);

const hash = (entries) => createHash("sha256").update(entries.join("\n")).digest("hex");

/**
 * The files of the working tree with their hashes (`entry`), untracked ones included. Taken from a
 * throwaway copy of the index, so the real one is untouched and a commit changes nothing.
 */
async function treeFiles(root, workDir) {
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
    return listed
      .split("\0")
      .filter((entry) => entry !== "")
      .map((entry) => ({ entry, file: entry.slice(entry.indexOf("\t") + 1) }))
      .filter(({ file }) => isStamped(file));
  } finally {
    rmSync(copy, { force: true });
  }
}

/** The files of tests that differ from the last commit, new ones included. */
async function changedFiles(root) {
  const git = async (...args) =>
    (await run("git", [...args, "-z", "--", "frontend/e2e"], { cwd: root })).stdout.split("\0");
  return [
    ...(await git("diff", "--name-only", "HEAD")),
    ...(await git("ls-files", "--others", "--exclude-standard")),
  ];
}

const readBy = (step, files) => files.filter(({ file }) => !SKIPS[step](file));

/** Per step, a hash of the files it reads. */
export async function treeStamps(root, workDir = path.join(root, ".gate")) {
  const files = await treeFiles(root, workDir);
  return Object.fromEntries(
    STEPS.map((step) => [step, hash(readBy(step, files).map(({ entry }) => entry))]),
  );
}

const SPEC = /^frontend\/e2e\/([^/]+\.spec\.ts)$/;

/** What the step `e2e` reads in two parts: each file of tests by its name, and `site`, all the rest.
 * A file narrowed to `kinds` of page is another file: its pass is none for other pages. */
export async function treeSpecs(root, workDir = path.join(root, ".gate"), kinds = []) {
  const files = readBy("e2e", await treeFiles(root, workDir));
  const specs = {};
  const rest = [];
  for (const { file, entry } of files) {
    const name = SPEC.exec(file)?.[1];
    if (name === undefined) rest.push(entry);
    else specs[name] = hash(BY_KIND.has(name) ? [entry, ...kinds] : [entry]);
  }
  return { site: hash(rest), specs };
}

const passedFile = (workDir) => path.join(workDir, "e2e-passed.json");

/** The files of tests that passed, as they were then, and the site they passed on; null: none. */
export function readPassed(workDir) {
  try {
    return JSON.parse(readFileSync(passedFile(workDir), "utf8"));
  } catch {
    return null;
  }
}

/** The files of tests to run: those that changed or did not pass, all of them on another site. */
export function specsToRun(now, passed) {
  const all = Object.keys(now.specs);
  if (passed?.site !== now.site) return all;
  const left = all.filter((name) => passed.specs[name] !== now.specs[name]);
  // The step is asked for and no file says why (one was deleted): nothing is assumed.
  return left.length > 0 ? left : all;
}

/**
 * The files whose pass is kept after a run that was to run `left`, from its Playwright JSON report.
 * After a failure: those whose every test ran and passed (a skipped one did not). None when the
 * report has other files than `left` (one in a folder has no name of its own here), or when no file
 * explains the failure.
 */
export function goodSpecs(report, left, passed) {
  const tests = (suite) => [
    ...(suite.specs ?? []).flatMap((spec) => spec.tests),
    ...(suite.suites ?? []).flatMap(tests),
  ];
  const seen = new Set(report.suites.map(({ file }) => file));
  if (seen.size !== left.length || !left.every((name) => seen.has(name))) return [];
  if (passed) return left;
  if ((report.errors ?? []).length > 0) return [];
  const clean = report.suites.filter((suite) => {
    const all = tests(suite);
    return all.length > 0 && all.every(({ status }) => status === "expected");
  });
  return clean.length < left.length ? clean.map(({ file }) => file) : [];
}

/** The older passes that stand while the files `left` run: one that starts has not passed. */
export function passedBefore(now, older, left) {
  const specs = older?.site === now.site ? { ...older.specs } : {};
  for (const name of left) delete specs[name];
  return { site: now.site, specs };
}

/**
 * Those and the files that passed in the run (`good`). Nothing is added when the site changed under
 * the run, nor for a file of tests that changed.
 */
export function passedAfter({ before, after, standing, good }) {
  if (before.site !== after.site) return standing;
  const added = good.filter((name) => before.specs[name] === after.specs[name]);
  const specs = Object.fromEntries(added.map((name) => [name, before.specs[name]]));
  return { site: standing.site, specs: { ...standing.specs, ...specs } };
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
 * `takeBefore`: the files as they were when what the step runs on was built.
 */
export async function runStamped(step, workDir, takeStamps, runStep, takeBefore = takeStamps) {
  const stamp = async (take) => {
    try {
      return (await take())[step];
    } catch (error) {
      console.error(`${step}: its files could not be read, so no stamp: ${error.message}`);
      return null;
    }
  };
  keepStamp(workDir, step, null);
  const before = await stamp(takeBefore);
  const passed = await runStep();
  if (passed && before !== null && (await stamp(takeStamps)) === before)
    keepStamp(workDir, step, before);
  return passed;
}

/** The table of the step `weight` in its log: each page and the KB it has left. */
export const roomLines = (log) =>
  (log.match(/\broom +-?[\d.]+ KB .*/g) ?? []).map((line) => `  ${line}`).join("\n");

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

/** The environment of the steps: nothing from the caller may shrink or redirect a check. No address
 * of the pictures, not even the one in `frontend/.env.local`: a check asks no outside network (T53;
 * the dev loop gives the sample a local one). */
export function gateEnv(env) {
  const { MP_DATA_DIR, E2E_FILES, E2E_REPORT, E2E_PAGES, ...kept } = env;
  return { ...kept, PICTURES_URL: "" };
}

async function refusal() {
  const expected = expectedIdentity(REPO_ROOT);
  for (const [port, role] of [
    [SITES.check.api, "api"],
    [SITES.check.web, "web"],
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
  const args = parseArgs(argv);
  if (args === null) {
    console.error("Usage: pnpm gate [<spec>...] [--speed] [--full] [--force]");
    return "wrong usage";
  }
  const { force, named, steps } = args;
  const files = readdirSync(path.join(REPO_ROOT, "frontend", "e2e"));
  const unknown = (named ?? []).filter((name) => !files.includes(name));
  if (unknown.length > 0) {
    console.error(`no such file of browser tests: ${unknown.join(", ")}`);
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
  let todo = steps;
  let specs = null;
  const targets = path.join(REPO_ROOT, "frontend", "e2e", "targets.ts");
  const kinds = namedKinds(pageKinds(readFileSync(targets, "utf8")), named ?? []);
  const takeStamps = () => treeStamps(REPO_ROOT, workDir);
  const step = async (name, commands, runStep = runCommands, built) =>
    // Its files passed already.
    !todo.includes(name) ||
    runStamped(
      name,
      workDir,
      takeStamps,
      () => runStep(name, commands),
      built && (async () => built),
    );
  /** The files of browser tests to run, said before the site is built: with none it is not needed. */
  const planSpecs = async () => {
    const before = await treeSpecs(REPO_ROOT, workDir, kinds);
    const older = readPassed(workDir);
    const due = specsToRun(before, older);
    const left = named === null ? due : askedSpecs(due, named, await changedFiles(REPO_ROOT));
    return { before, older, due, left };
  };
  let plan = null;
  /** The browser tests: only the files left to run, and what passed is kept when others fail. */
  const runSpecs = async (name, commands) => {
    const { before, older, due, left } = plan;
    const all = Object.keys(before.specs);
    specs = { ran: left, left: due.length - left.length };
    if (left.length === 0) return true;
    const standing = passedBefore(before, older, left);
    const keep = (passes) => writeFileSync(passedFile(workDir), JSON.stringify(passes), "utf8");
    keep(standing);
    const some = left.length < all.length;
    if (some) {
      console.log(
        `${name}: ${left.join(", ")} (the other ${all.length - left.length} files ${named === null ? "passed" : "passed already or run on GitHub"})`,
      );
    }
    const narrowed = left.filter((file) => kinds.length > 0 && BY_KIND.has(file));
    if (narrowed.length > 0) {
      console.log(`${name}: ${narrowed.join(", ")} open only the pages of: ${kinds.join(", ")}`);
    }
    const report = path.join(workDir, "e2e-report.json");
    rmSync(report, { force: true });
    const passed = await runCommands(name, commands, {
      ...SITE_ENV,
      ...(kinds.length > 0 && { E2E_PAGES: kinds.join(" ") }),
      // Not named when all run: Playwright's own search finds a file this script does not know.
      ...(some && { E2E_FILES: left.join(" ") }),
      E2E_REPORT: report,
    });
    let good = [];
    try {
      good = goodSpecs(JSON.parse(readFileSync(report, "utf8")), left, passed);
      const after = await treeSpecs(REPO_ROOT, workDir, kinds);
      keep(passedAfter({ before, after, standing, good }));
    } catch (error) {
      // Stopped before it wrote a report.
      console.error(`${name}: what passed was not kept: ${error.message}`);
    }
    // Playwright says nothing of a named file it did not find.
    if (!passed || !some || good.length === left.length) return passed;
    console.error(`${name}: not every file named above ran (${path.relative(REPO_ROOT, report)})`);
    results.find((entry) => entry.name === name).passed = false;
    return false;
  };
  const runCommands = async (name, commands, env = {}) => {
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
        env: { ...gateEnv(process.env), ...env },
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

  /** Builds the sample and the site once and keeps them up; a failed or dead one is a result. */
  const startSite = async () => {
    const log = path.join(workDir, "site.log");
    const out = createWriteStream(log);
    const started = Date.now();
    console.log(`site: building (log ${path.relative(REPO_ROOT, log)})`);
    let sayReady;
    const ready = new Promise((resolve) => {
      sayReady = resolve;
    });
    const service = startService("site", process.execPath, [DEV_LOOP, "--sample", "--low-memory"], {
      cwd: REPO_ROOT,
      env: gateEnv(process.env),
      stdout: {
        write(line) {
          out.write(line);
          if (line.startsWith("[site] ready ")) sayReady(true);
        },
      },
      stderr: out,
    });
    running.add(service);
    const up = await Promise.race([ready, service.exited.then(() => false)]);
    const seconds = Math.round((Date.now() - started) / 1000);
    const fail = () => {
      if (interrupted || results.some((entry) => entry.name === "site")) return;
      console.log(`site: FAILED after ${Math.round((Date.now() - started) / 1000)} s`);
      results.push({ name: "site", passed: false, seconds, log });
    };
    if (up) console.log(`site: ready in ${seconds} s`);
    else fail();
    return {
      /** Still serving? A step is not started on a dead site, and one that failed on it says so. */
      async alive() {
        const held =
          up &&
          service.isRunning() &&
          (await isPortHeld(SITES.check.web)) &&
          (await isPortHeld(SITES.check.api));
        if (!held) fail();
        return held;
      },
      async stop() {
        if (service.isRunning()) await stopTree(service.pid);
        await service.exited;
        running.delete(service);
        await new Promise((resolve) => out.end(resolve));
        const deadline = Date.now() + 10_000;
        for (const port of [SITES.check.web, SITES.check.api]) {
          while ((await isPortHeld(port)) && Date.now() < deadline) {
            await new Promise((resolve) => setTimeout(resolve, 100));
          }
        }
      },
    };
  };

  const uv = (...uvArgs) => ["uv", ["run", ...uvArgs], "backend"];
  const script = (name) => [[pnpm.command, [...pnpm.args, "run", name], "frontend"]];

  /**
   * The steps on the site, which is built at once beside the two halves: the weights as soon as it
   * is ready, the browser tests once the front end's check passed. `built`: the files it was built
   * from. True when every step asked for passed.
   */
  const onSite = async ({ built, front, backFailed }) => {
    const weighs = todo.includes("weight");
    const tests = todo.includes("e2e") && plan.left.length > 0;
    const site = (weighs || tests) && !interrupted ? await startSite() : null;
    try {
      if (weighs) {
        if (!(await site?.alive())) return false;
        const onIt = (name, commands) => runCommands(name, commands, SITE_ENV);
        const weighed = await step("weight", script("weight"), onIt, built);
        console.log(roomLines(readFileSync(path.join(workDir, "weight.log"), "utf8")));
        if (!weighed) {
          await site.alive();
          return false;
        }
      }
      if (!todo.includes("e2e")) return true;
      // Not after the back end's tests: beside them the whole was 240 s, after them 275 (T178).
      if (!(await front) || backFailed() || interrupted) return false;
      if (tests && !(await site?.alive())) return false;
      const commands = script("e2e:rest");
      // Some of the files are no pass of the step: no stamp.
      const passed =
        named !== null
          ? await runSpecs("e2e", commands)
          : await step("e2e", commands, runSpecs, built);
      if (!passed) await site?.alive();
      return passed;
    } finally {
      await site?.stop();
    }
  };

  try {
    const stamps = await takeStamps();
    const due = force ? STEPS : stepsToRun(stamps, workDir);
    todo = due.filter((name) => steps.includes(name));
    if (todo.length === 0) {
      const left = due.length > 0 ? ` Not asked for: ${due.join(", ")}.` : "";
      console.log(
        `gate: this tree has already passed; nothing to run (\`--force\` runs it anyway).${left}`,
      );
      return null;
    }
    const skipped = STEPS.filter((name) => !due.includes(name));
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
    if (force) rmSync(passedFile(workDir), { force: true });
    if (todo.includes("e2e")) plan = await planSpecs();

    // Each half finishes even if the other fails.
    let failedBack = false;
    const back = step("backend", [
      uv("ruff", "check", "."),
      uv("ruff", "format", "--check", "."),
      uv("mypy"),
      uv("pytest", "-n", "6", "--dist", "loadgroup"),
      uv("mp-data", "check"),
    ]).then((ok) => {
      failedBack = !ok;
      return ok;
    });
    const front = step("frontend", script("check"));
    const site = onSite({ built: stamps, front, backFailed: () => failedBack });
    let passed = (await Promise.all([back, front, site])).every(Boolean);
    let refusedLate = false;
    // Last and alone: it is a measure, on a build of its own.
    if (passed && todo.includes("speed")) {
      // Asked again: another server may have started meanwhile.
      const late = await refusal();
      if (late) {
        console.error(late);
        refusedLate = true;
        passed = false;
      } else {
        const speed = [process.execPath, [DEV_LOOP, "--then", "speed"], "."];
        passed = await step("speed", [speed]);
      }
    }

    console.log(`\ngate summary\n${summaryLines({ results, todo, due, specs }).join("\n")}`);
    for (const failed of results.filter((entry) => !entry.passed)) {
      const tail = readFileSync(failed.log, "utf8").trimEnd().split("\n").slice(-TAIL_LINES);
      console.log(`\nlast lines of ${path.relative(REPO_ROOT, failed.log)}\n${tail.join("\n")}`);
    }
    if (interrupted) return "stopped";
    if (!passed) {
      const failed = results.filter((entry) => !entry.passed).map((entry) => entry.name);
      return refusedLate ? "refused to go on" : failed.join(", ");
    }
    // `frontend` reads every file, so a change during the run still shows without `e2e`.
    const changed = stepsToRun(await takeStamps(), workDir).filter(
      (name) => steps.includes(name) && (named === null || name !== "e2e"),
    );
    if (changed.length > 0) {
      console.error(
        `every step passed, but files changed during the run (or could not be read), so there is no stamp for: ${changed.join(", ")}. Run it again.`,
      );
      return "files changed during the run";
    }
    return null;
  } finally {
    // After an error of the gate itself too: nothing it started stays up, and nothing more starts.
    interrupted = true;
    await Promise.all([...running].map((service) => stopTree(service.pid)));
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
