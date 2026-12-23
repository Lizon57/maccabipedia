import { describe, expect, it } from "vitest";
import { developerNote, unavailableState } from "./gate";

describe("unavailableState", () => {
  it("reads the two states and nothing else", () => {
    expect(unavailableState("down")).toBe("down");
    expect(unavailableState("contract")).toBe("contract");
    expect(unavailableState("ok")).toBeNull();
    expect(unavailableState("")).toBeNull();
    expect(unavailableState(null)).toBeNull();
  });
});

describe("developerNote", () => {
  it("says which of the two it is, and how to fix it", () => {
    expect(developerNote("down")).toContain("לא עונה");
    expect(developerNote("contract")).toContain("בגרסה אחרת");
    expect(developerNote("down")).toContain("pnpm dev");
    expect(developerNote("contract")).toContain("uv run mp-api openapi");
    expect(developerNote("contract")).toContain("pnpm api:types");
  });
});
