import { describe, expect, it } from "vitest";
import { isKeepable, KeptAnswers } from "./kept";

const text = (entry: { bytes: Uint8Array } | undefined) =>
  entry === undefined ? null : new TextDecoder().decode(entry.bytes);

describe("KeptAnswers", () => {
  it("keeps the answer with its version and time", () => {
    const kept = new KeptAnswers(100);
    kept.set("/a", "שלום", "v1", 5);
    const entry = kept.get("/a");
    expect(text(entry)).toBe("שלום");
    expect(entry).toMatchObject({ version: "v1", at: 5 });
    expect(kept.bytes).toBe(new TextEncoder().encode("שלום").byteLength);
  });

  it("puts out the least recently used answer first when over the cap, counting bytes", () => {
    const kept = new KeptAnswers(10);
    kept.set("/a", "aaaa", "v", 0);
    kept.set("/b", "bbbb", "v", 0);
    kept.get("/a"); // /a is now newer than /b
    kept.set("/c", "cccc", "v", 0);
    expect(text(kept.get("/b"))).toBeNull();
    expect(text(kept.get("/a"))).toBe("aaaa");
    expect(text(kept.get("/c"))).toBe("cccc");
    expect(kept.bytes).toBe(8);
  });

  it("replaces an answer without counting it twice, and keeps none that cannot fit", () => {
    const kept = new KeptAnswers(10);
    kept.set("/a", "aaaaaa", "v", 0);
    kept.set("/a", "bbbb", "w", 1);
    expect(kept.bytes).toBe(4);
    expect(kept.get("/a")).toMatchObject({ version: "w" });
    kept.set("/big", "x".repeat(11), "v", 0);
    expect(kept.get("/big")).toBeUndefined();
    expect(kept.bytes).toBe(4);
  });

  it("drops a slow answer asked before the one kept, under another version", () => {
    const kept = new KeptAnswers(100);
    kept.set("/a", "new", "v2", 20);
    kept.set("/a", "old", "v1", 10);
    expect(text(kept.get("/a"))).toBe("new");
    kept.set("/a", "same", "v2", 5); // the same version: the later write wins as before
    expect(text(kept.get("/a"))).toBe("same");
  });

  it("forgets one answer or all", () => {
    const kept = new KeptAnswers(100);
    kept.set("/a", "aa", "v", 0);
    kept.set("/b", "bb", "v", 0);
    kept.delete("/a");
    expect(kept.bytes).toBe(2);
    kept.clear();
    expect(kept.bytes).toBe(0);
    expect(kept.get("/b")).toBeUndefined();
  });
});

describe("isKeepable", () => {
  it("is false for an address with a query: endless addresses would push the pages out", () => {
    expect(isKeepable("/api/sports/football/games/1")).toBe(true);
    expect(isKeepable("/api/players/1?from=1990")).toBe(false);
  });
});
