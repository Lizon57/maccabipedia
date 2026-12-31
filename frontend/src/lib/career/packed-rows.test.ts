import { describe, expect, it } from "vitest";
import type { Cell } from "./columns";
import { packCells, packRows, unpackCell } from "./packed-rows";

describe("the packed numbers of the career", () => {
  it("come back with their text and star", () => {
    const cells: Cell[] = [
      { text: "1,024" },
      { text: "318", star: true },
      { text: "–" },
      { text: "12/20", ltr: true },
    ];
    expect(packCells(cells)).toEqual(["1,024", "318*", "–", "12/20"]);
    expect(packCells(cells).map(unpackCell)).toEqual([
      { text: "1,024" },
      { text: "318", star: true },
      { text: "–" },
      { text: "12/20" },
    ]);
  });

  it("keep a row's name and order", () => {
    const rows = [
      { key: "a", label: "ליגת העל", cells: [{ text: "3" }] },
      { key: "b", label: "גביע המדינה", cells: [{ text: "0", star: true }] },
    ];
    expect(packRows(rows)).toEqual([
      ["ליגת העל", ["3"]],
      ["גביע המדינה", ["0*"]],
    ]);
  });
});
