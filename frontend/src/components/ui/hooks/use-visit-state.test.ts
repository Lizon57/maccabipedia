import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const router = vi.hoisted(() => ({ bfcacheId: 1 }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const { KEEP_MAX, keepVisit, readVisit, useVisitState } = await import("./use-visit-state");

let probed = "";
let probeKey: string | null = null;
let probeInitial = "";
let probedSet: (next: string) => void = () => {};
function Probe() {
  [probed, probedSet] = useVisitState(probeKey, probeInitial);
  return null;
}

/** What the hook gives a first render for this key, in this visit. */
function seen(key: string | null, initial: string): string {
  probeKey = key;
  probeInitial = initial;
  renderToStaticMarkup(createElement(Probe));
  return probed;
}

describe("useVisitState", () => {
  it("starts with the initial value when nothing was kept", () => {
    expect(seen("fresh", "first")).toBe("first");
  });
  it("gives back what the same visit kept, per key", () => {
    router.bfcacheId = 10;
    keepVisit(10, "a", "kept-a");
    expect(seen("a", "first")).toBe("kept-a");
    expect(seen("b", "first")).toBe("first");
  });
  it("starts fresh under a new bfcacheId (a link, a reload)", () => {
    keepVisit(20, "a", "kept");
    router.bfcacheId = 21;
    expect(seen("a", "first")).toBe("first");
    router.bfcacheId = 20;
    expect(seen("a", "first")).toBe("kept");
  });
  it("keeps what the returned setter is given, for the same bfcacheId only", () => {
    router.bfcacheId = 60;
    seen("set", "first");
    probedSet("by-setter");
    expect(seen("set", "first")).toBe("by-setter");
    router.bfcacheId = 61;
    expect(seen("set", "first")).toBe("first");
  });
  it("keeps nothing under a null key", () => {
    keepVisit(30, null, "x");
    router.bfcacheId = 30;
    expect(seen(null, "first")).toBe("first");
    expect(readVisit(30, null, "first")).toBe("first");
  });
  it("keeps the latest value of a key", () => {
    keepVisit(40, "k", "one");
    keepVisit(40, "k", "two");
    expect(readVisit(40, "k", "first")).toBe("two");
  });
  it("forgets the oldest values past the cap", () => {
    for (let i = 0; i <= KEEP_MAX; i++) keepVisit(50, `cap-${i}`, i);
    expect(readVisit(50, "cap-0", "gone")).toBe("gone");
    expect(readVisit(50, "cap-1", "gone")).toBe(1);
    expect(readVisit(50, `cap-${KEEP_MAX}`, "gone")).toBe(KEEP_MAX);
  });
});
