import { describe, expect, it } from "vitest";
import { pageSetOf } from "../page-exists";
import { BUILT, type PageKind } from "../routes";
import { BOARD, boardModel } from "./board";

const known = pageSetOf(
  {
    sports: [
      {
        sport: "football",
        seasons: ["1937", "1938"],
        games: [1, 2, 3],
        opponents: [5],
        venues: [3],
        competitions: [],
      },
      {
        sport: "basketball",
        seasons: ["1977-78"],
        games: [4],
        opponents: [6, 7],
        venues: [],
        competitions: [],
      },
    ],
    players: [8, 9],
    coaches: [11],
    songs: [10],
    library: [12],
  },
  "v1",
);

describe("boardModel", () => {
  it("has every built kind of page once, and no other", () => {
    const { pages, portals } = boardModel(null);
    const shown = [...pages, ...portals].map((row) => row.kind);
    const built = (Object.keys(BUILT) as PageKind[]).filter((kind) => BUILT[kind]);
    expect(shown.sort()).toEqual(built.filter((kind) => kind !== "home").sort());
    // A line waits for its page nowhere: one that is written is of a built kind.
    for (const [kind, line] of Object.entries(BOARD)) {
      expect(line !== null, kind).toBe(BUILT[kind as PageKind]);
    }
  });

  it("counts the pages of all branches, and leaves the count out when they are not known", () => {
    const counts = (set: typeof known | null) => boardModel(set).pages.map((row) => row.count);
    expect(counts(known)).toEqual(["3", "4", "2", "1", "3", "1", "0", "1", "1", "3"]);
    expect(counts(null)).toEqual([null, null, null, null, null, null, null, null, null, null]);
  });

  it("leads a ball to a random page of its branch, and a cabinet's to that one cabinet", () => {
    const ball = (kind: PageKind) =>
      boardModel(null).pages.find((row) => row.kind === kind)?.balls[1];
    expect(ball("game")).toMatchObject({
      href: "/random/game/basketball",
      name: "עמוד משחק אקראי, כדורסל",
    });
    expect(ball("cabinet")).toMatchObject({
      href: "/basketball/titles",
      name: "ארון תארים, כדורסל",
    });
    const books = boardModel(null).pages.find((row) => row.kind === "libraryItem")?.balls;
    expect(books?.map((one) => one.sport)).toEqual(["football", "basketball"]); // no volleyball books
  });
});
