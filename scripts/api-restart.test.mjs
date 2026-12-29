import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  BUILD_WAIT_MS,
  buildRunning,
  createChanges,
  QUIET_MS,
  restartApi,
  snapshot,
} from "./api-restart.mjs";

let root;
const write = (file, text) => {
  mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  writeFileSync(path.join(root, file), text);
};
beforeAll(() => {
  root = mkdtempSync(path.join(os.tmpdir(), "mp-restart-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("snapshot", () => {
  it("sees sources, the manifest and the dependencies, never compiled or generated files", () => {
    const backend = path.join(root, "backend");
    const data = path.join(root, "data");
    const look = () => snapshot(backend, data);
    write("backend/src/p/a.py", "1");
    const first = look();
    write("backend/src/p/__pycache__/a.cpython.pyc", "x");
    write("backend/openapi.json", "{}");
    write("frontend/src/lib/api/schema.gen.ts", "x");
    expect(look()).toEqual(first);
    write("backend/src/p/a.py", "22");
    expect(look().code).not.toBe(first.code);
    write("data/static/manifest.json", "{}");
    expect(look().data).not.toBe(first.data);
    write("backend/uv.lock", "x");
    expect(look().deps).not.toBe(first.deps);
    expect(buildRunning(data)).toBe(false);
    write("data/static.new/x", "");
    expect(buildRunning(data)).toBe(true);
  });
});

describe("createChanges", () => {
  const base = { code: "a", data: "d", deps: "p" };

  it("restarts once, after a quiet time counted from the last change", () => {
    const changes = createChanges(base);
    expect(changes.look(base, false, 0).restart).toBeNull();
    expect(changes.look({ ...base, code: "b" }, false, 1000).restart).toBeNull();
    const c = { ...base, code: "c" };
    expect(changes.look(c, false, 2000).restart).toBeNull();
    expect(changes.look(c, false, 2000 + QUIET_MS - 1).restart).toBeNull();
    expect(changes.look(c, false, 2000 + QUIET_MS).restart).toEqual({ codeChanged: true });
    expect(changes.look(c, false, 60_000).restart).toBeNull();
  });

  it("leaves a change of the data alone to a running API, and restarts one that is down", () => {
    const changes = createChanges(base);
    const next = { ...base, data: "e" };
    changes.look(next, false, 0);
    expect(changes.look(next, false, QUIET_MS).restart).toBeNull();
    const after = { ...base, data: "f" };
    changes.look(after, false, 10_000, true);
    expect(changes.look(after, false, 10_000 + QUIET_MS, true).restart).toEqual({
      codeChanged: false,
    });
  });

  it("reports the dependencies once", () => {
    const changes = createChanges(base);
    const deps = { ...base, deps: "q" };
    expect(changes.look(deps, false, 9000)).toEqual({ deps: true, waiting: false, restart: null });
    expect(changes.look(deps, false, 10_000).deps).toBe(false);
  });

  it("still owes the code's checks after a restart that kept the old API", () => {
    const changes = createChanges(base);
    const broken = { ...base, code: "b" };
    changes.look(broken, false, 0);
    expect(changes.look(broken, false, QUIET_MS).restart).toEqual({ codeChanged: true });
    changes.kept();
    // Nothing new: no restart of its own.
    expect(changes.look(broken, false, 5000).restart).toBeNull();
    const data = { ...broken, data: "e" };
    changes.look(data, false, 6000, true);
    expect(changes.look(data, false, 6000 + QUIET_MS, true).restart).toEqual({ codeChanged: true });
    // That one was not kept: a later change of the data alone skips the checks.
    const again = { ...data, data: "f" };
    changes.look(again, false, 20_000, true);
    expect(changes.look(again, false, 20_000 + QUIET_MS, true).restart).toEqual({
      codeChanged: false,
    });
  });

  it("waits for a data build, saying so once, and gives up on a left-over folder", () => {
    const changes = createChanges(base);
    const next = { ...base, code: "b" };
    changes.look(next, true, 0);
    expect(changes.look(next, true, QUIET_MS)).toMatchObject({ waiting: true, restart: null });
    expect(changes.look(next, true, QUIET_MS + 1000)).toMatchObject({
      waiting: false,
      restart: null,
    });
    expect(changes.look(next, true, QUIET_MS + BUILD_WAIT_MS).restart).not.toBeNull();
  });
});

describe("restartApi", () => {
  const restart = async (codes, codeChanged = true) => {
    const calls = [];
    const result = await restartApi({
      codeChanged,
      run: async (command) => {
        calls.push(command);
        return codes[command] ?? 0;
      },
      replace: async () => {
        calls.push("replace");
        return "replaced";
      },
      log: () => {},
    });
    return { calls, result };
  };

  it("writes nothing when the contract is the same", async () => {
    expect((await restart({})).calls).toEqual(["openapi-check", "types-check", "replace"]);
    expect((await restart({}, false)).calls).toEqual(["replace"]);
  });

  it("writes the contract, then the types, before the swap", async () => {
    expect((await restart({ "openapi-check": 1, "types-check": 1 })).calls).toEqual([
      "openapi-check",
      "openapi",
      "types-check",
      "types",
      "replace",
    ]);
  });

  it("keeps the old API when a step fails", async () => {
    expect(await restart({ "openapi-check": 1, openapi: 1 })).toEqual({
      calls: ["openapi-check", "openapi"],
      result: "kept",
    });
    expect((await restart({ "types-check": 1, types: 1 })).result).toBe("kept");
  });
});
