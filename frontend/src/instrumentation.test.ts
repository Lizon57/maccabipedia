import { describe, expect, it, vi } from "vitest";
import { register } from "./instrumentation";

vi.mock("./lib/request-log", () => ({ startRequestLog: () => {}, logRequestError: () => {} }));

/** What a server start prints, with this environment. */
async function start(nodeEnv: string, pictures: string): Promise<string[]> {
  vi.stubEnv("NEXT_RUNTIME", "nodejs");
  vi.stubEnv("NODE_ENV", nodeEnv);
  vi.stubEnv("PICTURES_URL", pictures);
  vi.stubEnv("LOG_FORMAT", "json");
  const lines: string[] = [];
  vi.spyOn(console, "log").mockImplementation((line: string) => void lines.push(line));
  await register();
  return lines;
}

describe("register", () => {
  it("warns once when a production server has no address of the pictures", async () => {
    const lines = await start("production", "");
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0] ?? "")).toMatchObject({ level: "warning", event: "pictures_off" });
  });

  it("says nothing with an address, or in development", async () => {
    expect(await start("production", "https://pictures.test")).toEqual([]);
    expect(await start("development", "")).toEqual([]);
  });
});
