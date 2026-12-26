import { describe, expect, it, vi } from "vitest";
import { API_BASE_URL } from "./base-url";
import { checkHealth, HEALTH_TIMEOUT_MS } from "./health";
import { OPENAPI_SHA256 } from "./schema.gen";

const json = (body: unknown, status = 200, type = "application/json") =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": type } });
const healthy = { status: "ok", data_version: "d", openapi_sha256: OPENAPI_SHA256 };
const state = async () => (await checkHealth()).state;
const quietLog = () => vi.spyOn(console, "log").mockImplementation(() => {});

function stubFetch(result: Response | Error) {
  const fn = vi.fn(async () => {
    if (result instanceof Error) throw result;
    return result;
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

describe("checkHealth", () => {
  it("is ok for the same contract, asking /api/health with a 2 s signal, and logs nothing", async () => {
    const log = quietLog();
    const spy = vi.spyOn(AbortSignal, "timeout");
    const fetchMock = stubFetch(json(healthy));
    await expect(checkHealth()).resolves.toEqual({ state: "ok", version: "d", timedOut: false });
    expect(fetchMock).toHaveBeenCalledWith(
      `${API_BASE_URL}/api/health`,
      expect.objectContaining({ cache: "no-store" }),
    );
    expect(spy).toHaveBeenCalledWith(HEALTH_TIMEOUT_MS);
    expect(HEALTH_TIMEOUT_MS).toBe(2000);
    expect(log).not.toHaveBeenCalled();
  });

  it("is contract for any other hash, an absent one included, and names both hashes", async () => {
    const log = quietLog();
    stubFetch(json({ ...healthy, openapi_sha256: "0".repeat(64) }));
    await expect(state()).resolves.toBe("contract");
    expect(JSON.parse(log.mock.calls[0]?.[0] as string)).toMatchObject({
      level: "error",
      event: "api_contract",
    });
    expect(log.mock.calls[0]?.[0]).toContain("0".repeat(64));
    expect(log.mock.calls[0]?.[0]).toContain(OPENAPI_SHA256);
    expect(log.mock.calls[0]?.[0]).toContain("uv run mp-api openapi");
    expect(log.mock.calls[0]?.[0]).toContain("pnpm api:types");
    stubFetch(json({ status: "ok", data_version: "d" }));
    await expect(state()).resolves.toBe("contract");
  });

  it("is down when the connection fails or the call times out, and says which", async () => {
    const log = quietLog();
    stubFetch(new TypeError("fetch failed"));
    await expect(checkHealth()).resolves.toEqual({ state: "down", version: null, timedOut: false });
    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.parse(log.mock.calls[0]?.[0] as string)).toMatchObject({
      level: "error",
      event: "api_down",
    });
    expect(log.mock.calls[0]?.[0]).toContain("fetch failed");
    stubFetch(new DOMException("timed out", "TimeoutError"));
    await expect(checkHealth()).resolves.toEqual({ state: "down", version: null, timedOut: true });
    expect(log).toHaveBeenCalledTimes(2);
    expect(log.mock.calls[1]?.[0]).toContain("no answer in 2000 ms");
  });

  it("names the code of a dropped or refused connection from the error's cause", async () => {
    const log = quietLog();
    const failure = (message: string, code: string) =>
      new TypeError("fetch failed", { cause: Object.assign(new Error(message), { code }) });
    const cases = [
      ["socket hang up", "ECONNRESET"],
      ["connect ECONNREFUSED 127.0.0.1:8000", "ECONNREFUSED"],
      ["other side closed", "UND_ERR_SOCKET"],
    ] as const;
    for (const [message, code] of cases) {
      log.mockClear();
      stubFetch(failure(message, code));
      await expect(state()).resolves.toBe("down");
      expect(log).toHaveBeenCalledTimes(1);
      expect(log.mock.calls[0]?.[0]).toContain(code);
    }
  });

  it("is down for a good answer with no data version: nothing can be kept under it", async () => {
    const log = quietLog();
    stubFetch(json({ status: "ok", openapi_sha256: OPENAPI_SHA256 }));
    await expect(state()).resolves.toBe("down");
    expect(log.mock.calls[0]?.[0]).toContain("no data version");
  });

  it("is down for a body that stalls", async () => {
    const log = quietLog();
    const response = json(healthy);
    vi.spyOn(response, "json").mockRejectedValue(new DOMException("timed out", "TimeoutError"));
    stubFetch(response);
    await expect(state()).resolves.toBe("down");
    expect(log).toHaveBeenCalledTimes(1);
  });

  it("is down for anything that is not a good health answer, naming the fault once", async () => {
    const log = quietLog();
    const faults: [Response, string][] = [
      [json(healthy, 503), "status 503"],
      [json(healthy, 200, "text/html"), "text/html"],
      [new Response("not json", { headers: { "content-type": "application/json" } }), "failed"],
      [json({ ...healthy, status: "starting" }), "starting"],
      [json(null), "not an object"],
    ];
    for (const [response, words] of faults) {
      log.mockClear();
      stubFetch(response);
      await expect(state()).resolves.toBe("down");
      expect(log).toHaveBeenCalledTimes(1);
      expect(log.mock.calls[0]?.[0]).toContain(words);
    }
  });
});
