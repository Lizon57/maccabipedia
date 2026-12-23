import { afterEach, describe, expect, it, vi } from "vitest";
import { API_BASE_URL } from "./base-url";
import { apiState, HEALTH_TIMEOUT_MS } from "./health";
import { OPENAPI_SHA256 } from "./schema.gen";

const json = (body: unknown, status = 200, type = "application/json") =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": type } });
const healthy = { status: "ok", data_version: "d", openapi_sha256: OPENAPI_SHA256 };

function stubFetch(result: Response | Error) {
  const fn = vi.fn(async () => {
    if (result instanceof Error) throw result;
    return result;
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("apiState", () => {
  it("is ok for the same contract, asking /api/health with a 2 s signal", async () => {
    const spy = vi.spyOn(AbortSignal, "timeout");
    const fetchMock = stubFetch(json(healthy));
    await expect(apiState()).resolves.toBe("ok");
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
    await expect(apiState()).resolves.toBe("contract");
    expect(log.mock.calls[0]?.[0]).toContain("0".repeat(64));
    expect(log.mock.calls[0]?.[0]).toContain(OPENAPI_SHA256);
    expect(log.mock.calls[0]?.[0]).toContain("uv run mp-api openapi");
    expect(log.mock.calls[0]?.[0]).toContain("pnpm api:types");
    stubFetch(json({ status: "ok", data_version: "d" }));
    await expect(apiState()).resolves.toBe("contract");
  });

  it("is down when the connection fails or the call times out", async () => {
    stubFetch(new TypeError("fetch failed"));
    await expect(apiState()).resolves.toBe("down");
    stubFetch(new DOMException("timed out", "TimeoutError"));
    await expect(apiState()).resolves.toBe("down");
  });

  it("is down for a body that stalls", async () => {
    const response = json(healthy);
    vi.spyOn(response, "json").mockRejectedValue(new DOMException("timed out", "TimeoutError"));
    stubFetch(response);
    await expect(apiState()).resolves.toBe("down");
  });

  it("is down for anything that is not a good health answer", async () => {
    stubFetch(json(healthy, 500));
    await expect(apiState()).resolves.toBe("down");
    stubFetch(json(healthy, 200, "text/html"));
    await expect(apiState()).resolves.toBe("down");
    stubFetch(new Response("not json", { headers: { "content-type": "application/json" } }));
    await expect(apiState()).resolves.toBe("down");
    stubFetch(json({ ...healthy, status: "starting" }));
    await expect(apiState()).resolves.toBe("down");
    stubFetch(json(null));
    await expect(apiState()).resolves.toBe("down");
  });
});
