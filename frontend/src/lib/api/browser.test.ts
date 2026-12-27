import { describe, expect, it, vi } from "vitest";
import { BROWSER_TIMEOUT_MS, getLeaderList } from "./browser";

const ADDRESS = "/api/sports/football/opponents/1/leaders/all/appearances";
const LIST = { people: [], list: { stat: "appearances", rows: [] } };
const answer = (body: string, status = 200, type = "application/json") =>
  vi.fn(async () => new Response(body, { status, headers: { "content-type": type } }));

describe("getLeaderList", () => {
  it("asks the address once, with a timeout, and gives the answer", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const fetchMock = answer(JSON.stringify(LIST));
    vi.stubGlobal("fetch", fetchMock);
    await expect(getLeaderList(ADDRESS)).resolves.toEqual(LIST);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(timeout).toHaveBeenCalledWith(BROWSER_TIMEOUT_MS);
    const signal = timeout.mock.results[0]?.value;
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(fetchMock).toHaveBeenCalledWith(ADDRESS, expect.objectContaining({ signal }));
  });

  it.each([
    ["a 404", answer("{}", 404)],
    ["a 500", answer("boom", 500, "text/plain")],
    ["an HTML page", answer("<!doctype html>", 200, "text/html")],
    ["broken JSON", answer("{", 200)],
  ])("throws on %s", async (_name, fetchMock) => {
    vi.stubGlobal("fetch", fetchMock);
    await expect(getLeaderList(ADDRESS)).rejects.toThrow();
  });

  it("throws when the call times out", async () => {
    const late = new DOMException("The operation timed out.", "TimeoutError");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(late)),
    );
    await expect(getLeaderList(ADDRESS)).rejects.toThrow("timed out");
  });
});
