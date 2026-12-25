import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  parseGameId,
  parseOpponentId,
  parsePlayerId,
  parseSeasonSlug,
  parseSongId,
  parseSport,
  SPORTS,
} from "./params";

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

describe("parseGameId", () => {
  it("accepts plain positive integers", () => {
    expect(parseGameId("1")).toBe(1);
    expect(parseGameId("3515")).toBe(3515);
    expect(parseGameId("999999999")).toBe(999999999);
  });
  it("rejects every other shape", () => {
    for (const value of [
      "",
      "0",
      "01",
      "-1",
      "1.5",
      "abc",
      "1e3",
      " 1",
      "1 ",
      "+1",
      "١٢",
      "../1",
    ]) {
      expect(parseGameId(value), value).toBeNull();
    }
  });
  it("rejects numbers that are too long or not safe integers", () => {
    expect(parseGameId("9999999999999999")).toBeNull(); // 16 digits, above MAX_SAFE_INTEGER
    expect(parseGameId("12345678901234567")).toBeNull(); // 17 digits
    expect(parseGameId("1234567890123456")).toBe(1234567890123456);
  });
});

describe("parseSeasonSlug", () => {
  it("accepts the API's shapes", () => {
    for (const value of ["1976-77", "1999-00", "1937", "2021-22"]) {
      expect(parseSeasonSlug(value), value).toBe(value);
    }
  });
  it("rejects every other shape", () => {
    for (const value of [
      "",
      "abc",
      "1976/77",
      "76-77",
      "1976-7",
      "1976-777",
      "1976-77 ",
      "../1",
      "١٩٧٦",
    ]) {
      expect(parseSeasonSlug(value), value).toBeNull();
    }
  });
  it("matches the pattern the API publishes", () => {
    const pattern = spec.paths["/api/sports/{sport}/seasons/{season}/games"].get.parameters.find(
      (p: { name: string }) => p.name === "season",
    ).schema.pattern;
    expect(pattern).toBe("^\\d{4}(-\\d{2})?$");
  });
});

describe("contract drift", () => {
  it("SPORTS equals the Sport enum, in order", () => {
    expect([...SPORTS]).toEqual(spec.components.schemas.Sport.enum);
  });
});

describe("parseSongId", () => {
  it("takes the shape of a game ID", () => {
    expect(parseSongId("482")).toBe(482);
    for (const value of ["0", "01", "abc", "-1", "1.5", ""]) expect(parseSongId(value)).toBeNull();
  });
});

describe("parsePlayerId", () => {
  it("takes the same shape as a game ID", () => {
    expect(parsePlayerId("12974")).toBe(12974);
    for (const value of ["", "0", "01", "-1", "abc", "1.5"])
      expect(parsePlayerId(value)).toBeNull();
  });
});

describe("parseOpponentId", () => {
  it("takes the same shape as a game ID", () => {
    expect(parseOpponentId("186")).toBe(186);
    for (const value of ["", "0", "01", "-1", "abc", "1.5"])
      expect(parseOpponentId(value)).toBeNull();
  });
});
