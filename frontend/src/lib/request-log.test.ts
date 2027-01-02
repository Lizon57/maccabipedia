import diagnostics_channel from "node:diagnostics_channel";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PROBE_HEADER } from "./api/gate";
import { probeToken } from "./api/site-state";
import { isSkipped, logRequestError, startRequestLog } from "./request-log";

const ID = "3f9c2a1b-5d4e-4f60-8a7b-9c0d1e2f3a4b";

let lines: Record<string, unknown>[];
beforeEach(() => {
  lines = [];
  vi.spyOn(console, "log").mockImplementation((line: string) => {
    lines.push(JSON.parse(line));
  });
});
beforeAll(() => startRequestLog());

/** What Node publishes for one request: the same request object at the start and the finish. */
function view(url: string, id: string | null, status: number) {
  const request = { url, method: "GET", headers: { "x-request-id": "forged" } };
  const response = {
    statusCode: status,
    getHeader: (name: string) => (name === "x-request-id" && id !== null ? id : undefined),
  };
  diagnostics_channel.channel("http.server.request.start").publish({ request, response });
  // Next may rewrite the URL while it answers: the line keeps the path read at the start.
  request.url = "/rewritten";
  diagnostics_channel.channel("http.server.response.finish").publish({ request, response });
}

describe("request line", () => {
  it("logs path, status and the ID of the response, never the query or the request's own header", () => {
    view("/football/seasons/1976-77?q=secret", ID, 200);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({
      level: "info",
      service: "web",
      event: "request",
      request_id: ID,
      method: "GET",
      path: "/football/seasons/1976-77",
      status: 200,
    });
    expect(typeof lines[0]?.ms).toBe("number");
    expect(JSON.stringify(lines)).not.toContain("secret");
    expect(JSON.stringify(lines)).not.toContain("forged");
  });

  it("is a debug line in development", () => {
    vi.stubEnv("NODE_ENV", "development");
    view("/football/seasons/1976-77", ID, 200);
    expect(lines).toEqual([]);
  });

  it("logs nothing for Next's files, the API, or a response with no ID from the proxy", () => {
    view("/_next/static/a.js", ID, 200);
    view("/api/health", ID, 200);
    view("/logo.svg", null, 200);
    expect(lines).toEqual([]);
    expect(isSkipped("/api")).toBe(true);
    expect(isSkipped("/apiary")).toBe(false);
  });

  it("subscribes once, however often it is started", () => {
    startRequestLog();
    startRequestLog();
    view("/football/seasons/1976-77", ID, 404);
    expect(lines).toHaveLength(1);
  });
});

describe("a reader's own ID", () => {
  const sent = (url: string, headers: Record<string, string>) => {
    const request = { url, method: "GET", headers: { "x-request-id": "reader-id", ...headers } };
    const response = { statusCode: 404, getHeader: () => undefined };
    diagnostics_channel.channel("http.server.request.start").publish({ request, response });
    return request.headers as Record<string, string | undefined>;
  };

  it("is dropped where the proxy does not run (a static-file address)", () => {
    expect(sent("/nope.png", {})["x-request-id"]).toBeUndefined();
    expect(sent("/football/seasons/1976-77", {})["x-request-id"]).toBeUndefined();
  });

  it("stays for the API's rewrite and for the gate's own try", () => {
    expect(sent("/api/titles", {})["x-request-id"]).toBe("reader-id");
    expect(sent("/", { [PROBE_HEADER]: probeToken() })["x-request-id"]).toBe("reader-id");
    expect(sent("/", { [PROBE_HEADER]: "guess" })["x-request-id"]).toBeUndefined();
  });
});

describe("nothing private in a line", () => {
  const MARKERS = ["qrymark", "cookiemark", "agentmark", "refmark", "fwdmark", "203.0.113.9"];
  const headers = {
    cookie: "a=cookiemark",
    "user-agent": "agentmark",
    referer: "http://x/refmark",
    "x-forwarded-for": "fwdmark",
    "x-request-id": ID,
  };

  it.each(["json", "text"])("(%s) through the listener and the error line", (format) => {
    vi.stubEnv("LOG_FORMAT", format);
    const out: string[] = [];
    vi.spyOn(console, "log").mockImplementation((line: string) => {
      out.push(line);
    });
    const request = {
      url: "/football/seasons/1976-77?q=qrymark",
      method: "GET",
      headers: { ...headers },
      socket: { remoteAddress: "203.0.113.9" },
    };
    const response = { statusCode: 200, getHeader: () => ID };
    diagnostics_channel.channel("http.server.request.start").publish({ request, response });
    diagnostics_channel.channel("http.server.response.finish").publish({ request, response });
    logRequestError(new Error(`private-${format}`), {
      path: "/a?q=qrymark",
      method: "GET",
      headers,
    });
    expect(out).toHaveLength(2);
    for (const marker of MARKERS) expect(out.join("\n")).not.toContain(marker);
  });
});

describe("error line", () => {
  it("says which API call failed, so two failing calls of one view are two lines", () => {
    const request = { path: "/a", method: "GET", headers: { "x-request-id": ID } };
    const failing = (path: string) =>
      Object.assign(new Error("API returned 500"), {
        name: "ApiError",
        url: `http://127.0.0.1:8000${path}?q=qrymark`,
      });
    logRequestError(failing("/api/titles"), request);
    logRequestError(failing("/api/songs"), request);
    logRequestError(failing("/api/songs"), request);
    expect(lines.map((line) => line.message)).toEqual([
      "API returned 500 /api/titles",
      "API returned 500 /api/songs",
    ]);
    expect(JSON.stringify(lines)).not.toContain("qrymark");
  });

  it("logs the error with the ID, the digest and the path without its query", () => {
    const error = Object.assign(new Error("boom"), { digest: "99" });
    logRequestError(error, { path: "/a?q=secret", method: "GET", headers: { "x-request-id": ID } });
    expect(lines[0]).toMatchObject({
      level: "error",
      event: "error",
      request_id: ID,
      path: "/a",
      digest: "99",
      error: { type: "Error" },
    });
    expect(JSON.stringify(lines)).not.toContain("secret");
  });

  it("logs the same failure of one request once: Next reports a render more than once", () => {
    const request = { path: "/a", method: "GET", headers: { "x-request-id": ID } };
    logRequestError(Object.assign(new Error("again"), { digest: "1" }), request);
    logRequestError(Object.assign(new Error("again"), { digest: "2" }), request);
    logRequestError(new Error("another"), request);
    expect(lines.map((line) => line.message)).toEqual(["again", "another"]);
  });

  it("takes no ID that is not well formed", () => {
    logRequestError(new Error("x"), {
      path: "/a",
      method: "GET",
      headers: { "x-request-id": "no" },
    });
    expect(lines[0]).not.toHaveProperty("request_id");
  });
});
