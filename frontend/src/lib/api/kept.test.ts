import { describe, expect, it } from "vitest";
import { isKeepable, KeptAnswers } from "./kept";

describe("KeptAnswers", () => {
  it("keeps the answer's text, counting bytes", () => {
    const kept = new KeptAnswers(100);
    kept.set("/a", "שלום");
    expect(kept.get("/a")).toBe("שלום");
    expect(kept.bytes).toBe(new TextEncoder().encode("שלום").byteLength);
  });

  it("puts out the least recently used answer first when over the cap", () => {
    const kept = new KeptAnswers(10);
    kept.set("/a", "aaaa");
    kept.set("/b", "bbbb");
    kept.get("/a"); // /a is now newer than /b
    kept.set("/c", "cccc");
    expect(kept.get("/b")).toBeNull();
    expect(kept.get("/a")).toBe("aaaa");
    expect(kept.get("/c")).toBe("cccc");
    expect(kept.bytes).toBe(8);
  });

  it("replaces an answer without counting it twice, and keeps none that cannot fit", () => {
    const kept = new KeptAnswers(10);
    kept.set("/a", "aaaaaa");
    kept.set("/a", "bbbb");
    expect(kept.bytes).toBe(4);
    expect(kept.get("/a")).toBe("bbbb");
    kept.set("/big", "x".repeat(11));
    expect(kept.get("/big")).toBeNull();
    expect(kept.bytes).toBe(4);
  });

  it("forgets one answer or all", () => {
    const kept = new KeptAnswers(100);
    kept.set("/a", "aa");
    kept.set("/b", "bb");
    kept.delete("/a");
    kept.delete("/a");
    expect(kept.bytes).toBe(2);
    kept.clear();
    expect(kept.bytes).toBe(0);
    expect(kept.get("/b")).toBeNull();
  });
});

describe("isKeepable", () => {
  it("is false for an address with a query: endless addresses would push the pages out", () => {
    expect(isKeepable("/api/sports/football/games/1")).toBe(true);
    expect(isKeepable("/api/players/1?from=1990")).toBe(false);
  });
});
