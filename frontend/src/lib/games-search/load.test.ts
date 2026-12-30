import { expect, it, vi } from "vitest";
import type { GameSearch } from "../api/types";
import { parseGamesAddress } from "./filters";
import { loadSearch } from "./load";

const found = { total: 1 } as GameSearch;
const filters = parseGamesAddress({ opponent: "99999", result: "win" });

it("asks once when the API has the values", async () => {
  const ask = vi.fn(async () => found);
  await expect(loadSearch(filters, ask)).resolves.toEqual({ filters, found });
  expect(ask.mock.calls).toEqual([["football", "opponent=99999&result=win&limit=30"]]);
});

it("after a 404 asks again without the named filters, and shows that", async () => {
  const ask = vi.fn(async (_sport: string, query: string) =>
    query.includes("opponent") ? null : found,
  );
  const answer = await loadSearch(filters, ask);
  expect(answer.filters).toMatchObject({ opponent: "", result: "win" });
  expect(ask.mock.calls.map(([, query]) => query)).toEqual([
    "opponent=99999&result=win&limit=30",
    "result=win&limit=30",
  ]);
});

it("fails when even that is a 404", async () => {
  await expect(loadSearch(filters, async () => null)).rejects.toThrow("404");
});
