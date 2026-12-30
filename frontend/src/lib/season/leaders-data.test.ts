import { describe, expect, it } from "vitest";
import type { Leaders } from "@/lib/api/types";
import { leadersModel } from "../leaders";
import { packLeaders, unpackLeaders } from "./leaders-data";
import { LEADERS_PREFIX } from "./section-ids";

const list = (
  stat: "appearances" | "goals" | "assists",
  over: Partial<Leaders["kinds"][number]["lists"][number]> = {},
) => ({
  stat,
  recorded: 10,
  ranked: true,
  count: 2,
  rows: [
    { person_id: 2, value: 9 },
    { person_id: 1, value: 4 },
  ],
  ...over,
});

const leaders: Leaders = {
  people: [
    { id: 1, name: "דן", placeholder: false, has_page: true },
    { id: 2, name: "גיא", placeholder: false, has_page: false },
  ],
  kinds: [
    {
      kind: "all",
      games: 12,
      lists: [
        list("appearances", { recorded: 12 }),
        list("goals"),
        list("assists", { recorded: 0, count: 0, rows: [] }),
      ],
    },
    { kind: "league", games: 10, lists: [list("appearances")] },
    { kind: "cup", games: 2, lists: [list("goals", { recorded: 1, ranked: false, rows: [] })] },
  ],
};

function roundTrip(data: Leaders) {
  const model = leadersModel(data, "football", LEADERS_PREFIX);
  if (model === null) throw new Error("no model");
  // Through JSON: what the browser gets.
  const text = JSON.stringify(packLeaders(model));
  return { model, text, back: unpackLeaders(JSON.parse(text)) };
}

describe("the leaders packed and unpacked", () => {
  it("equal the model: tabs, cards, ties, a partly recorded list and the notes", () => {
    const { model, back } = roundTrip(leaders);
    expect(model.kinds).toHaveLength(3);
    expect(model.kinds[0]?.cards[1]?.partial).not.toBeNull();
    expect(model.kinds[0]?.missing).not.toBeNull();
    expect(back).toEqual(model);
  });

  it("equal the model when no tab has a list", () => {
    const none = leaders.kinds.map((kind) => ({
      ...kind,
      lists: [list("goals", { recorded: 1, ranked: false, rows: [] })],
    }));
    const { model, back } = roundTrip({ ...leaders, kinds: none });
    expect(model.none).not.toBeNull();
    expect(back).toEqual(model);
  });

  it("refuse a list of which only the first rows were sent", () => {
    const kinds = leaders.kinds.map((kind) => ({
      ...kind,
      lists: kind.lists.map((one) => ({ ...one, count: 30 })),
    }));
    const model = leadersModel({ ...leaders, kinds }, "football", LEADERS_PREFIX, () => "/api/x");
    if (model === null) throw new Error("no model");
    expect(() => packLeaders(model)).toThrow("full list");
  });

  it("name each person once", () => {
    expect(roundTrip(leaders).text.split("גיא")).toHaveLength(2);
  });
});
