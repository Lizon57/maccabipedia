import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  NOT_FOUND_HEADER,
  NOT_FOUND_PATH,
  PROBE_HEADER,
  STATE_HEADER,
  UNAVAILABLE_HEADER,
  VERSION_HEADER,
} from "@/lib/api/gate";
import { REQUEST_ID_HEADER } from "@/lib/api/request-id";
import { OPENAPI_SHA256 } from "@/lib/api/schema.gen";
import { probeToken, resetSiteState } from "@/lib/api/site-state";
import { config, proxy } from "./proxy";

const json = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
const health = (hash: string, version = "v1") =>
  json({ status: "ok", data_version: version, openapi_sha256: hash });
const LIST = {
  sports: [{ sport: "football", seasons: ["1976-77"], games: [12], opponents: [] }],
  players: [],
  songs: [],
};

type Answer = Response | Error;
/** What the API and the web server's own page answer; `probes` are the asks of its own page. */
const world = { health: health(OPENAPI_SHA256) as Answer, pages: json(LIST) as Answer, page: 200 };
const probes: Request[] = [];

beforeEach(() => {
  resetSiteState();
  probes.length = 0;
  world.health = health(OPENAPI_SHA256);
  world.pages = json(LIST);
  world.page = 200;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = new URL(input);
      if (url.pathname === "/api/health" || url.pathname === "/api/pages") {
        const answer = url.pathname === "/api/health" ? world.health : world.pages;
        if (answer instanceof Error) throw answer;
        return answer.clone();
      }
      probes.push(new Request(url, init));
      return new Response("<html></html>", { status: world.page });
    }),
  );
});

const request = (path: string, headers: Record<string, string> = {}) =>
  new NextRequest(`http://localhost:3000${path}`, { headers });

/** The request headers a response hands on to the page (Next names them in one header). */
function forwarded(response: Response, name: string): string | null {
  const overridden = response.headers.get("x-middleware-override-headers") ?? "";
  if (!overridden.split(",").includes(name)) return null;
  return response.headers.get(`x-middleware-request-${name}`);
}

const rewrittenTo = (response: Response) => response.headers.get("x-middleware-rewrite");

describe("proxy, the API good", () => {
  it("lets a page through, telling it the state and the data version", async () => {
    const response = await proxy(request("/football/seasons/1976-77"));
    expect(response.status).toBe(200);
    expect(rewrittenTo(response)).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(forwarded(response, STATE_HEADER)).toBe("ok");
    expect(forwarded(response, VERSION_HEADER)).toBe("v1");
    expect(forwarded(response, UNAVAILABLE_HEADER)).toBeNull();
  });

  it("answers 404 through a rewrite to an address no route has, for an address that is no page", async () => {
    for (const path of [
      "/football/games/13",
      "/football/games/abc",
      "/cricket/games/1",
      "/players/5",
    ]) {
      const response = await proxy(request(path));
      expect(response.status, path).toBe(404);
      expect(rewrittenTo(response), path).toBe(`http://localhost:3000${NOT_FOUND_PATH}`);
      expect(forwarded(response, STATE_HEADER), path).toBe("ok");
    }
  });

  it("lets every address through while the list of pages is unknown: the page's own notFound answers", async () => {
    world.pages = new Error("fetch failed");
    const response = await proxy(request("/football/games/13"));
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});

describe("proxy, the API not good", () => {
  it("answers 503 through a rewrite to /unavailable, with Retry-After, when no page answers", async () => {
    world.health = new TypeError("fetch failed");
    world.page = 500;
    const response = await proxy(request("/"));
    expect(response.status).toBe(503);
    expect(rewrittenTo(response)).toBe("http://localhost:3000/unavailable");
    expect(response.headers.get("retry-after")).toBe("60");
    expect(forwarded(response, UNAVAILABLE_HEADER)).toBe("down");
    expect(forwarded(response, STATE_HEADER)).toBeNull();
  });

  it("gives the page, 200, when the web server draws it from kept answers", async () => {
    world.health = new TypeError("fetch failed");
    const response = await proxy(request("/football/seasons/1976-77?_rsc=abc&x=1"));
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(forwarded(response, STATE_HEADER)).toBe("down");
    expect(forwarded(response, VERSION_HEADER)).toBeNull();
    expect(probes).toHaveLength(1);
    expect(probes[0]?.url).toBe("http://127.0.0.1:3000/football/seasons/1976-77?x=1");
    expect(probes[0]?.headers.get("accept")).toBe("text/html");
    expect(probes[0]?.headers.get(PROBE_HEADER)).toBe(probeToken());
  });

  it("does the same for another contract, and says so in the header", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    world.health = health("f".repeat(64));
    const response = await proxy(request("/nope"));
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(forwarded(response, STATE_HEADER)).toBe("contract");
    world.page = 503;
    resetSiteState();
    const refused = await proxy(request("/nope"));
    expect(refused.status).toBe(503);
    expect(forwarded(refused, UNAVAILABLE_HEADER)).toBe("contract");
  });

  it("is a 503 when the web server cannot ask for its own page", async () => {
    world.health = new TypeError("fetch failed");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL) => {
        const url = new URL(input);
        if (url.pathname.startsWith("/api/")) throw new TypeError("fetch failed");
        throw new DOMException("timed out", "TimeoutError");
      }),
    );
    expect((await proxy(request("/"))).status).toBe(503);
  });

  it("starts no second asking for the request that carries the secret", async () => {
    world.health = new TypeError("fetch failed");
    const response = await proxy(request("/", { [PROBE_HEADER]: probeToken() }));
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(probes).toHaveLength(0);
    expect(forwarded(response, PROBE_HEADER)).toBeNull();
  });

  it("starts no asking for a request with any marker: it can only get a page that fails", async () => {
    world.health = new TypeError("fetch failed");
    const response = await proxy(request("/", { [PROBE_HEADER]: "guess" }));
    expect(probes).toHaveLength(0);
    expect(forwarded(response, PROBE_HEADER)).toBeNull();
  });

  it("is a 503 for a page that is not found while no list is known: Next's blank shell cannot answer", async () => {
    world.health = new TypeError("fetch failed"); // a web server just started: no list
    world.page = 404;
    const response = await proxy(request("/football/games/12"));
    expect(response.status).toBe(503);
    expect(probes).toHaveLength(1);
  });

  it("lets an address with no route through when the list is known: its 404 is the full page", async () => {
    await proxy(request("/")); // the API is good: the list is loaded
    world.health = new TypeError("fetch failed");
    world.page = 404;
    vi.useFakeTimers({ now: Date.now() + 10_000 });
    const response = await proxy(request("/nope"));
    vi.useRealTimers();
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(probes).toHaveLength(1);
  });

  it("answers a malformed address with the full 404 even when no list is known", async () => {
    world.health = new TypeError("fetch failed");
    world.page = 500;
    const response = await proxy(request("/football/games/abc"));
    expect(response.status).toBe(404);
    expect(rewrittenTo(response)).toBe(`http://localhost:3000${NOT_FOUND_PATH}`);
    expect(forwarded(response, NOT_FOUND_HEADER)).toBe("1");
    expect(probes).toHaveLength(0);
  });

  it("still answers 404 for an address that is no page, from the last list it knew", async () => {
    await proxy(request("/")); // the API is good: the list is loaded
    world.health = new TypeError("fetch failed");
    vi.useFakeTimers({ now: Date.now() + 10_000 });
    const response = await proxy(request("/football/games/13"));
    vi.useRealTimers();
    expect(response.status).toBe(404);
    expect(forwarded(response, STATE_HEADER)).toBe("down");
    expect(probes).toHaveLength(0);
  });

  it("is the 503 in development, with no asking: nothing is kept there", async () => {
    vi.stubEnv("NODE_ENV", "development");
    world.health = new TypeError("fetch failed");
    const response = await proxy(request("/"));
    expect(response.status).toBe(503);
    expect(probes).toHaveLength(0);
  });
});

describe("the headers the gate sets", () => {
  it("are dropped when a client sends them", async () => {
    const forged = {
      [UNAVAILABLE_HEADER]: "down",
      [STATE_HEADER]: "down",
      [VERSION_HEADER]: "old",
      [PROBE_HEADER]: "guess",
    };
    const ok = await proxy(request("/", forged));
    expect(forwarded(ok, UNAVAILABLE_HEADER)).toBeNull();
    expect(forwarded(ok, PROBE_HEADER)).toBeNull();
    expect(forwarded(ok, STATE_HEADER)).toBe("ok");
    expect(forwarded(ok, VERSION_HEADER)).toBe("v1");
    world.health = new TypeError("fetch failed");
    world.page = 500;
    vi.useFakeTimers({ now: Date.now() + 10_000 });
    const down = await proxy(
      request("/", {
        [UNAVAILABLE_HEADER]: "contract",
        [STATE_HEADER]: "ok",
        [VERSION_HEADER]: "old",
      }),
    );
    vi.useRealTimers();
    expect(forwarded(down, UNAVAILABLE_HEADER)).toBe("down");
    expect(forwarded(down, VERSION_HEADER)).toBeNull();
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

describe("proxy, the request ID (T62)", () => {
  const GIVEN = "3f9c2a1b-5d4e-4f60-8a7b-9c0d1e2f3a4b";
  const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

  it("makes one for the page and the response, and drops the reader's own", async () => {
    const response = await proxy(
      request("/football/seasons/1976-77", { [REQUEST_ID_HEADER]: GIVEN }),
    );
    const made = forwarded(response, REQUEST_ID_HEADER);
    expect(made).toMatch(UUID);
    expect(made).not.toBe(GIVEN);
    expect(response.headers.get(REQUEST_ID_HEADER)).toBe(made);
  });

  it("puts it on the 404 and the 503 as well", async () => {
    const missing = await proxy(request("/football/games/13"));
    expect(missing.headers.get(REQUEST_ID_HEADER)).toBe(forwarded(missing, REQUEST_ID_HEADER));
    expect(missing.headers.get(REQUEST_ID_HEADER)).toMatch(UUID);
    world.health = new TypeError("fetch failed");
    world.page = 500;
    resetSiteState();
    const refused = await proxy(request("/"));
    expect(refused.status).toBe(503);
    expect(refused.headers.get(REQUEST_ID_HEADER)).toBe(forwarded(refused, REQUEST_ID_HEADER));
    expect(refused.headers.get(REQUEST_ID_HEADER)).toMatch(UUID);
  });

  it("keeps the ID of the gate's own try, the real token only, and hands the ID to that try", async () => {
    const own = await proxy(
      request("/", { [PROBE_HEADER]: probeToken(), [REQUEST_ID_HEADER]: GIVEN }),
    );
    expect(forwarded(own, REQUEST_ID_HEADER)).toBe(GIVEN);
    expect(own.headers.get(REQUEST_ID_HEADER)).toBe(GIVEN);
    const forged = await proxy(
      request("/", { [PROBE_HEADER]: "guess", [REQUEST_ID_HEADER]: GIVEN }),
    );
    expect(forwarded(forged, REQUEST_ID_HEADER)).not.toBe(GIVEN);
    world.health = new TypeError("fetch failed");
    resetSiteState();
    const view = await proxy(request("/football/seasons/1976-77"));
    expect(probes[0]?.headers.get(REQUEST_ID_HEADER)).toBe(forwarded(view, REQUEST_ID_HEADER));
  });
});
