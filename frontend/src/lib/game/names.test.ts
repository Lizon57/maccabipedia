import { describe, expect, it } from "vitest";
import { shortNames, spaceBeforeParen, stripDisambiguator, surname } from "./names";

describe("surname", () => {
  it("is the last word", () => {
    expect(surname("סטיפה פריצה")).toBe("פריצה");
    expect(surname("בן ביטון")).toBe("ביטון");
    expect(surname("ברקוביץ׳")).toBe("ברקוביץ׳");
    expect(surname("  דן   גלזר ")).toBe("גלזר");
  });

  it("ignores the disambiguator", () => {
    expect(stripDisambiguator("טל בן חיים (החלוץ)")).toBe("טל בן חיים");
    expect(surname("שלומי אזולאי (החלוץ)")).toBe("אזולאי");
    expect(surname("אזולאי (החלוץ)")).toBe("אזולאי");
  });

  it("keeps a name that is only parentheses, never empty", () => {
    expect(surname("(לא ידוע)")).not.toBe("");
  });
});

describe("shortNames", () => {
  it("prints surnames", () => {
    expect(shortNames(["סטיפה פריצה", "בן ביטון", "דן ביטון"])).toEqual([
      "פריצה",
      "בן ביטון",
      "דן ביטון",
    ]);
  });

  it("prints the full name when two players of the game share a surname, in either team", () => {
    expect(shortNames(["שלומי אזולאי", "דן גלזר", "שלומי אזולאי (החלוץ)"])).toEqual([
      "שלומי אזולאי",
      "גלזר",
      "שלומי אזולאי (החלוץ)",
    ]);
    // Different first names, same surname, one on each team.
    expect(shortNames(["דן ביטון", "בן ביטון"])).toEqual(["דן ביטון", "בן ביטון"]);
  });

  it("keeps a surname for one player named twice (two events, one line)", () => {
    expect(shortNames(["דן גלזר", "דן גלזר"])).toEqual(["גלזר", "גלזר"]);
  });

  it("compares apostrophe look-alikes as one", () => {
    expect(shortNames(["אבי כהן׳", "דן כהן'"])).toEqual(["אבי כהן׳", "דן כהן'"]);
  });
});

describe("spaceBeforeParen", () => {
  it("adds the missing space, and only that", () => {
    expect(spaceBeforeParen("אלי כהן(החיפאי)")).toBe("אלי כהן (החיפאי)");
    expect(spaceBeforeParen("אלי כהן (החיפאי)")).toBe("אלי כהן (החיפאי)");
    expect(spaceBeforeParen("דן גלזר")).toBe("דן גלזר");
    expect(surname("אלי כהן(החיפאי)")).toBe("כהן");
  });

  it("is used for a full name shown because two players share a surname", () => {
    expect(shortNames(["שלומי אזולאי", "שלומי אזולאי(החלוץ)"])).toEqual([
      "שלומי אזולאי",
      "שלומי אזולאי (החלוץ)",
    ]);
  });
});
