import { afterEach, describe, expect, it, vi } from "vitest";
import { API_BASE_URL, ApiError, getSeasonGames } from "./client";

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

afterEach(() => vi.unstubAllGlobals());

describe("getSeasonGames", () => {
  it("returns the body on 200 and calls the right URL without caching", async () => {
    const fetchMock = stubFetch(json({ games: [] }));
    await expect(getSeasonGames("basketball", "1976-77")).resolves.toEqual({ games: [] });
    expect(fetchMock).toHaveBeenCalledWith(
      `${API_BASE_URL}/api/sports/basketball/seasons/1976-77/games`,
      expect.objectContaining({ cache: "no-store" }),
    );
  });

  it("returns null on 404", async () => {
    stubFetch(json({ detail: "x" }, 404));
    await expect(getSeasonGames("basketball", "2030-31")).resolves.toBeNull();
  });

  it("throws ApiError with the status on 500", async () => {
    stubFetch(new Response("boom", { status: 500, headers: { "content-type": "text/plain" } }));
    await expect(getSeasonGames("basketball", "1976-77")).rejects.toMatchObject({
      name: "ApiError",
      status: 500,
      bodyStart: "boom",
    });
  });

  it("throws ApiError carrying the body start on a 200 HTML page", async () => {
    stubFetch(
      new Response(`<html>${"x".repeat(600)}`, { headers: { "content-type": "text/html" } }),
    );
    const error = await getSeasonGames("basketball", "1976-77").catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(200);
    expect(error.bodyStart).toHaveLength(500);
    expect(error.bodyStart.startsWith("<html>")).toBe(true);
  });

  it("throws ApiError on a 200 JSON response with an invalid body", async () => {
    stubFetch(new Response("not json", { headers: { "content-type": "application/json" } }));
    await expect(getSeasonGames("basketball", "1976-77")).rejects.toMatchObject({
      name: "ApiError",
      status: 200,
      bodyStart: "not json",
    });
  });

  it("throws ApiError on a network error", async () => {
    stubFetch(new TypeError("fetch failed"));
    await expect(getSeasonGames("basketball", "1976-77")).rejects.toBeInstanceOf(ApiError);
  });
});
