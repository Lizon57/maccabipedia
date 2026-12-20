import { describe, expect, it } from "vitest";
import { buildMenu, type Menu, type MenuLink, sectionForPath } from "./nav";
import { SPORTS } from "./params";

function allLinks(menu: Menu): MenuLink[] {
  return [...menu.beforeSymbol, ...menu.afterSymbol].flatMap((item) =>
    item.kind === "panel"
      ? item.groups.flatMap((g) => [...g.links])
      : [{ label: item.label, href: item.href }],
  );
}

describe("buildMenu", () => {
  it("gives each sport a seasons column with only a grey כל העונות", () => {
    const item = buildMenu().beforeSymbol[0];
    if (item?.kind !== "panel") throw new Error("seasons must be a panel");
    const sports = item.groups.slice(0, 3);
    expect(sports.map((g) => g.title)).toEqual(["עונות כדורגל", "עונות כדורסל", "עונות כדורעף"]);
    for (const group of sports) {
      expect(group.links).toEqual([{ label: "כל העונות", href: null }]);
    }
  });

  it("splits the items around the symbol", () => {
    const menu = buildMenu();
    expect(menu.beforeSymbol.map((i) => i.label)).toEqual(["עונות", "משחקים", "שחקנים וצוות"]);
    expect(menu.afterSymbol.map((i) => i.label)).toEqual([
      "תארים",
      "ההיסטוריה",
      "אוהדים ותרבות",
      "מכבימדיה",
    ]);
  });

  it("has unique section ids", () => {
    const menu = buildMenu();
    const ids = [...menu.beforeSymbol, ...menu.afterSymbol].map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every href is null, an internal path or https, never #", () => {
    for (const { href } of allLinks(buildMenu())) {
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
