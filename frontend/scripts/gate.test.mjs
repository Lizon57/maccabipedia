import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { gateEnv, isProductionSite, isStamped, takeLock, treeStamp } from "./gate.mjs";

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

describe("treeStamp", () => {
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
  it("drops what would move the data", () => {
    expect(gateEnv({ PATH: "x", MP_DATA_DIR: "d" })).toEqual({ PATH: "x" });
  });
});
