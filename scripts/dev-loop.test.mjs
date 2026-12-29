import { describe, expect, it } from "vitest";
import { parseCli, readyLine } from "./dev-loop.mjs";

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
