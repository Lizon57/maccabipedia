import { describe, expect, it, vi } from "vitest";
import { API_BASE_URL } from "./base-url";
import { ApiError, getGame, getMenu, getPlayer, getSeasonGames, getTitles } from "./client";

function stubFetch(response: Response | Error) {
  const fn = vi.fn(async () => {
    if (response instanceof Error) throw response;
    return response;
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

// A small game-shaped body, as get_game returns it (only the fields the test reads matter).
const GAME = {
  id: 12,
  played_on: "1977-06-01",
  sport: "basketball",
  score: { maccabi: 94, opponent: 85 },
  result: "win",
  previous: null,
  next: null,
};

describe("getGame", () => {
  it("returns the body on 200 and calls the right URL without caching", async () => {
    const fetchMock = stubFetch(json(GAME));
    await expect(getGame("basketball", 12)).resolves.toEqual(GAME);
    expect(fetchMock).toHaveBeenCalledWith(
      `${API_BASE_URL}/api/sports/basketball/games/12`,
      expect.objectContaining({ cache: "no-store" }),
    );
  });

  it("returns null on 404", async () => {
    stubFetch(json({ detail: "x" }, 404));
    await expect(getGame("basketball", 999)).resolves.toBeNull();
  });

  it("throws ApiError with the status on 500", async () => {
    stubFetch(new Response("boom", { status: 500, headers: { "content-type": "text/plain" } }));
    await expect(getGame("basketball", 12)).rejects.toMatchObject({
      name: "ApiError",
      status: 500,
      bodyStart: "boom",
    });
  });

  it("throws ApiError carrying the body start on a 200 HTML page", async () => {
    stubFetch(
      new Response(`<html>${"x".repeat(600)}`, { headers: { "content-type": "text/html" } }),
    );
    const error = await getGame("basketball", 12).catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(200);
    expect(error.bodyStart).toHaveLength(500);
    expect(error.bodyStart.startsWith("<html>")).toBe(true);
  });

  it("throws ApiError on a 200 JSON response with an invalid body", async () => {
    stubFetch(new Response("not json", { headers: { "content-type": "application/json" } }));
    await expect(getGame("basketball", 12)).rejects.toMatchObject({
      name: "ApiError",
      status: 200,
      bodyStart: "not json",
    });
  });

  it("throws ApiError on a network error", async () => {
    stubFetch(new TypeError("fetch failed"));
    await expect(getGame("basketball", 12)).rejects.toBeInstanceOf(ApiError);
  });
});

describe("getSeasonGames", () => {
  it("calls the season's games URL and returns the body", async () => {
    const body = { sport: "football", games: [] };
    const fetchMock = stubFetch(json(body));
    await expect(getSeasonGames("football", "1976-77")).resolves.toEqual(body);
    expect(fetchMock).toHaveBeenCalledWith(
      `${API_BASE_URL}/api/sports/football/seasons/1976-77`,
      expect.objectContaining({ cache: "no-store" }),
    );
  });
  it("returns null on 404", async () => {
    stubFetch(json({ detail: "x" }, 404));
    await expect(getSeasonGames("football", "1975-76")).resolves.toBeNull();
  });
});

describe("getPlayer", () => {
  it("calls the player's URL and returns the body", async () => {
    const body = { sport: "football", person: { id: 12974 } };
    const fetchMock = stubFetch(json(body));
    await expect(getPlayer(12974)).resolves.toEqual(body);
    expect(fetchMock).toHaveBeenCalledWith(
      `${API_BASE_URL}/api/players/12974`,
      expect.objectContaining({ cache: "no-store" }),
    );
  });
  it("returns null on 404 (no such person, or one with no page)", async () => {
    stubFetch(json({ detail: "x" }, 404));
    await expect(getPlayer(1)).resolves.toBeNull();
  });
});

describe("getMenu", () => {
  it("calls the menu URL", async () => {
    const fetchMock = stubFetch(json({ sports: [] }));
    await expect(getMenu()).resolves.toEqual({ sports: [] });
    expect(fetchMock).toHaveBeenCalledWith(
      `${API_BASE_URL}/api/menu`,
      expect.objectContaining({ cache: "no-store" }),
    );
  });
  it("throws ApiError on a 404 (the API always has a menu) and on a 500", async () => {
    stubFetch(json({ detail: "x" }, 404));
    await expect(getMenu()).rejects.toBeInstanceOf(ApiError);
    stubFetch(new Response("boom", { status: 500, headers: { "content-type": "text/plain" } }));
    await expect(getMenu()).rejects.toMatchObject({ status: 500 });
  });
});

describe("getTitles", () => {
  it("calls the titles URL and throws ApiError on a 404", async () => {
    const fetchMock = stubFetch(json({ sports: [], latest: [] }));
    await expect(getTitles()).resolves.toEqual({ sports: [], latest: [] });
    expect(fetchMock).toHaveBeenCalledWith(
      `${API_BASE_URL}/api/titles`,
      expect.objectContaining({ cache: "no-store" }),
    );
    stubFetch(json({ detail: "x" }, 404));
    await expect(getTitles()).rejects.toBeInstanceOf(ApiError);
  });
});

describe("the timeout", () => {
  const timeoutError = () => new DOMException("The operation timed out.", "TimeoutError");

  /** Replaces the 5 s timer by a signal the test fires itself. */
  function controlledTimeout() {
    const controller = new AbortController();
    const spy = vi.spyOn(AbortSignal, "timeout").mockReturnValue(controller.signal);
    return { spy, fire: () => controller.abort(timeoutError()) };
  }

  it("gives every call a 5 s signal", async () => {
    const { spy } = controlledTimeout();
    const fetchMock = stubFetch(json([]));
    await getMenu();
    expect(spy).toHaveBeenCalledWith(5000);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it("turns a request that never answers into an ApiError", async () => {
    const { fire } = controlledTimeout();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init.signal?.addEventListener("abort", () => reject(init.signal?.reason));
          }),
      ),
    );
    const pending = getGame("football", 1).catch((e) => e);
    await new Promise((resolve) => setTimeout(resolve, 0)); // the call is waiting for its answer
    fire();
    const error = await pending;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(0);
    expect(error.message).toContain("no answer in 5000 ms");
  });

  it("turns a body that stalls into an ApiError too, so no caller has to catch anything else", async () => {
    const { fire } = controlledTimeout();
    const stalled = new ReadableStream({
      start(stream) {
        stream.enqueue(new TextEncoder().encode("[{"));
      },
    });
    const response = new Response(stalled, { headers: { "content-type": "application/json" } });
    // The stream is cancelled by the abort in a real fetch; here the read rejects when it fires.
    vi.spyOn(response, "text").mockImplementation(
      () =>
        new Promise<string>((_resolve, reject) => {
          setTimeout(() => reject(timeoutError()), 0);
        }),
    );
    stubFetch(response);
    const pending = getMenu().catch((e) => e);
    fire();
    const error = await pending;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(200);
    expect(error.message).toContain("no answer in 5000 ms");
  });

  it("does the same for a stalled error body", async () => {
    controlledTimeout();
    const response = new Response("x", { status: 502 });
    vi.spyOn(response, "text").mockRejectedValue(timeoutError());
    stubFetch(response);
    await expect(getGame("football", 1)).rejects.toMatchObject({ name: "ApiError", status: 502 });
  });
});
