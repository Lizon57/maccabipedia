import { describe, expect, it } from "vitest";
import { hashId } from "./hash";

describe("hashId", () => {
  it("decodes the id an address names", () => {
    expect(hashId("#games-cup")).toBe("games-cup");
    expect(hashId("#%D7%A9")).toBe("ש");
  });

  it("names nothing for no address or a malformed one", () => {
    expect(hashId("")).toBeNull();
    expect(hashId("#")).toBeNull();
    expect(hashId("#%")).toBeNull();
  });
});
