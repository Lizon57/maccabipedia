import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanPath, log } from "./log";

const ID = "3f9c2a1b-5d4e-4f60-8a7b-9c0d1e2f3a4b";

let lines: string[];
beforeEach(() => {
  lines = [];
  vi.spyOn(console, "log").mockImplementation((line: string) => {
    lines.push(line);
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("log, json", () => {
  it("writes one JSON object: always time, level, service, event, message; then what is known", () => {
    log("info", "request", "GET /a 200", {
      request_id: ID,
      method: "GET",
      path: "/a",
      status: 200,
      ms: 41,
    });
    expect(lines).toHaveLength(1);
    const line = JSON.parse(lines[0] as string);
    expect(Object.keys(line)).toEqual([
      "time",
      "level",
      "service",
      "event",
      "message",
      "request_id",
      "method",
      "path",
      "status",
      "ms",
    ]);
    expect(line).toMatchObject({ level: "info", service: "web", event: "request", status: 200 });
    expect(line.time).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
  });

  it("leaves out what is not known", () => {
    log("info", "server", "up", { request_id: null });
    expect(Object.keys(JSON.parse(lines[0] as string))).toEqual([
      "time",
      "level",
      "service",
      "event",
      "message",
    ]);
  });

  it("writes an error with its type and stack, and the digest", () => {
    log("error", "error", "bad", { error: new TypeError("bad"), digest: "123" });
    const line = JSON.parse(lines[0] as string);
    expect(line.error.type).toBe("TypeError");
    expect(line.error.stack).toContain("TypeError: bad");
    expect(line.digest).toBe("123");
  });

  it("is JSON when the format is anything else", () => {
    vi.stubEnv("LOG_FORMAT", "yaml");
    log("info", "server", "up");
    expect(() => JSON.parse(lines[0] as string)).not.toThrow();
  });
});

describe("log, text", () => {
  beforeEach(() => vi.stubEnv("LOG_FORMAT", "text"));

  it("writes the short request line", () => {
    log("info", "request", "x", {
      request_id: ID,
      method: "GET",
      path: "/football/seasons/1976-77",
      status: 200,
      ms: 41,
    });
    expect(lines).toEqual(["info request GET /football/seasons/1976-77 200 41ms 3f9c2a1b"]);
  });

  it("writes level, event and message for the others, the stack under an error", () => {
    log("warning", "menu_failed", "menu failed", { request_id: ID });
    log("error", "error", "bad", { error: new Error("bad") });
    expect(lines[0]).toBe("warning menu_failed menu failed 3f9c2a1b");
    expect(lines[1]).toMatch(/^error error bad\nError: bad/);
  });
});

describe("log, the format when none is set", () => {
  it("is text under next dev and JSON otherwise", () => {
    vi.stubEnv("NODE_ENV", "development");
    log("info", "server", "up");
    expect(lines[0]).toBe("info server up");
    vi.stubEnv("NODE_ENV", "production");
    log("info", "server", "up");
    expect(() => JSON.parse(lines[1] as string)).not.toThrow();
    vi.stubEnv("LOG_FORMAT", "json");
    vi.stubEnv("NODE_ENV", "development");
    log("info", "server", "up");
    expect(() => JSON.parse(lines[2] as string)).not.toThrow();
  });

  it("text turns control characters of a message into spaces", () => {
    vi.stubEnv("LOG_FORMAT", "text");
    log("warning", "kept_answer_used", "a\nb\rc\u001b[0md");
    expect(lines).toEqual(["warning kept_answer_used a b c [0md"]);
  });
});

describe("level", () => {
  it("defaults to info: debug is not written", () => {
    log("debug", "request", "x");
    expect(lines).toEqual([]);
  });

  it("LOG_LEVEL=debug writes debug, warning hides info", () => {
    vi.stubEnv("LOG_LEVEL", "debug");
    log("debug", "request", "x");
    expect(lines).toHaveLength(1);
    vi.stubEnv("LOG_LEVEL", "warning");
    log("info", "request", "x");
    log("warning", "request", "x");
    expect(lines).toHaveLength(2);
  });
});

describe("cleanPath", () => {
  it("cuts the query and the fragment, and the length", () => {
    expect(cleanPath("/a/b?q=secret#x")).toBe("/a/b");
    expect(cleanPath(`/${"a".repeat(400)}`)).toHaveLength(300);
  });
});
