import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STATE_HEADER, VERSION_HEADER } from "./gate";
import { REQUEST_ID_HEADER } from "./request-id";

// The headers the gate would send with the request; each test sets them.
let incoming = new Headers();
vi.mock("next/headers", () => ({ headers: async () => incoming }));

const { ApiError, getGame, getMenu, searchGames } = await import("./client");
const { kept } = await import("./kept");

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/** Each call gets the next answer; the last one repeats. A `Response` is read once: a function. */
function stubFetch(...answers: (() => Response | Error)[]) {
  let calls = 0;
  const fn = vi.fn(async () => {
    const next = answers[Math.min(calls++, answers.length - 1)]?.();
    if (next instanceof Error) throw next;
    return next ?? json({});
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

const gate = (state: string, version?: string) => {
  incoming = new Headers({ [STATE_HEADER]: state });
  if (version !== undefined) incoming.set(VERSION_HEADER, version);
};

const GAME = { id: 12, sport: "basketball" };
const boom = () => new Response("boom", { status: 500, headers: { "content-type": "text/plain" } });
const good =
  (body: unknown = GAME) =>
  () =>
    json(body);
const status = (code: number) => () => json({ detail: "Not Found" }, code);
const refused = () => new TypeError("fetch failed");

beforeEach(() => {
  kept.clear();
  vi.useFakeTimers();
  vi.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  incoming = new Headers();
});

describe("a good answer is kept", () => {
  it("is used again, while the data version is the same: the API is asked once", async () => {
    gate("ok", "v1");
    const fetchMock = stubFetch(good());
    await expect(getGame("basketball", 12)).resolves.toEqual(GAME);
    await expect(getGame("basketball", 12)).resolves.toEqual(GAME);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("is asked again under another data version", async () => {
    gate("ok", "v1");
    const fetchMock = stubFetch(good(), good({ ...GAME, id: 13 }));
    await getGame("basketball", 12);
    gate("ok", "v2");
    await expect(getGame("basketball", 12)).resolves.toEqual({ ...GAME, id: 13 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("is asked again when 10 minutes old, and not before", async () => {
    gate("ok", "v1");
    const fetchMock = stubFetch(good());
    await getGame("basketball", 12);
    vi.advanceTimersByTime(10 * 60 * 1000 - 1);
    await getGame("basketball", 12);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    await getGame("basketball", 12);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("keeps nothing without the gate's headers (a test, next dev)", async () => {
    incoming = new Headers();
    const fetchMock = stubFetch(good());
    await getGame("basketball", 12);
    await getGame("basketball", 12);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("keeps nothing in development, whatever the gate says", async () => {
    vi.stubEnv("NODE_ENV", "development");
    gate("ok", "v1");
    const fetchMock = stubFetch(good());
    await getGame("basketball", 12);
    await getGame("basketball", 12);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("an address with a query is never kept (the game search, T13)", () => {
  it("asks the API every time, and throws when it fails", async () => {
    gate("ok", "v1");
    const fetchMock = stubFetch(good(), good(), boom);
    await searchGames("football", "limit=30");
    await searchGames("football", "limit=30");
    await expect(searchGames("football", "limit=30")).rejects.toBeInstanceOf(ApiError);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(kept.bytes).toBe(0);
  });
});

describe("only a good answer is kept", () => {
  it("never an error: the next call asks again", async () => {
    gate("ok", "v1");
    const fetchMock = stubFetch(boom, refused, good());
    await expect(getGame("basketball", 12)).rejects.toBeInstanceOf(ApiError);
    await expect(getGame("basketball", 12)).rejects.toBeInstanceOf(ApiError);
    await expect(getGame("basketball", 12)).resolves.toEqual(GAME);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("never a 404, and a 404 drops what was kept", async () => {
    gate("ok", "v1");
    const fetchMock = stubFetch(status(404), status(404), good(), status(404));
    await expect(getGame("basketball", 12)).resolves.toBeNull();
    await expect(getGame("basketball", 12)).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    gate("ok", "v2");
    await getGame("basketball", 12); // kept: GAME under v2
    gate("ok", "v3");
    await expect(getGame("basketball", 12)).resolves.toBeNull(); // the page is gone in v3
    // Now the API fails: nothing is kept any more, so there is nothing to fall back on.
    stubFetch(boom);
    await expect(getGame("basketball", 12)).rejects.toBeInstanceOf(ApiError);
  });
});

describe("when the API fails", () => {
  it("a kept answer of another version and any age is used, an unkept one throws", async () => {
    gate("ok", "v1");
    stubFetch(good());
    await getGame("basketball", 12);
    vi.advanceTimersByTime(60 * 60 * 1000);
    gate("ok", "v2");
    stubFetch(boom);
    await expect(getGame("basketball", 12)).resolves.toEqual(GAME);
    await expect(getGame("basketball", 99)).rejects.toBeInstanceOf(ApiError);
  });
});

describe("the request ID (T62)", () => {
  const ID = "3f9c2a1b-5d4e-4f60-8a7b-9c0d1e2f3a4b";

  it("is sent to the API with the page's own, and none outside a request", async () => {
    gate("ok", "v1");
    incoming.set(REQUEST_ID_HEADER, ID);
    const calls = stubFetch(good()).mock.calls as unknown as [string, RequestInit][];
    await getGame("basketball", 12);
    expect(calls[0]?.[1]).toMatchObject({ headers: { [REQUEST_ID_HEADER]: ID } });
    incoming = new Headers({ [REQUEST_ID_HEADER]: "not-an-id" });
    await getGame("basketball", 13);
    expect(calls[1]?.[1]?.headers).not.toHaveProperty(REQUEST_ID_HEADER);
  });

  it("is on the line that says a kept answer was used", async () => {
    const lines: string[] = [];
    vi.spyOn(console, "log").mockImplementation((line: string) => {
      lines.push(line);
    });
    gate("ok", "v1");
    incoming.set(REQUEST_ID_HEADER, ID);
    stubFetch(good());
    await getGame("basketball", 12);
    gate("ok", "v2");
    incoming.set(REQUEST_ID_HEADER, ID);
    stubFetch(boom);
    await getGame("basketball", 12);
    expect(lines.at(-1)).not.toContain("?");
    expect(JSON.parse(lines.at(-1) as string)).toMatchObject({
      level: "warning",
      event: "kept_answer_used",
      request_id: ID,
    });
  });
});

describe("when the gate says the API is not good", () => {
  it.each(["down", "contract"])(
    "(%s) the API is never asked: a kept answer, else ApiError",
    async (state) => {
      gate("ok", "v1");
      stubFetch(good());
      await getGame("basketball", 12);
      vi.advanceTimersByTime(60 * 60 * 1000);
      gate(state);
      const fetchMock = stubFetch(good({ nope: true }));
      await expect(getGame("basketball", 12)).resolves.toEqual(GAME);
      await expect(getGame("basketball", 99)).rejects.toBeInstanceOf(ApiError);
      await expect(getMenu()).rejects.toBeInstanceOf(ApiError);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );
});
