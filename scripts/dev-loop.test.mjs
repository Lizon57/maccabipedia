import { readFileSync } from "node:fs";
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

  it("plain is the owner's site; any check takes the other ports, unless told", () => {
    const ports = (...argv) => {
      const { apiPort, webPort } = parseCli(argv);
      return [apiPort, webPort];
    };
    expect(ports()).toEqual([8000, 3000]);
    expect(ports("--low-memory")).toEqual([8100, 3100]);
    expect(ports("--sample")).toEqual([8100, 3100]);
    expect(ports("--then", "speed")).toEqual([8100, 3100]);
    expect(ports("--sample", "--web-port", "3000")).toEqual([8100, 3000]);
    expect(ports("--low-memory", "--api-port", "8000")).toEqual([8000, 3100]);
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

/** The files of `scripts/` that this one imports, and those they import. */
function imported(file, found = new Set()) {
  const source = readFileSync(new URL(file, import.meta.url), "utf8");
  for (const [, next] of source.matchAll(/from "\.\/([\w-]+\.mjs)"/g)) {
    if (!found.has(next)) imported(`./${next}`, found.add(next));
  }
  return found;
}

describe("the Windows workflow", () => {
  it("runs on a push and on a pull request of every file the dev loop is made of", () => {
    const workflow = readFileSync(
      new URL("../.github/workflows/e2e-windows.yml", import.meta.url),
      "utf8",
    );
    for (const file of ["dev-loop.mjs", ...imported("./dev-loop.mjs")]) {
      expect(workflow.split(`- "scripts/${file}"`), file).toHaveLength(3);
    }
  });
});
