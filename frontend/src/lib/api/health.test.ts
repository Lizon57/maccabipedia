import { describe, expect, it, vi } from "vitest";
import { API_BASE_URL } from "./base-url";
import { checkHealth, HEALTH_TIMEOUT_MS } from "./health";
import { OPENAPI_SHA256 } from "./schema.gen";

const json = (body: unknown, status = 200, type = "application/json") =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": type } });
const healthy = { status: "ok", data_version: "d", openapi_sha256: OPENAPI_SHA256 };
const state = async () => (await checkHealth()).state;

function stubFetch(result: Response | Error) {
  const fn = vi.fn(async () => {
    if (result instanceof Error) throw result;
    return result;
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

describe("checkHealth", () => {
  it("is ok for the same contract, asking /api/health with a 2 s signal", async () => {
    const spy = vi.spyOn(AbortSignal, "timeout");
    const fetchMock = stubFetch(json(healthy));
    await expect(checkHealth()).resolves.toEqual({ state: "ok", version: "d", timedOut: false });
    expect(fetchMock).toHaveBeenCalledWith(
      `${API_BASE_URL}/api/health`,
      expect.objectContaining({ cache: "no-store" }),
    );
    expect(spy).toHaveBeenCalledWith(HEALTH_TIMEOUT_MS);
    expect(HEALTH_TIMEOUT_MS).toBe(2000);
  });

  it("is contract for any other hash, an absent one included, and names both hashes", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    stubFetch(json({ ...healthy, openapi_sha256: "0".repeat(64) }));
    await expect(state()).resolves.toBe("contract");
    expect(log.mock.calls[0]?.[0]).toContain("0".repeat(64));
    expect(log.mock.calls[0]?.[0]).toContain(OPENAPI_SHA256);
    expect(log.mock.calls[0]?.[0]).toContain("uv run mp-api openapi");
    expect(log.mock.calls[0]?.[0]).toContain("pnpm api:types");
    stubFetch(json({ status: "ok", data_version: "d" }));
    await expect(state()).resolves.toBe("contract");
  });

  it("is down when the connection fails or the call times out, and says which", async () => {
    stubFetch(new TypeError("fetch failed"));
    await expect(checkHealth()).resolves.toEqual({ state: "down", version: null, timedOut: false });
    stubFetch(new DOMException("timed out", "TimeoutError"));
    await expect(checkHealth()).resolves.toEqual({ state: "down", version: null, timedOut: true });
  });

  it("is down for a good answer with no data version: nothing can be kept under it", async () => {
    stubFetch(json({ status: "ok", openapi_sha256: OPENAPI_SHA256 }));
    await expect(state()).resolves.toBe("down");
  });

  it("is down for a body that stalls", async () => {
    const response = json(healthy);
    vi.spyOn(response, "json").mockRejectedValue(new DOMException("timed out", "TimeoutError"));
    stubFetch(response);
    await expect(state()).resolves.toBe("down");
  });

  it("is down for anything that is not a good health answer", async () => {
    stubFetch(json(healthy, 500));
    await expect(state()).resolves.toBe("down");
    stubFetch(json(healthy, 200, "text/html"));
    await expect(state()).resolves.toBe("down");
    stubFetch(new Response("not json", { headers: { "content-type": "application/json" } }));
    await expect(state()).resolves.toBe("down");
    stubFetch(json({ ...healthy, status: "starting" }));
    await expect(state()).resolves.toBe("down");
    stubFetch(json(null));
    await expect(state()).resolves.toBe("down");
  });
});
