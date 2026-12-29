import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { isPortHeld } from "./health.mjs";
import { startService, stopTree } from "./process-tree.mjs";

let dir;
beforeAll(() => {
  dir = mkdtempSync(path.join(os.tmpdir(), "mp-tree-"));
  // The grandchild listens on the port; the child starts it and stays alive.
  writeFileSync(
    path.join(dir, "grandchild.mjs"),
    'import net from "node:net";\nnet.createServer().listen(Number(process.argv[2]), "127.0.0.1");\nconsole.log("grandchild up");\n',
  );
  writeFileSync(
    path.join(dir, "child.mjs"),
    'import { spawn } from "node:child_process";\nspawn(process.execPath, [process.argv[2], process.argv[3]], { stdio: "inherit", windowsHide: true });\nsetInterval(() => {}, 1000);\n',
  );
  writeFileSync(
    path.join(dir, "say.mjs"),
    'console.log("hello");\nconsole.error("oops");\nprocess.exit(3);\n',
  );
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function freePort() {
  return new Promise((resolve) => {
    const server = net.createServer().listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

async function until(check, ms) {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    if (await check()) return true;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return false;
}

it("prefixes output lines, routes stderr, and resolves the exit code", async () => {
  const out = [];
  const err = [];
  const service = startService("say", process.execPath, [path.join(dir, "say.mjs")], {
    stdout: { write: (text) => out.push(text) },
    stderr: { write: (text) => err.push(text) },
  });
  expect(await service.exited).toBe(3);
  expect(out).toEqual(["[say] hello\n"]);
  expect(err).toEqual(["[say] oops\n"]);
  expect(service.isRunning()).toBe(false);
});

it("resolves 127 for a command that cannot start", async () => {
  const err = [];
  const service = startService("nope", path.join(dir, "no-such-program"), [], {
    stdout: { write: () => {} },
    stderr: { write: (text) => err.push(text) },
  });
  expect(await service.exited).toBe(127);
  expect(err.join("")).toContain("[nope] cannot start");
});

it("stopTree frees a grandchild's port, and is idempotent", async () => {
  const port = await freePort();
  const quiet = { write: () => {} };
  const service = startService(
    "tree",
    process.execPath,
    [path.join(dir, "child.mjs"), path.join(dir, "grandchild.mjs"), String(port)],
    { stdout: quiet, stderr: quiet },
  );
  expect(await until(() => isPortHeld(port), 10000)).toBe(true);
  await Promise.all([stopTree(service.pid), stopTree(service.pid)]);
  expect(await until(async () => !(await isPortHeld(port)), 5000)).toBe(true);
  await service.exited;
  await stopTree(service.pid); // already gone: no throw
}, 30000);
