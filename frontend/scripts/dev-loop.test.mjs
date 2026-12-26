import { describe, expect, it } from "vitest";
import { parseCli, pidHint, portMessage, readyLine, serviceEnv, treesToStop } from "./dev-loop.mjs";

describe("parseCli", () => {
  it("takes ports, low-memory and tolerates a leading --", () => {
    expect(
      parseCli(["--", "--api-port", "8100", "--web-port", "3100", "--low-memory"]),
    ).toMatchObject({
      apiPort: 8100,
      webPort: 3100,
      lowMemory: true,
    });
  });

  it("--then implies low-memory", () => {
    expect(parseCli(["--then", "e2e"])).toMatchObject({ thenScript: "e2e", lowMemory: true });
  });

  it("--sample is off unless given", () => {
    expect(parseCli([])).toMatchObject({ sample: false });
    expect(parseCli(["--sample", "--then", "e2e"])).toMatchObject({
      sample: true,
      thenScript: "e2e",
    });
  });
});

describe("portMessage", () => {
  const win = (port, role, holder) => portMessage(port, role, holder, "win32");

  it("current API", () => {
    const text = win(8000, "api", { kind: "api", classification: { kind: "current" } });
    expect(text).toContain("port 8000 is held by a current MaccabiPedia API");
    expect(text).toContain("netstat -ano | findstr :8000");
    expect(text).toContain("--api-port");
  });

  it("stale API: data, contract, no identity", () => {
    const stale = (differs) =>
      win(8000, "api", { kind: "api", classification: { kind: "stale", differs } });
    expect(stale(["data"])).toContain("data differs");
    expect(stale(["contract"])).toContain("contract differs");
    expect(stale(["identity"])).toContain("no data or contract hash");
  });

  it("MaccabiPedia web, with and without the API behind it", () => {
    const behind = win(3000, "web", { kind: "web", classification: { kind: "current" } });
    expect(behind).toContain("a MaccabiPedia web server; its /api reaches a current");
    expect(behind).toContain("--web-port");
    expect(win(3000, "web", { kind: "web", classification: null })).toContain(
      "a MaccabiPedia web server.",
    );
  });

  it("foreign program, with the POSIX hint", () => {
    const text = portMessage(
      3000,
      "web",
      { kind: "foreign", reason: "/api/health is text/html" },
      "linux",
    );
    expect(text).toContain("a foreign program (/api/health is text/html)");
    expect(text).toContain("lsof -i :3000");
    expect(text).not.toContain("netstat");
  });

  it("pidHint per platform", () => {
    expect(pidHint(1234, "win32")).toBe("netstat -ano | findstr :1234");
    expect(pidHint(1234, "darwin")).toBe("lsof -i :1234");
  });
});

describe("readyLine", () => {
  it("prints both URLs and the short hashes", () => {
    const health = {
      data_version: `abcdef12${"0".repeat(56)}`,
      openapi_sha256: `12345678${"f".repeat(56)}`,
    };
    expect(readyLine({ webPort: 3000, apiPort: 8000, health })).toBe(
      "ready  web http://localhost:3000  api http://127.0.0.1:8000  data abcdef12  openapi 12345678",
    );
  });

  it("shows none for a pre-T10 health", () => {
    expect(readyLine({ webPort: 3100, apiPort: 8100, health: { status: "ok" } })).toContain(
      "data none  openapi none",
    );
  });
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
