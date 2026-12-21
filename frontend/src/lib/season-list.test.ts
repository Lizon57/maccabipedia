import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "./api/client";
import type { SeasonSummary } from "./api/types";

const listSeasons = vi.fn();
vi.mock("./api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./api/client")>()),
  listSeasons: (...args: unknown[]) => listSeasons(...args),
}));

const { adjacentSeasons, fetchSeasonList, latestSeasons } = await import("./season-list");

function summary(label: string, id: number): SeasonSummary {
  const slug = label.replace("/", "-");
  return {
    season: { id, label, slug, start_year: Number(label.slice(0, 4)) },
    record: { games: 0, wins: 0, draws: 0, losses: 0, no_result: 0, scored: 0, conceded: 0 },
  } as SeasonSummary;
}

// The slice jumps: 1976/77 -> 1993/94 -> 2021/22.
const LIST = [summary("1976/77", 1), summary("1993/94", 2), summary("2021/22", 3)];

afterEach(() => vi.clearAllMocks());

describe("latestSeasons", () => {
  it("is newest first and at most n", () => {
    expect(latestSeasons(LIST).map((s) => s.label)).toEqual(["2021/22", "1993/94", "1976/77"]);
    expect(latestSeasons(LIST, 2).map((s) => s.label)).toEqual(["2021/22", "1993/94"]);
  });
  it("takes 4 of a longer list", () => {
    const long = ["1970/71", "1971/72", "1972/73", "1973/74", "1974/75"].map(summary);
    expect(latestSeasons(long).map((s) => s.label)).toEqual([
      "1974/75",
      "1973/74",
      "1972/73",
      "1971/72",
    ]);
  });
  it("is empty for an empty list", () => {
    expect(latestSeasons([])).toEqual([]);
  });
});

describe("adjacentSeasons", () => {
  it("goes by position in the list, across a jump", () => {
    const { previous, next } = adjacentSeasons(LIST, "1993-94");
    expect(previous?.label).toBe("1976/77");
    expect(next?.label).toBe("2021/22");
  });
  it("has no previous at the first season and no next at the last", () => {
    expect(adjacentSeasons(LIST, "1976-77")).toMatchObject({ previous: null });
    expect(adjacentSeasons(LIST, "1976-77").next?.slug).toBe("1993-94");
    expect(adjacentSeasons(LIST, "2021-22").next).toBeNull();
  });
  it("has none for a one-season sport or an unlisted slug", () => {
    expect(adjacentSeasons([summary("2021/22", 3)], "2021-22")).toEqual({
      previous: null,
      next: null,
    });
    expect(adjacentSeasons(LIST, "1900-01")).toEqual({ previous: null, next: null });
  });
});

describe("fetchSeasonList", () => {
  it("returns the list", async () => {
    listSeasons.mockResolvedValue(LIST);
    await expect(fetchSeasonList("football")).resolves.toEqual(LIST);
  });
  it("logs and returns null on an ApiError", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    listSeasons.mockRejectedValue(new ApiError("API request failed", 0, "http://x", ""));
    await expect(fetchSeasonList("football")).resolves.toBeNull();
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
  it("lets any other error through", async () => {
    listSeasons.mockRejectedValue(new Error("bug"));
    await expect(fetchSeasonList("football")).rejects.toThrow("bug");
  });
});
