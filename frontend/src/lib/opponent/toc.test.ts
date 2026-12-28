import { describe, expect, it } from "vitest";
import type { ViewModel } from "./model";
import { opponentToc } from "./toc";

const leaders = { title: "שיאנים" } as ViewModel["leaders"];
const memory = [{}] as ViewModel["memory"];

describe("opponentToc", () => {
  it("lists the page's sections in order, each one place", () => {
    const parts = opponentToc({ leaders, memory });
    expect(parts.map((part) => part.label)).toEqual([
      "פריטי אספנות",
      "שיאנים",
      "מאזן",
      "משחקים לזכור",
      "כל המשחקים",
    ]);
    expect(parts.every((part) => part.entries.length === 0)).toBe(true);
  });

  it("leaves out what the chosen name does not have", () => {
    for (const none of [null, []]) {
      expect(opponentToc({ leaders: null, memory: none }).map((part) => part.label)).toEqual([
        "פריטי אספנות",
        "מאזן",
        "כל המשחקים",
      ]);
    }
  });
});
