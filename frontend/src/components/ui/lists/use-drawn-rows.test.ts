import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { keepVisit } from "@/components/ui/hooks/use-visit-state";
import { PIECE, useDrawnRows } from "./use-drawn-rows";

vi.mock("next/navigation", () => ({ useRouter: () => ({ bfcacheId: 1 }) }));

// What a first draw holds; scrolling and printing are the browser tests' (`lists.spec.ts`).
type Asked = {
  id: string;
  list: number[];
  resetKey: string | undefined;
  found: (drawn: readonly number[]) => void;
};

function Probe({ id, list, resetKey, found }: Asked) {
  found(useDrawnRows(id, list, resetKey).drawn);
  return null;
}

function drawn(id: string, rows: number, resetKey?: string): readonly number[] {
  const list = Array.from({ length: rows }, (_, i) => i);
  let result: readonly number[] = [];
  const found = (some: readonly number[]) => {
    result = some;
  };
  renderToStaticMarkup(createElement(Probe, { id, list, resetKey, found }));
  return result;
}

describe("useDrawnRows", () => {
  it("draws a short list whole, and the first piece of a long one", () => {
    expect(drawn("short", PIECE)).toHaveLength(PIECE);
    expect(drawn("long", 250)).toEqual(Array.from({ length: PIECE }, (_, i) => i));
  });

  it("draws in the first draw as many as the visit had", () => {
    keepVisit(1, "drawn-rows|back", { key: "", count: 3 * PIECE });
    expect(drawn("back", 250)).toHaveLength(3 * PIECE);
    expect(drawn("back", 120)).toHaveLength(120);
  });

  it("draws every row in a visit that printed, until a new choice", () => {
    keepVisit(1, "drawn-rows|printed", { key: "", count: Number.POSITIVE_INFINITY });
    expect(drawn("printed", 250)).toHaveLength(250);
    expect(drawn("printed", 250, "cup")).toHaveLength(PIECE);
  });

  it("starts again with a new reset key", () => {
    keepVisit(1, "drawn-rows|chosen", { key: "league", count: 3 * PIECE });
    expect(drawn("chosen", 250, "league")).toHaveLength(3 * PIECE);
    expect(drawn("chosen", 250, "cup")).toHaveLength(PIECE);
  });
});
