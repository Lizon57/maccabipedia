import { describe, expect, it } from "vitest";
import { parseCli, pidHint, portMessage, readyLine, treesToStop, UsageError } from "./dev-loop.mjs";

describe("parseCli", () => {
  it("defaults", () => {
    expect(parseCli([])).toEqual({
      apiPort: 8000,
      webPort: 3000,
      help: false,
      thenScript: undefined,
      lowMemory: false,
    });
  });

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
    expect(parseCli(["--then", "smoke"])).toMatchObject({ thenScript: "smoke", lowMemory: true });
  });

  it("--help", () => {
    expect(parseCli(["--help"]).help).toBe(true);
  });

  it.each([
    [["--api-port", "80"], "1024"],
    [["--api-port", "70000"], "65535"],
    [["--web-port", "abc"], "integer"],
    [["--web-port", "30.5"], "integer"],
    [["--api-port", "4000", "--web-port", "4000"], "differ"],
    [["--then", ""], "script"],
    [["--then"], "argument"],
    [["--nope"], "nope"],
    [["extra"], "extra"],
  ])("rejects %j", (argv, text) => {
    expect(() => parseCli(argv)).toThrow(UsageError);
    expect(() => parseCli(argv)).toThrow(text);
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
