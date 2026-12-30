import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, it, describe as suite } from "vitest";
import {
  classify,
  describeApi,
  expectedIdentity,
  isPortHeld,
  isProductionSite,
  probeHealth,
  sha256File,
} from "./health.mjs";

const EXPECTED = { data_version: "a".repeat(64), openapi_sha256: "b".repeat(64) };
const ok = (body) => ({ ok: true, body });

suite("expectedIdentity", () => {
  it("hashes the exact bytes of the manifest and the spec", () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "mp-health-"));
    try {
      mkdirSync(path.join(root, "data", "static"), { recursive: true });
      mkdirSync(path.join(root, "backend"));
      writeFileSync(path.join(root, "data", "static", "manifest.json"), "{}\n");
      writeFileSync(path.join(root, "backend", "openapi.json"), Buffer.from("שלום\n", "utf8"));
      const identity = expectedIdentity(root);
      // sha256("{}\n") and sha256("שלום\n" as UTF-8)
      expect(identity.data_version).toBe(
        "ca3d163bab055381827226140568f3bef7eaac187cebd76878e0b63e9e442356",
      );
      expect(identity.openapi_sha256).toBe(sha256File(path.join(root, "backend", "openapi.json")));
      expect(identity.openapi_sha256).toMatch(/^[0-9a-f]{64}$/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("reads the manifest of another data folder when given one", () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "mp-health-"));
    try {
      mkdirSync(path.join(root, "other", "static"), { recursive: true });
      mkdirSync(path.join(root, "backend"));
      writeFileSync(path.join(root, "other", "static", "manifest.json"), "{}\n");
      writeFileSync(path.join(root, "backend", "openapi.json"), "{}\n");
      // No data/ folder in root: only the given folder can have been read.
      expect(expectedIdentity(root, path.join(root, "other")).data_version).toBe(
        "ca3d163bab055381827226140568f3bef7eaac187cebd76878e0b63e9e442356",
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("throws when a file is missing", () => {
    expect(() => expectedIdentity(path.join(os.tmpdir(), "mp-no-such-root"))).toThrow();
  });
});

suite("classify", () => {
  it("current: both hashes equal", () => {
    expect(classify(ok({ status: "ok", ...EXPECTED }), EXPECTED)).toEqual({ kind: "current" });
  });

  it("stale: data differs", () => {
    const body = { status: "ok", ...EXPECTED, data_version: "c".repeat(64) };
    expect(classify(ok(body), EXPECTED)).toEqual({ kind: "stale", differs: ["data"] });
  });

  it("stale: contract differs", () => {
    const body = { status: "ok", ...EXPECTED, openapi_sha256: "c".repeat(64) };
    expect(classify(ok(body), EXPECTED)).toEqual({ kind: "stale", differs: ["contract"] });
  });

  it("stale: both differ", () => {
    const body = { status: "ok", data_version: "c", openapi_sha256: "d" };
    expect(classify(ok(body), EXPECTED).differs).toEqual(["data", "contract"]);
  });

  it("stale: a pre-T10 health has no identity", () => {
    expect(classify(ok({ status: "ok" }), EXPECTED)).toEqual({
      kind: "stale",
      differs: ["identity"],
    });
  });

  it("foreign: not ok, not an object, or an unreachable probe", () => {
    expect(classify(ok({ status: "down" }), EXPECTED).kind).toBe("foreign");
    expect(classify(ok(null), EXPECTED).kind).toBe("foreign");
    expect(classify(ok([1]), EXPECTED).kind).toBe("foreign");
    expect(classify({ ok: false, reason: "/api/health is text/html" }, EXPECTED)).toEqual({
      kind: "foreign",
      reason: "/api/health is text/html",
    });
  });
});

suite("describeApi", () => {
  it("names each class", () => {
    expect(describeApi({ kind: "current" })).toContain("current MaccabiPedia API");
    expect(describeApi({ kind: "stale", differs: ["data"] })).toContain("data differs");
    expect(describeApi({ kind: "stale", differs: ["contract"] })).toContain("contract differs");
    expect(describeApi({ kind: "stale", differs: ["identity"] })).toContain(
      "no data or contract hash",
    );
    expect(describeApi({ kind: "foreign", reason: "connection refused" })).toContain(
      "not a MaccabiPedia",
    );
  });
});

const servers = [];
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise((done) => server.close(done))));
});

function serve(handler) {
  return new Promise((resolve) => {
    const server = http.createServer(handler);
    servers.push(server);
    server.listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${server.address().port}`));
  });
}

suite("probeHealth", () => {
  it("returns the parsed body", async () => {
    const url = await serve((_, res) => {
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ status: "ok" }));
    });
    expect(await probeHealth(url)).toEqual({ ok: true, body: { status: "ok" } });
  });

  it("gives a reason for non-200, HTML, bad JSON and a closed port, never throwing", async () => {
    const notFound = await serve((_, res) => {
      res.statusCode = 404;
      res.end("no");
    });
    expect((await probeHealth(notFound)).reason).toContain("404");
    const html = await serve((_, res) => {
      res.setHeader("content-type", "text/html");
      res.end("<html></html>");
    });
    expect((await probeHealth(html)).reason).toContain("text/html");
    const badJson = await serve((_, res) => {
      res.setHeader("content-type", "application/json");
      res.end("{oops");
    });
    expect((await probeHealth(badJson)).reason).toContain("not valid JSON");
    const closed = await new Promise((resolve) => {
      const probe = net.createServer().listen(0, "127.0.0.1", () => {
        const { port } = probe.address();
        probe.close(() => resolve(`http://127.0.0.1:${port}`));
      });
    });
    expect(await probeHealth(closed)).toEqual({ ok: false, reason: "connection refused" });
  });

  it("times out on a server that never answers", async () => {
    const url = await serve(() => {});
    expect(await probeHealth(url, 100)).toEqual({ ok: false, reason: "no answer in time" });
  });
});

suite("isPortHeld", () => {
  it("is true while something listens and false after", async () => {
    const server = net.createServer();
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();
    expect(await isPortHeld(port)).toBe(true);
    await new Promise((resolve) => server.close(resolve));
    expect(await isPortHeld(port)).toBe(false);
  });
});

suite("isProductionSite", () => {
  const ask = async (cacheControl) => {
    const server = http.createServer((_request, response) => {
      response.writeHead(200, { "cache-control": cacheControl }).end();
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const url = `http://127.0.0.1:${server.address().port}`;
    const answer = await isProductionSite(url);
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    return { answer, url };
  };

  it("knows next start by the 30-day picture header", async () => {
    expect((await ask("public, max-age=2592000, stale-while-revalidate=31536000")).answer).toBe(
      true,
    );
    const dev = await ask("public, max-age=0");
    expect(dev.answer).toBe(false);
    expect(await isProductionSite(dev.url)).toBe(false); // nothing listening any more
  });

  it("cannot tell when the site does not answer in time", async () => {
    const server = http.createServer(() => {});
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    expect(await isProductionSite(`http://127.0.0.1:${server.address().port}`, 200)).toBeNull();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });
});
