import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  askedSpecs,
  gateEnv,
  isStamped,
  keepStamp,
  namedKinds,
  pageKinds,
  parseArgs,
  roomLines,
  runStamped,
  SKIPS,
  STEPS,
  stepsToRun,
  summaryLines,
  takeLock,
  treeStamps,
  verdict,
} from "./gate.mjs";

let root;
const write = (file, text) => {
  mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  writeFileSync(path.join(root, file), text);
};
const git = (...args) => execFileSync("git", args, { cwd: root, stdio: "pipe" }).toString();
const commit = () =>
  git("-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", "commit", "-qm.");

beforeAll(() => {
  root = mkdtempSync(path.join(os.tmpdir(), "mp-gate-"));
  git("init", "-q");
  write(".gitignore", ".gate/\n");
  write("src/a.py", "a = 1\n");
  write("data/raw.json", "[1]\n");
  git("add", "-A");
  commit();
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

/** The step that reads every file. */
const treeStamp = async (dir) => (await treeStamps(dir)).frontend;

describe("treeStamps", () => {
  it("can be taken twice at the same moment", async () => {
    const [one, two] = await Promise.all([treeStamps(root), treeStamps(root)]);
    expect(one).toEqual(two);
  }, 60_000);

  it("changes with a source, data or untracked file, not with a doc, a commit or a staging", async () => {
    const first = await treeStamp(root);
    write("docs/roadmap.md", "x");
    write(".claude/agents/x.md", "x");
    write("CLAUDE.md", "x");
    expect(await treeStamp(root)).toBe(first);

    write("src/a.py", "a = 2\n"); // the same size as before
    const changed = await treeStamp(root);
    expect(changed).not.toBe(first);
    write("data/raw.json", "[2]\n");
    const data = await treeStamp(root);
    expect(data).not.toBe(changed);
    write("src/new.py", "");
    const untracked = await treeStamp(root);
    expect(untracked).not.toBe(data);

    const index = readFileSync(path.join(root, ".git", "index"));
    expect(await treeStamp(root)).toBe(untracked);
    expect(readFileSync(path.join(root, ".git", "index")).equals(index)).toBe(true);
    expect(git("status", "--porcelain")).toContain("?? src/new.py");

    git("add", "-A");
    commit();
    expect(await treeStamp(root)).toBe(untracked);
    rmSync(path.join(root, "src", "new.py"));
    expect(await treeStamp(root)).not.toBe(untracked);
  }, 60_000);
});

describe("the steps", () => {
  it.each([
    ["frontend/e2e/tabs.spec.ts", ["frontend", "e2e"]],
    ["frontend/src/lib/cx.test.ts", ["frontend"]],
    ["frontend/src/lib/cx.ts", ["frontend", "weight", "speed", "e2e"]],
    ["frontend/e2e/sound.ts", ["frontend", "weight", "e2e"]],
    // A changed limit runs only the step that holds it.
    ["frontend/scripts/page-limits.mjs", ["frontend", "speed"]],
    ["frontend/scripts/page-weight.mjs", ["frontend", "weight"]],
    ["frontend/e2e/weight.spec.ts", ["frontend", "weight"]],
    ["frontend/pnpm-lock.yaml", ["frontend", "weight", "speed", "e2e"]],
    ["backend/tests/api/test_cache.py", ["backend", "frontend"]],
    ["backend/tests/sample_songs.py", ["backend", "frontend", "weight", "e2e"]],
    ["backend/tests/dataset/helpers.py", ["backend", "frontend", "weight", "e2e"]],
    ["backend/src/maccabipedia/paths.py", STEPS],
    ["backend/openapi.json", STEPS],
    ["data/static/people.json", ["backend", "frontend", "speed"]],
    [".github/workflows/frontend.yml", ["frontend"]],
    // The commands of every step, and a file nobody thought of.
    ["scripts/gate.mjs", STEPS],
    ["scripts/dev-loop.mjs", ["frontend", "weight", "speed", "e2e"]],
    ["scripts/services.test.mjs", ["frontend"]],
    ["package.json", STEPS],
    ["new/file.txt", STEPS],
  ])("%s is read by %j", (file, steps) => {
    expect(STEPS.filter((step) => !SKIPS[step](file))).toEqual(steps);
  });

  it("run again only when a file they read changed, or their last run did not pass", async () => {
    const workDir = path.join(root, ".gate");
    const passAll = async () => {
      const stamps = await treeStamps(root);
      for (const step of STEPS) keepStamp(workDir, step, stamps[step]);
    };
    const todo = async () => stepsToRun(await treeStamps(root), workDir);
    expect(await todo()).toEqual(STEPS);
    await passAll();
    expect(await todo()).toEqual([]);

    write("frontend/e2e/a.spec.ts", "1");
    expect(await todo()).toEqual(["frontend", "e2e"]);
    await passAll();
    write("backend/src/x.py", "1");
    expect(await todo()).toEqual(STEPS);

    await passAll();
    keepStamp(workDir, "speed", null);
    expect(await todo()).toEqual(["speed"]);
  }, 60_000);
});

describe("the stamp of the browser tests", () => {
  const stamp = async (specs, kinds = []) =>
    (await treeStamps(root, undefined, { specs, kinds })).e2e;

  it("is of the files asked for and the site, not of the other files of tests", async () => {
    write("frontend/e2e/a.spec.ts", "1");
    write("frontend/e2e/b.spec.ts", "1");
    const first = await stamp(["a.spec.ts"]);
    expect(await stamp(["b.spec.ts"])).not.toBe(first);
    write("frontend/e2e/b.spec.ts", "2");
    expect(await stamp(["a.spec.ts"])).toBe(first);
    write("frontend/e2e/a.spec.ts", "2");
    const changed = await stamp(["a.spec.ts"]);
    expect(changed).not.toBe(first);
    write("frontend/e2e/sound.ts", "2"); // a helper is read by all of them
    expect(await stamp(["a.spec.ts"])).not.toBe(changed);
  }, 60_000);

  it("is another for other kinds of page", async () => {
    const coach = await stamp(["pages.spec.ts"], ["coach"]);
    expect(await stamp(["pages.spec.ts"], ["song"])).not.toBe(coach);
    expect(await stamp(["pages.spec.ts"])).not.toBe(coach);
  }, 60_000);

  it("changes with the build's local settings, which git does not hold", async () => {
    write(".gitignore", ".gate/\n.env.*\n");
    const before = await stamp([]);
    write("frontend/.env.local", "A=1");
    expect(await stamp([])).not.toBe(before);
  }, 60_000);
});

describe("what the gate is asked for", () => {
  const short = STEPS.filter((step) => step !== "speed");

  it("is every step but the speed check, and the files of browser tests named", () => {
    const named = ["print.spec.ts", "shell.spec.ts"];
    expect(parseArgs(["print", "shell.spec.ts"])).toEqual({ force: false, named, steps: short });
    expect(parseArgs([])).toEqual({ force: false, named: [], steps: short });
    expect(parseArgs(["--", "print", "--speed", "--force"])).toEqual({
      force: true,
      named: ["print.spec.ts"],
      steps: STEPS,
    });
  });

  it("is everything with --full, which takes no names", () => {
    expect(parseArgs(["--full"])).toEqual({ force: false, named: null, steps: STEPS });
    expect(parseArgs(["--full", "print"])).toBeNull();
    expect(parseArgs(["--small", "print"])).toBeNull();
  });

  it("runs the files named and changed", () => {
    const files = ["a.spec.ts", "b.spec.ts", "c.spec.ts"];
    const changed = ["frontend/e2e/b.spec.ts", "frontend/e2e/contents.ts", ""];
    expect(askedSpecs(files, ["a.spec.ts"], changed)).toEqual(["a.spec.ts", "b.spec.ts"]);
    expect(askedSpecs(files, [], [])).toEqual([]);
  });
});

describe("the kinds of page", () => {
  const e2e = path.join(import.meta.dirname, "..", "frontend", "e2e");
  const text = readFileSync(path.join(e2e, "targets.ts"), "utf8");

  it("are read from every page of the list, each a file of browser tests", () => {
    expect(text.match(/\bkind: "[a-z-]+"/g)).toHaveLength(text.match(/\bname: "/g).length);
    const files = readdirSync(e2e);
    expect(pageKinds(text).filter((kind) => namedKinds([kind], files).length === 0)).toEqual([]);
  });

  it("are named by the file of the kind or one that starts with it and a dash", () => {
    const named = (...files) => namedKinds(pageKinds(text), files);
    expect(named("season-tables.spec.ts", "venue.spec.ts").sort()).toEqual(["season", "venue"]);
    expect(named("games-search.spec.ts")).toEqual(["games-search"]);
    expect(named("seasons.spec.ts")).toEqual(["seasons"]);
    expect(named("pages.spec.ts", "print.spec.ts")).toEqual([]);
  });
});

describe("the summary", () => {
  const passed = (name) => ({ name, passed: true, seconds: 9 });
  const e2e = (rest) =>
    summaryLines({ results: [], todo: ["e2e"], due: ["speed", "e2e"], ...rest })
      .at(-1)
      .trim();

  it("says what was left out, and that no browser test ran", () => {
    const results = [passed("e2e")];
    expect(e2e({ results, left: 31 })).toMatch(/^e2e +passed {2}9 s; 31 files left to GitHub$/);
    expect(e2e({ none: true, left: 33 })).toMatch(/NONE RAN.*; 33 files left to GitHub$/);
    expect(e2e({ results })).toMatch(/passed {2}9 s$/);
    expect(e2e({})).toMatch(/not run$/);
  });

  it("tells a step nobody asked for from one that passed before", () => {
    const lines = summaryLines({ results: [], todo: [], due: ["speed"] });
    expect(lines.find((line) => line.includes("speed"))).toContain("not asked for");
    expect(lines.find((line) => line.includes("backend"))).toContain("passed before");
  });
});

describe("the verdict", () => {
  it("names the step that failed", () => {
    expect(verdict(null)).toBe("gate: PASSED");
    expect(verdict("e2e")).toBe("gate: FAILED (e2e)");
  });

  it("ends a run that never started too, and the exit code says the same", () => {
    const run = spawnSync(
      process.execPath,
      [path.join(import.meta.dirname, "gate.mjs"), "--nope"],
      {
        encoding: "utf8",
      },
    );
    expect(run.stdout.trimEnd().split("\n").at(-1)).toBe("gate: FAILED (wrong usage)");
    expect(run.status).toBe(1);
  });
});

describe("roomLines", () => {
  it("finds the table of the step's log, whatever stands before its lines", () => {
    const log =
      "[weight] [web] ready\n[weight] [weight] room   0.5 KB  game  9 of 10\n[weight] room  -1.0 KB  song  2 of 1\n[weight] 5 passed\n";
    expect(roomLines(log)).toBe("  room   0.5 KB  game  9 of 10\n  room  -1.0 KB  song  2 of 1");
    expect(roomLines("")).toBe("");
  });
});

describe("runStamped", () => {
  const workDir = () => path.join(root, ".gate");
  /** Is the step still to run on the files `now`, after it ran and answered `passed`? */
  const leftAfter = async (passed, takeStamps, now = "a") => {
    keepStamp(workDir(), "speed", "a"); // an older pass of the same files
    const answer = await runStamped("speed", workDir(), takeStamps, async () => {
      expect(stepsToRun({ speed: "a" }, workDir())).toContain("speed"); // forgotten at the start
      return passed;
    });
    expect(answer).toBe(passed);
    return stepsToRun({ speed: now }, workDir()).includes("speed");
  };

  it("stamps a pass, and nothing that did not pass", async () => {
    expect(await leftAfter(true, async () => ({ speed: "a" }))).toBe(false);
    expect(await leftAfter(false, async () => ({ speed: "a" }))).toBe(true);
  });

  it("gives no stamp when the files changed under it", async () => {
    const seen = ["a", "b"];
    const takeStamps = async () => ({ speed: seen.shift() });
    expect(await leftAfter(true, takeStamps, "a")).toBe(true);
    expect(stepsToRun({ speed: "b" }, workDir())).toContain("speed");
  });

  it("gives no stamp and does not throw when the files cannot be read", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const locked = async () => {
      throw new Error("Permission denied");
    };
    expect(await leftAfter(true, locked)).toBe(true);
    let calls = 0;
    const lockedLater = async () => (calls++ === 0 ? { speed: "a" } : locked());
    expect(await leftAfter(true, lockedLater)).toBe(true);
    expect(error).toHaveBeenCalled();
  });
});

describe("isStamped", () => {
  it("leaves out docs, .claude, each CLAUDE.md and root markdown only", () => {
    const docs = ["docs/a.md", ".claude/x", "README.md", "frontend/CLAUDE.md"];
    expect(docs.filter(isStamped)).toEqual([]);
    const checked = ["frontend/AGENTS.md", "backend/tests/x.py", ".gitignore"];
    expect(checked.filter(isStamped)).toEqual(checked);
  });
});

describe("takeLock", () => {
  it("refuses while the holder lives and ignores a dead one", () => {
    const file = path.join(root, ".gitignore.lock");
    expect(takeLock(file, process.pid)).toBeNull();
    expect(takeLock(file, 1234)).toBe(process.pid);
    const dead = execFileSync(process.execPath, ["-p", "process.pid"]).toString().trim();
    writeFileSync(file, dead);
    expect(takeLock(file, process.pid)).toBeNull();
    rmSync(file);
  });
});

describe("gateEnv", () => {
  it("drops what would move the data or leave tests out, and gives no address of the pictures", () => {
    const asked = { MP_DATA_DIR: "d", PICTURES_URL: "u", E2E_FILES: "a.spec.ts" };
    asked.E2E_PAGES = "coach";
    expect(gateEnv({ PATH: "x", ...asked })).toEqual({
      PATH: "x",
      PICTURES_URL: "",
    });
  });
});
