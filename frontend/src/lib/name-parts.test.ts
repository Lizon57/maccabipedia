import { describe, expect, it } from "vitest";
import { nameParts } from "./name-parts";

describe("nameParts", () => {
  it("splits after each slash and joins back to the name", () => {
    expect(nameParts("הפועל המעפיל/מנשה/עמק חפר")).toEqual(["הפועל המעפיל/", "מנשה/", "עמק חפר"]);
    expect(nameParts("מכבי תל אביב")).toEqual(["מכבי תל אביב"]);
    expect(nameParts("הפועל העמקים/זבולון").join("")).toBe("הפועל העמקים/זבולון");
    expect(nameParts("")).toEqual([""]);
  });
});
