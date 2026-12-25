import { describe, expect, it } from "vitest";
import type { SeasonRef } from "./api/types";
import { buildMenu, type LatestSeasons, type Menu, type MenuLink, sectionForPath } from "./nav";
import { SPORTS } from "./params";
import { links } from "./routes";

function season(label: string, id: number): SeasonRef {
  return { id, label, slug: label.replace("/", "-"), start_year: Number(label.slice(0, 4)) };
}

const EMPTY: LatestSeasons = { football: [], basketball: [], volleyball: [] };
const LATEST: LatestSeasons = {
  football: [season("2021/22", 3), season("1993/94", 2), season("1976/77", 1)],
  basketball: [season("2025/26", 6)],
  volleyball: [],
};

const buildEmpty = () => buildMenu(EMPTY);

function allLinks(menu: Menu): MenuLink[] {
  return [...menu.beforeSymbol, ...menu.afterSymbol].flatMap((item) =>
    item.kind === "panel"
      ? item.groups.flatMap((g) => [...g.links])
      : [{ label: item.label, href: item.href }],
  );
}

describe("buildMenu", () => {
  it("gives each sport a seasons column with the latest seasons, then a grey כל העונות", () => {
    const item = buildMenu(LATEST).beforeSymbol[0];
    if (item?.kind !== "panel") throw new Error("seasons must be a panel");
    const [football, basketball, volleyball] = item.groups;
    expect(football?.links.map((l) => l.label)).toEqual([
      "2021/22",
      "1993/94",
      "1976/77",
      "כל העונות",
    ]);
    expect(football?.links[0]?.href).toBe(links.season("football", "2021-22"));
    expect(basketball?.links.map((l) => l.label)).toEqual(["2025/26", "כל העונות"]);
    expect(volleyball?.links).toEqual([{ label: "כל העונות", href: null }]);
    for (const group of [football, basketball, volleyball]) {
      expect(group?.links.at(-1)).toEqual({ label: "כל העונות", href: null });
    }
  });

  it("keeps only a grey כל העונות when the seasons list could not be loaded", () => {
    const item = buildEmpty().beforeSymbol[0];
    if (item?.kind !== "panel") throw new Error("seasons must be a panel");
    const sports = item.groups.slice(0, 3);
    expect(sports.map((g) => g.title)).toEqual(["עונות כדורגל", "עונות כדורסל", "עונות כדורעף"]);
    for (const group of sports) {
      expect(group.links).toEqual([{ label: "כל העונות", href: null }]);
    }
  });

  it("splits the items around the symbol", () => {
    const menu = buildEmpty();
    expect(menu.beforeSymbol.map((i) => i.label)).toEqual(["עונות", "משחקים", "שחקנים וצוות"]);
    expect(menu.afterSymbol.map((i) => i.label)).toEqual([
      "תארים",
      "ההיסטוריה",
      "אוהדים ותרבות",
      "מכבימדיה",
    ]);
  });

  it("has unique section ids", () => {
    const menu = buildEmpty();
    const ids = [...menu.beforeSymbol, ...menu.afterSymbol].map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every href is null, an internal path or https, never #", () => {
    for (const { href } of allLinks(buildMenu(LATEST))) {
      if (href === null) continue;
      expect(href).not.toBe("#");
      expect(href.startsWith("/") || href.startsWith("https://")).toBe(true);
    }
  });
});

describe("sectionForPath", () => {
  it("gives null for pages outside any section", () => {
    expect(sectionForPath("/")).toBeNull();
    expect(sectionForPath("/nope")).toBeNull();
  });
  it("marks a game page as the games section", () => {
    for (const sport of SPORTS) {
      expect(sectionForPath(`/${sport}/games/42`)).toBe("games");
    }
  });
  it("marks a season page as the seasons section", () => {
    for (const sport of SPORTS) {
      expect(sectionForPath(`/${sport}/seasons/1976-77`)).toBe("seasons");
    }
    expect(sectionForPath("/football/seasons/1937")).toBe("seasons");
  });
  it("marks a player page as the people section", () => {
    expect(sectionForPath("/players/12974")).toBe("people");
    for (const p of ["/players", "/players/abc", "/players/01", "/players/1/x"]) {
      expect(sectionForPath(p), p).toBeNull();
    }
  });
  it("marks the songs portal and a song page as the fans section", () => {
    expect(sectionForPath("/songs/482")).toBe("fans");
    expect(sectionForPath("/songs")).toBe("fans");
    for (const p of ["/songs/abc", "/songs/01", "/songs/1/x"]) {
      expect(sectionForPath(p), p).toBeNull();
    }
  });
  it("does not match other paths under seasons", () => {
    for (const p of [
      "/football/seasons",
      "/football/seasons/abc",
      "/football/seasons/1976-77/x",
      "/handball/seasons/1976-77",
    ]) {
      expect(sectionForPath(p), p).toBeNull();
    }
  });
  it("does not match other paths under games", () => {
    for (const p of [
      "/football/games",
      "/football/games/abc",
      "/football/games/1/x",
      "/football/games/01",
      "/handball/games/1",
    ]) {
      expect(sectionForPath(p), p).toBeNull();
    }
  });
});
