import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  gateEnv,
  isProductionSite,
  isStamped,
  keepStamp,
  runStamped,
  SKIPS,
  STEPS,
  stepsToRun,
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
    ["frontend/src/lib/cx.ts", ["frontend", "speed", "e2e"]],
    ["frontend/scripts/page-limits.mjs", ["frontend", "speed", "e2e"]],
    ["frontend/pnpm-lock.yaml", ["frontend", "speed", "e2e"]],
    // A photo sync: the speed step's site has no picture address.
    ["frontend/src/lib/pictures-held.json", ["frontend", "e2e"]],
    ["frontend/src/lib/player/photos.json", ["frontend", "e2e"]],
    ["frontend/src/lib/season/squad-photos.json", ["frontend", "e2e"]],
    ["backend/tests/api/test_cache.py", ["backend", "frontend"]],
    ["backend/tests/sample_songs.py", ["backend", "frontend", "e2e"]],
    ["backend/tests/dataset/helpers.py", ["backend", "frontend", "e2e"]],
    ["backend/src/maccabipedia/paths.py", STEPS],
    ["backend/openapi.json", STEPS],
    ["data/static/people.json", ["backend", "frontend", "speed"]],
    [".github/workflows/frontend.yml", ["frontend"]],
    // The commands of every step, and a file nobody thought of.
    ["scripts/gate.mjs", STEPS],
    ["scripts/dev-loop.mjs", ["frontend", "speed", "e2e"]],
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

describe("isProductionSite", () => {
  const ask = async (cacheControl) => {
    const server = http.createServer((_request, response) => {
      response.writeHead(200, { "cache-control": cacheControl }).end();
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const url = `http://127.0.0.1:${server.address().port}`;
    const answer = await isProductionSite(url);
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    return { answer, url };
  };

  it("knows next start by the 30-day picture header", async () => {
    expect((await ask("public, max-age=2592000, stale-while-revalidate=31536000")).answer).toBe(
      true,
    );
    const dev = await ask("public, max-age=0");
    expect(dev.answer).toBe(false);
    expect(await isProductionSite(dev.url)).toBe(false); // nothing listening any more
  });

  it("cannot tell when the site does not answer in time", async () => {
    const server = http.createServer(() => {});
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    expect(await isProductionSite(`http://127.0.0.1:${server.address().port}`, 200)).toBeNull();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });
});

describe("gateEnv", () => {
  it("drops what would move the data, and gives no address of the pictures", () => {
    expect(gateEnv({ PATH: "x", MP_DATA_DIR: "d", PICTURES_URL: "u" })).toEqual({
      PATH: "x",
      PICTURES_URL: "",
    });
  });
});
