import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { UNAVAILABLE_HEADER } from "@/lib/api/gate";
import { OPENAPI_SHA256 } from "@/lib/api/schema.gen";
import { config, proxy } from "./proxy";

const health = (hash: string) =>
  new Response(JSON.stringify({ status: "ok", data_version: "d", openapi_sha256: hash }), {
    headers: { "content-type": "application/json" },
  });

function stubApi(result: Response | Error) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      if (result instanceof Error) throw result;
      return result;
    }),
  );
}

const request = (path: string, headers: Record<string, string> = {}) =>
  new NextRequest(`http://localhost:3000${path}`, { headers });

/** The request headers a response hands on to the page (Next names them in one header). */
function forwarded(response: Response, name: string): string | null {
  const overridden = response.headers.get("x-middleware-override-headers") ?? "";
  if (!overridden.split(",").includes(name)) return null;
  return response.headers.get(`x-middleware-request-${name}`);
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("proxy", () => {
  it("lets a page through when the API is healthy, without the unavailable header", async () => {
    stubApi(health(OPENAPI_SHA256));
    const response = await proxy(request("/football/seasons/1976-77"));
    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-rewrite")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("answers 503 through a rewrite to /unavailable, with Retry-After, when the API is down", async () => {
    stubApi(new TypeError("fetch failed"));
    const response = await proxy(request("/"));
    expect(response.status).toBe(503);
    expect(response.headers.get("x-middleware-rewrite")).toBe("http://localhost:3000/unavailable");
    expect(response.headers.get("retry-after")).toBe("60");
    expect(forwarded(response, UNAVAILABLE_HEADER)).toBe("down");
  });

  it("answers 503 for another contract, naming it in the header", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    stubApi(health("f".repeat(64)));
    const response = await proxy(request("/nope"));
    expect(response.status).toBe(503);
    expect(forwarded(response, UNAVAILABLE_HEADER)).toBe("contract");
  });

  it("drops an incoming unavailable header, healthy or not", async () => {
    const forged = { [UNAVAILABLE_HEADER]: "down" };
    stubApi(health(OPENAPI_SHA256));
    const ok = await proxy(request("/", forged));
    expect(forwarded(ok, UNAVAILABLE_HEADER)).toBeNull();
    expect(ok.headers.get("x-middleware-override-headers") ?? "").not.toContain(UNAVAILABLE_HEADER);
    stubApi(new TypeError("fetch failed"));
    const down = await proxy(request("/", { [UNAVAILABLE_HEADER]: "contract" }));
    expect(forwarded(down, UNAVAILABLE_HEADER)).toBe("down");
  });
});

describe("the matcher", () => {
  const pattern = new RegExp(`^${config.matcher[0]}$`);
  const encoded = encodeURI("/football/seasons/עונה-1");

  it("covers pages, whatever dots they have, and encoded Hebrew paths", () => {
    for (const path of [
      "/",
      "/football/seasons/1976-77",
      "/football/games/12",
      "/nope",
      "/unavailable",
      "/nope.html",
      "/football/seasons/1976-77.x",
      "/a.b/c",
      "/football/games/12.5/x",
      encoded,
      `${encoded}.html`,
      "/nope.svg/x",
    ]) {
      expect(pattern.test(path), path).toBe(true);
    }
  });

  it("skips the API, Next's files and the static files that are or will be served", () => {
    for (const path of [
      "/api/health",
      "/api/sports/football/seasons",
      "/_next/static/a.js",
      "/_next/image",
      "/maccabi-symbol.svg",
      "/favicon.ico",
      "/icon.png",
      "/apple-icon.png",
      "/opengraph-image.jpg",
      "/manifest.webmanifest",
      "/robots.txt",
      "/sitemap.xml",
    ]) {
      expect(pattern.test(path), path).toBe(false);
    }
  });
});
