import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { isSeasonSlug, parseSport, SEASON_SLUG_RE, SPORTS } from "./params";

const spec = JSON.parse(
  readFileSync(path.join(import.meta.dirname, "..", "..", "..", "backend", "openapi.json"), "utf8"),
);

describe("parseSport", () => {
  it("accepts the three sports", () => {
    for (const sport of ["football", "basketball", "volleyball"]) {
      expect(parseSport(sport)).toBe(sport);
    }
  });
  it("rejects anything else", () => {
    for (const value of ["handball", "", "Football"]) {
      expect(parseSport(value)).toBeNull();
    }
  });
});

describe("isSeasonSlug", () => {
  it("accepts season slugs", () => {
    for (const slug of ["1976-77", "1999-00", "1937"]) expect(isSeasonSlug(slug)).toBe(true);
  });
  it("rejects other shapes", () => {
    for (const slug of ["1976-1977", "76-77", "1976_77", "../x"]) {
      expect(isSeasonSlug(slug)).toBe(false);
    }
  });
});

describe("contract drift", () => {
  it("SPORTS equals the Sport enum, in order", () => {
    expect([...SPORTS]).toEqual(spec.components.schemas.Sport.enum);
  });
  it("SEASON_SLUG_RE equals the season parameter pattern", () => {
    const op = spec.paths["/api/sports/{sport}/seasons/{season}/games"].get;
    const season = op.parameters.find((p: { name: string }) => p.name === "season");
    expect(SEASON_SLUG_RE.source).toBe(season.schema.pattern);
  });
});
