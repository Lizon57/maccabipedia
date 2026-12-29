import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { isPortHeld } from "./health.mjs";
import { createRunner, Stopping, serviceEnv, sleep, treesToStop } from "./services.mjs";

const GRACE_MS = 50;
const WAIT_MS = 20_000;

let dir;
beforeAll(() => {
  dir = mkdtempSync(path.join(os.tmpdir(), "mp-services-"));
  const write = (name, lines) => writeFileSync(path.join(dir, name), `${lines.join("\n")}\n`);
  // Stays up, listening on the port it is given: the port tells whether it still runs.
  write("listen.mjs", [
    'import net from "node:net";',
    'net.createServer().listen(Number(process.argv[2]), "127.0.0.1");',
  ]);
  // Stays up too, with a child of its own that listens.
  write("parent.mjs", [
    'import { spawn } from "node:child_process";',
    'spawn(process.execPath, [process.argv[2], process.argv[3]], { stdio: "inherit", windowsHide: true });',
    "setInterval(() => {}, 1000);",
  ]);
  write("exit.mjs", ["process.exit(Number(process.argv[2] ?? 0));"]);
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const runners = [];
// Stops only what a test started, also after a failed one.
afterEach(async () => {
  await Promise.all(runners.splice(0).map((runner) => runner.shutdown(0)));
});

function setUp() {
  const lines = [];
  const runner = createRunner({ log: (line) => lines.push(line), crashGraceMs: GRACE_MS });
  runners.push(runner);
  const quiet = { write() {} };
  const node = (script, ...args) => [
    script,
    process.execPath,
    [path.join(dir, script), ...args.map(String)],
    { cwd: dir, stdout: quiet, stderr: quiet },
  ];
  return { runner, lines, node };
}

function freePort() {
  return new Promise((resolve) => {
    const server = net.createServer().listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

/** A dummy program that has its port: started for sure, not only spawned. */
async function listening(runner, spec, port) {
  const service = runner.launch(...spec);
  expect(await runner.poll(service, () => isPortHeld(port), WAIT_MS)).toBe(true);
  return service;
}

describe("a runner's programs", () => {
  it("shutdown stops each tree, a child of a child too", async () => {
    const { runner, node } = setUp();
    const [one, two] = [await freePort(), await freePort()];
    const alone = await listening(runner, node("listen.mjs", one), one);
    const parent = await listening(
      runner,
      node("parent.mjs", path.join(dir, "listen.mjs"), two),
      two,
    );
    await runner.shutdown(0);
    expect(await runner.done).toBe(0);
    await Promise.all([alone.exited, parent.exited]);
    expect(await isPortHeld(one)).toBe(false);
    expect(await isPortHeld(two)).toBe(false);
  }, 60_000);

  it("a watched program that exits stops the others, with code 1", async () => {
    const { runner, lines, node } = setUp();
    const port = await freePort();
    const other = await listening(runner, node("listen.mjs", port), port);
    runner.watch("api", runner.launch(...node("exit.mjs", 3)));
    expect(await runner.done).toBe(1);
    expect(lines).toEqual(["[api] exited with code 3"]);
    await other.exited;
    expect(await isPortHeld(port)).toBe(false);
  }, 60_000);

  it("a program stopped on purpose is no crash", async () => {
    const { runner, lines, node } = setUp();
    const port = await freePort();
    const service = await listening(runner, node("listen.mjs", port), port);
    runner.watch("api", service);
    await runner.stop(service);
    await sleep(GRACE_MS * 4);
    expect(runner.stopping).toBe(false);
    expect(lines).toEqual([]);
    expect(await isPortHeld(port)).toBe(false);
  }, 60_000);

  it("starts nothing once the stop has begun", async () => {
    const { runner, node } = setUp();
    const port = await freePort();
    await listening(runner, node("listen.mjs", port), port);
    const stopped = runner.shutdown(0);
    expect(() => runner.launch(...node("exit.mjs"))).toThrow(Stopping);
    await expect(runner.run(...node("exit.mjs"))).rejects.toThrow(Stopping);
    await stopped;
  }, 60_000);

  it("run answers the exit code and waits for no one else", async () => {
    const { runner, node } = setUp();
    expect(await runner.run(...node("exit.mjs", 4))).toBe(4);
    expect(runner.stopping).toBe(false);
  }, 60_000);

  it("a program that exits before it is ready stops the run", async () => {
    const { runner, lines, node } = setUp();
    const service = runner.launch(...node("exit.mjs", 2));
    expect(await runner.waitFor("web", service, () => false, WAIT_MS)).toBeNull();
    expect(await runner.done).toBe(1);
    expect(lines).toEqual(["[web] exited before it was ready"]);
  }, 60_000);
});

describe("treesToStop", () => {
  const live = { pid: 1, isRunning: () => true };
  const dead = { pid: 2, isRunning: () => false };

  it("Windows: never a tree whose root has exited", () => {
    expect(treesToStop([live, dead], "win32")).toEqual([live]);
  });

  it("POSIX: keeps every service (the group outlives its leader)", () => {
    expect(treesToStop([live, dead], "linux")).toEqual([live, dead]);
  });
});

describe("serviceEnv", () => {
  it("asks for short text log lines, unless the caller chose", () => {
    expect(serviceEnv({}).LOG_FORMAT).toBe("text");
    expect(serviceEnv({ LOG_FORMAT: "json" }).LOG_FORMAT).toBe("json");
  });

  it("keeps the caller's environment and lets an extra value win", () => {
    const env = serviceEnv({ PATH: "x", PYTHONUNBUFFERED: "0" }, { WEB_URL: "u" });
    expect(env).toMatchObject({ PATH: "x", PYTHONUNBUFFERED: "1", WEB_URL: "u" });
  });
});
