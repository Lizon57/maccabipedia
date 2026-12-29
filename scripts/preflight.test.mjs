import { describe, expect, it } from "vitest";
import { pidHint, portMessage } from "./preflight.mjs";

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
