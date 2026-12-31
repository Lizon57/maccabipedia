import { beforeEach, describe, expect, it, vi } from "vitest";
import { OPENAPI_SHA256 } from "./schema.gen";
import {
  FRESH_MS,
  HUNG_MS,
  knownPages,
  probeToken,
  resetSiteState,
  siteHealth,
} from "./site-state";

const json = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
const healthy = (version: string) =>
  json({ status: "ok", data_version: version, openapi_sha256: OPENAPI_SHA256 });
const LIST = {
  sports: [{ sport: "football", seasons: ["1976-77"], games: [12], opponents: [] }],
  players: [],
  coaches: [],
  songs: [],
};

type Answer = () => Response | Error;
const answers: { health: Answer; pages: Answer } = {
  health: () => healthy("v1"),
  pages: () => json(LIST),
};
const calls = { health: 0, pages: 0 };

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000);
  resetSiteState();
  calls.health = 0;
  calls.pages = 0;
  answers.health = () => healthy("v1");
  answers.pages = () => json(LIST);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const which = url.endsWith("/api/health") ? "health" : "pages";
      calls[which]++;
      const answer = answers[which]();
      if (answer instanceof Error) throw answer;
      return answer;
    }),
  );
  vi.spyOn(console, "error").mockImplementation(() => {});
  return () => vi.useRealTimers();
});

describe("siteHealth", () => {
  it("is asked once per second, however many views", async () => {
    const [a, b] = await Promise.all([siteHealth(), siteHealth()]);
    expect(a).toEqual({ state: "ok", version: "v1", timedOut: false });
    expect(b).toBe(a);
    await siteHealth();
    expect(calls.health).toBe(1);
    vi.advanceTimersByTime(FRESH_MS);
    await siteHealth();
    expect(calls.health).toBe(2);
  });

  it("shows new data at the first view after a second", async () => {
    await siteHealth();
    answers.health = () => healthy("v2");
    vi.advanceTimersByTime(FRESH_MS);
    expect((await siteHealth()).version).toBe("v2");
  });

  it("believes a failure that came at once for a second too: the API back is seen at once", async () => {
    answers.health = () => new TypeError("fetch failed");
    expect((await siteHealth()).state).toBe("down");
    answers.health = () => healthy("v1");
    expect((await siteHealth()).state).toBe("down");
    vi.advanceTimersByTime(FRESH_MS);
    expect((await siteHealth()).state).toBe("ok");
  });

  it("believes a wait that ran out for 5 s: a hung API costs one wait per 5 s", async () => {
    answers.health = () => new DOMException("timed out", "TimeoutError");
    expect(await siteHealth()).toMatchObject({ state: "down", timedOut: true });
    vi.advanceTimersByTime(HUNG_MS - 1);
    await siteHealth();
    expect(calls.health).toBe(1);
    vi.advanceTimersByTime(1);
    await siteHealth();
    expect(calls.health).toBe(2);
  });
});

describe("knownPages", () => {
  const ok = (version: string) => ({ state: "ok" as const, version, timedOut: false });
  const down = { state: "down" as const, version: null, timedOut: false };

  it("loads the list once per data version and shares a load in flight", async () => {
    const [a, b] = await Promise.all([knownPages(ok("v1")), knownPages(ok("v1"))]);
    expect(a?.version).toBe("v1");
    expect(b).toBe(a);
    await knownPages(ok("v1"));
    expect(calls.pages).toBe(1);
    await knownPages(ok("v2"));
    expect(calls.pages).toBe(2);
  });

  it("is null when the list cannot be had, and not asked again for 5 s", async () => {
    answers.pages = () => new TypeError("fetch failed");
    await expect(knownPages(ok("v1"))).resolves.toBeNull();
    await expect(knownPages(ok("v1"))).resolves.toBeNull();
    expect(calls.pages).toBe(1);
    vi.advanceTimersByTime(HUNG_MS);
    answers.pages = () => json(LIST);
    await expect(knownPages(ok("v1"))).resolves.toMatchObject({ version: "v1" });
  });

  it("is null for a new version whose list fails: the old one may name wrong pages", async () => {
    await knownPages(ok("v1"));
    answers.pages = () => new Response("boom", { status: 500 });
    await expect(knownPages(ok("v2"))).resolves.toBeNull();
  });

  it("is loaded again after 10 minutes, and a reload that fails keeps the old list", async () => {
    await knownPages(ok("v1"));
    vi.advanceTimersByTime(10 * 60 * 1000 - 1);
    await knownPages(ok("v1"));
    expect(calls.pages).toBe(1);
    vi.advanceTimersByTime(1);
    answers.pages = () => new TypeError("fetch failed");
    await expect(knownPages(ok("v1"))).resolves.toMatchObject({ version: "v1" });
    await expect(knownPages(ok("v1"))).resolves.toMatchObject({ version: "v1" });
    expect(calls.pages).toBe(2);
    vi.advanceTimersByTime(HUNG_MS);
    answers.pages = () => json({ ...LIST, players: [5] });
    const again = await knownPages(ok("v1"));
    expect(again?.players.has(5)).toBe(true);
  });

  it("is kept no longer than health in development: an edited rule shows after a restart", async () => {
    vi.stubEnv("NODE_ENV", "development");
    await knownPages(ok("v1"));
    vi.advanceTimersByTime(FRESH_MS);
    await knownPages(ok("v1"));
    expect(calls.pages).toBe(2);
  });

  it("is not overwritten by a slow load asked under an older version", async () => {
    let release: () => void = () => {};
    const slow = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        if (calls.pages++ === 0) await slow; // the first load, for v1, is slow
        return json(LIST);
      }),
    );
    const first = knownPages(ok("v1"));
    await expect(knownPages(ok("v2"))).resolves.toMatchObject({ version: "v2" });
    release();
    await first;
    await expect(
      knownPages({ state: "down", version: null, timedOut: false }),
    ).resolves.toMatchObject({
      version: "v2",
    });
  });

  it("is the last list, of any version, while the API is not good, and never asks it", async () => {
    await expect(knownPages(down)).resolves.toBeNull();
    await knownPages(ok("v1"));
    await expect(knownPages(down)).resolves.toMatchObject({ version: "v1" });
    await expect(knownPages({ ...down, state: "contract" })).resolves.toMatchObject({
      version: "v1",
    });
    expect(calls.pages).toBe(1);
  });
});

describe("probeToken", () => {
  it("is one secret per web server", () => {
    expect(probeToken()).toMatch(/^[0-9a-f-]{36}$/);
    expect(probeToken()).toBe(probeToken());
  });
});
