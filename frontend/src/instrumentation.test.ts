import { describe, expect, it, vi } from "vitest";
import { register } from "./instrumentation";

vi.mock("./lib/request-log", () => ({ startRequestLog: () => {}, logRequestError: () => {} }));

/** What a server start prints, with this environment. */
async function start(nodeEnv: string, pictures: string, site: string): Promise<string[]> {
  vi.stubEnv("NEXT_RUNTIME", "nodejs");
  vi.stubEnv("NODE_ENV", nodeEnv);
  vi.stubEnv("PICTURES_URL", pictures);
  vi.stubEnv("SITE_URL", site);
  vi.stubEnv("LOG_FORMAT", "json");
  const lines: string[] = [];
  vi.spyOn(console, "log").mockImplementation((line: string) => void lines.push(line));
  await register();
  return lines;
}

describe("register", () => {
  it("warns once of each address a production server lacks", async () => {
    const lines = await start("production", "", "");
    expect(lines.map((line) => JSON.parse(line))).toMatchObject([
      { level: "warning", event: "pictures_off" },
      { level: "warning", event: "site_url_off" },
    ]);
  });

  it("says nothing with both, or in development", async () => {
    expect(await start("production", "https://pictures.test", "https://site.test")).toEqual([]);
    expect(await start("development", "", "")).toEqual([]);
  });
});
