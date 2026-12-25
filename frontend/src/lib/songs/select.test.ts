import { describe, expect, it } from "vitest";
import { parseFilters } from "./filters";
import { organisationOptions, seasonOptions, selectSongs } from "./select";
import { row } from "./songs.fixtures";

// Worked out by hand: six songs, newest first as the API sends them.
const ROWS = [
  row({ id: 1, name: "שיר אחד", kind: "stands", season: "2024/25", organisation: "ארגון א" }),
  row({ id: 2, name: "שיר שני", kind: "player", season: "2024/25", sport: "basketball" }),
  row({
    id: 3,
    name: 'ג\'ורג\' "בית"ר"',
    kind: "stands",
    season: "2007/08",
    organisation: "ארגון ב",
  }),
  row({
    id: 4,
    name: "שיר ארבע",
    kind: "studio",
    season: "2007/08",
    search: "שיר ארבע זוהר ארגוב",
  }),
  row({ id: 5, name: "שיר חמש", kind: "stands", season: null, sport: "volleyball" }),
  row({ id: 6, name: "שיר שש", kind: "championship", season: null, organisation: "ארגון א" }),
];
const ids = (filters: Record<string, string>) =>
  selectSongs(ROWS, parseFilters(filters)).matches.map((song) => song.id);

describe("selectSongs", () => {
  it("gives every song, in the rows' order, when nothing is chosen", () => {
    expect(ids({})).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("filters by each part alone", () => {
    expect(ids({ kind: "stands" })).toEqual([1, 3, 5]);
    expect(ids({ sport: "basketball" })).toEqual([2]);
    expect(ids({ season: "2007-08" })).toEqual([3, 4]);
    expect(ids({ season: "unknown" })).toEqual([5, 6]);
    expect(ids({ org: "ארגון א" })).toEqual([1, 6]);
  });

  it("filters by two parts together", () => {
    expect(ids({ kind: "stands", season: "2007-08" })).toEqual([3]);
    expect(ids({ kind: "stands", sport: "volleyball" })).toEqual([5]);
    expect(ids({ org: "ארגון א", season: "unknown" })).toEqual([6]);
  });

  it("searches the names and the tune, ignoring quotes and gershayim", () => {
    expect(ids({ q: "זוהר ארגוב" })).toEqual([4]);
    expect(ids({ q: "גורג" })).toEqual([3]);
    expect(ids({ q: "בית״ר" })).toEqual([3]);
    expect(ids({ q: "שיר" })).toEqual([1, 2, 4, 5, 6]);
    expect(ids({ q: "אין כזה" })).toEqual([]);
  });

  it("matches an organisation whose quotes are spelled another way", () => {
    expect(ids({ org: "ארגון  א" })).toEqual([1, 6]);
  });

  it("gives the empty result for a bad value", () => {
    expect(ids({ kind: "nope" })).toEqual([]);
    expect(selectSongs(ROWS, parseFilters({ kind: ["stands", "player"] })).matches).toEqual([]);
  });

  it("counts each chip over the other filters, so a press shows what it would give", () => {
    const none = selectSongs(ROWS, parseFilters({})).counts;
    expect(none.kind).toEqual({ stands: 3, player: 1, studio: 1, championship: 1 });
    expect(none.sport).toEqual({ football: 4, basketball: 1, volleyball: 1 });
    // a kind chosen: the kind chips still show every kind, the sport chips only that kind's
    const stands = selectSongs(ROWS, parseFilters({ kind: "stands" })).counts;
    expect(stands.kind).toEqual(none.kind);
    expect(stands.sport).toEqual({ football: 2, basketball: 0, volleyball: 1 });
    // a season: both rows of chips follow it
    const season = selectSongs(ROWS, parseFilters({ season: "2007-08" })).counts;
    expect(season.kind).toEqual({ stands: 1, player: 0, studio: 1, championship: 0 });
    expect(season.sport).toEqual({ football: 2, basketball: 0, volleyball: 0 });
  });
});

describe("the options", () => {
  it("lists the seasons that have songs, newest first, then the unknown one", () => {
    expect(seasonOptions(ROWS, "לא ידועה")).toEqual([
      { value: "2024-25", label: "2024/25" },
      { value: "2007-08", label: "2007/08" },
      { value: "unknown", label: "לא ידועה" },
    ]);
    expect(seasonOptions(ROWS.slice(0, 2), "x").at(-1)?.value).toBe("2024-25");
  });

  it("lists each organisation once, in Hebrew order", () => {
    expect(organisationOptions(ROWS)).toEqual(["ארגון א", "ארגון ב"]);
  });
});
