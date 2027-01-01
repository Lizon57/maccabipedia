import { describe, expect, it } from "vitest";
import type { SeasonRef } from "./api/types";
import {
  type Branch,
  boardOf,
  buildMenu,
  type LatestSeasons,
  type MenuModel,
  sectionForPath,
  wayOnLinks,
} from "./nav";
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

const items = (menu: MenuModel) => [...menu.beforeSymbol, ...menu.afterSymbol];
const panels = (menu: MenuModel) =>
  items(menu).flatMap((item) => (item.kind === "panel" ? [item] : []));
const entry = (menu: MenuModel, label: string) => {
  const found = panels(menu)
    .flatMap((panel) => panel.entries)
    .find((candidate) => candidate.label === label);
  if (found === undefined) throw new Error(`no entry ${label}`);
  return found;
};
const branchesOf = (menu: MenuModel, label: string): Branch[] =>
  entry(menu, label).branches.map((ball) => ball.branch);

describe("buildMenu", () => {
  it("is the live wiki's menu, its words and order: five headings, 18 items, and the opponents (T58)", () => {
    const menu = buildMenu();
    expect(menu.beforeSymbol.map((i) => i.label)).toEqual([
      "מכבי תל אביב",
      "שחקנים וצוות",
      "אוהדים ותרבות",
    ]);
    expect(menu.afterSymbol.map((i) => i.label)).toEqual(["משחקים", "מכבימדיה"]);
    expect(panels(menu).map((p) => p.entries.map((e) => e.label))).toEqual([
      ["ההיסטוריה", "עונות", "מתקנים", "מפעלים", "יריבות", "מדים", "תארים"],
      ["שחקנים", "אנשי צוות"],
      [
        "שירים",
        "כרטיסים ומנויים",
        "כרזות",
        "קלפים ומדבקות",
        "תפאורות",
        "ארגונים",
        "ספריה",
        "פנזינים",
      ],
      ["חיפוש משחק", "סטטיסטיקות"],
    ]);
    expect(panels(menu).flatMap((p) => p.entries)).toHaveLength(19);
    const media = menu.afterSymbol[1];
    expect(media).toEqual({ kind: "plain", id: "media", label: "מכבימדיה", href: null });
  });

  it("gives each item the branches the wiki has for it, in the order football, basketball, volleyball, handball", () => {
    const menu = buildMenu();
    const wiki: Record<string, string> = {
      ההיסטוריה: "f",
      עונות: "fbv",
      מתקנים: "fbv", // the wiki has no basketball here; the owner does (T146)
      מפעלים: "fbv",
      יריבות: "fbv",
      מדים: "fbvh",
      תארים: "fbvh",
      שחקנים: "fbv",
      "אנשי צוות": "fv",
      שירים: "fbv",
      "כרטיסים ומנויים": "fbv",
      כרזות: "fbvh",
      "קלפים ומדבקות": "fb",
      תפאורות: "",
      ארגונים: "",
      ספריה: "fb",
      פנזינים: "",
      "חיפוש משחק": "fbv",
      סטטיסטיקות: "f",
    };
    const letter = { football: "f", basketball: "b", volleyball: "v", handball: "h" };
    for (const [label, letters] of Object.entries(wiki)) {
      expect(
        branchesOf(menu, label)
          .map((b) => letter[b])
          .join(""),
        label,
      ).toBe(letters);
    }
  });

  it("gives a panel a ball column only for the branches some entry has", () => {
    const columns = Object.fromEntries(panels(buildMenu()).map((p) => [p.id, p.columns]));
    const three = ["football", "basketball", "volleyball"];
    expect(columns).toEqual({
      maccabi: [...three, "handball"],
      people: three,
      fans: [...three, "handball"],
      games: three,
    });
  });

  it("opens the seasons portal from the name and a branch of it from a ball (T09)", () => {
    const seasons = entry(buildMenu(), "עונות");
    expect(seasons.href).toBe("/seasons");
    expect(seasons.branches.map((ball) => ball.href)).toEqual([
      "/seasons",
      "/seasons?sport=basketball",
      "/seasons?sport=volleyball",
    ]);
  });

  it("opens the songs portal from the name and filtered from a ball", () => {
    const songs = entry(buildMenu(), "שירים");
    expect(songs.href).toBe(links.songs());
    expect(songs.branches).toEqual(
      SPORTS.map((sport) => ({ branch: sport, href: links.songs({ sport }) })),
    );
  });

  it("marks the tickets portal as the fans section (T183)", () => {
    expect(entry(buildMenu(), "כרטיסים ומנויים").branches.map((ball) => ball.href)).toEqual([
      "/tickets",
      "/tickets?sport=basketball",
      "/tickets?sport=volleyball",
    ]);
    expect(sectionForPath("/tickets")).toBe("fans");
    expect(sectionForPath("/tickets/1")).toBeNull();
  });

  it("opens the library from the menu and its two branches (T194)", () => {
    const library = entry(buildMenu(), "ספריה");
    expect(library.href).toBe("/library");
    expect(library.branches.map((ball) => ball.href)).toEqual([
      "/library",
      "/library?sport=basketball",
    ]);
    expect(sectionForPath("/library")).toBe("fans");
    expect(sectionForPath("/library/7")).toBe("fans");
  });

  it("opens the posters portal from the menu, handball grey (T193)", () => {
    expect(entry(buildMenu(), "כרזות").branches.map((ball) => ball.href)).toEqual([
      "/posters",
      "/posters?sport=basketball",
      "/posters?sport=volleyball",
      null,
    ]);
    expect(sectionForPath("/posters")).toBe("fans");
    expect(sectionForPath("/posters/1")).toBeNull();
  });

  it("opens the players portal from the name and a branch of it from a ball (T44)", () => {
    const players = entry(buildMenu(), "שחקנים");
    expect(players.href).toBe("/players");
    expect(players.branches.map((ball) => ball.href)).toEqual([
      "/players",
      "/players?sport=basketball",
      "/players?sport=volleyball",
    ]);
  });

  it("opens the venues portal from the name and a branch of it from a ball (T146)", () => {
    const venues = entry(buildMenu(), "מתקנים");
    expect(venues.href).toBe("/venues");
    expect(venues.branches.map((ball) => ball.href)).toEqual([
      "/venues",
      "/venues?sport=basketball",
      "/venues?sport=volleyball",
    ]);
  });

  it("opens the competitions list from the name and a branch of it from a ball (T134)", () => {
    const competitions = entry(buildMenu(), "מפעלים");
    expect(competitions.href).toBe("/competitions");
    expect(competitions.branches.map((ball) => ball.href)).toEqual([
      "/competitions",
      "/competitions?sport=basketball",
      "/competitions?sport=volleyball",
    ]);
    for (const path of ["/competitions", "/volleyball/competitions/4"]) {
      expect(sectionForPath(path), path).toBe("maccabi");
    }
  });

  it("opens the opponents portal from the name and a branch of it from a ball (T58)", () => {
    const opponents = entry(buildMenu(), "יריבות");
    expect(opponents.href).toBe("/opponents");
    expect(opponents.branches.map((ball) => ball.href)).toEqual([
      "/opponents",
      "/opponents?sport=basketball",
      "/opponents?sport=volleyball",
    ]);
  });

  it("opens the titles portal from the name and a branch's cabinet from a ball, handball grey (T75)", () => {
    const titles = entry(buildMenu(), "תארים");
    expect(titles.href).toBe(links.titles());
    expect(titles.branches).toEqual([
      ...SPORTS.map((sport) => ({ branch: sport, href: links.cabinet(sport) })),
      { branch: "handball", href: null },
    ]);
  });

  it("opens the game search from the name and a branch of it from a ball (T13)", () => {
    const search = entry(buildMenu(), "חיפוש משחק");
    expect(search.href).toBe("/games");
    expect(search.branches.map((ball) => ball.href)).toEqual([
      "/games",
      "/games?sport=basketball",
      "/games?sport=volleyball",
    ]);
  });

  it("leaves every other entry, name and balls, grey", () => {
    const menu = buildMenu();
    for (const panel of panels(menu)) {
      for (const e of panel.entries) {
        if (
          [
            "עונות",
            "מתקנים",
            "מפעלים",
            "יריבות",
            "שירים",
            "כרטיסים ומנויים",
            "כרזות",
            "תארים",
            "שחקנים",
            "חיפוש משחק",
            "ספריה",
          ].includes(e.label)
        )
          continue;
        expect(e.href, e.label).toBeNull();
        expect(
          e.branches.map((ball) => ball.href),
          e.label,
        ).toEqual(e.branches.map(() => null));
      }
    }
  });

  it("has unique section ids, and unique entries in a panel", () => {
    const menu = buildMenu();
    const ids = items(menu).map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const panel of panels(menu)) {
      expect(new Set(panel.entries.map((e) => e.label)).size).toBe(panel.entries.length);
    }
  });

  it("every href is null, an internal path or https, never #", () => {
    const menu = buildMenu();
    const hrefs = [
      ...items(menu).flatMap((i) => (i.kind === "plain" ? [i.href] : [])),
      ...panels(menu).flatMap((p) =>
        p.entries.flatMap((e) => [e.href, ...e.branches.map((b) => b.href)]),
      ),
    ];
    for (const href of hrefs) {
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
  it("marks a season page as the Maccabi section", () => {
    for (const sport of SPORTS) {
      expect(sectionForPath(`/${sport}/seasons/1976-77`)).toBe("maccabi");
    }
    expect(sectionForPath("/football/seasons/1937")).toBe("maccabi");
    expect(sectionForPath("/seasons")).toBe("maccabi");
  });
  it("marks the opponents portal and a club's page as the Maccabi section (T58)", () => {
    for (const p of [
      "/venues",
      "/opponents",
      "/football/opponents/31",
      "/volleyball/opponents/2",
    ]) {
      expect(sectionForPath(p), p).toBe("maccabi");
    }
    for (const p of ["/football/opponents", "/opponents/31", "/football/opponents/01"]) {
      expect(sectionForPath(p), p).toBeNull();
    }
  });
  it("marks a player page as the people section", () => {
    expect(sectionForPath("/players/12974")).toBe("people");
    expect(sectionForPath("/players")).toBe("people");
    for (const p of ["/players/abc", "/players/01", "/players/1/x"]) {
      expect(sectionForPath(p), p).toBeNull();
    }
  });
  it("marks the titles portal and a cabinet as the Maccabi section (T75)", () => {
    for (const p of ["/titles", "/football/titles", "/basketball/titles", "/volleyball/titles"]) {
      expect(sectionForPath(p), p).toBe("maccabi");
    }
    for (const p of ["/handball/titles", "/titles/x", "/football/titles/x"]) {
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

describe("wayOnLinks (the 404)", () => {
  it("has the portals, then each branch's newest season", () => {
    const rows = wayOnLinks(LATEST).map((row) => row.map((link) => [link.label, link.href]));
    expect(rows).toEqual([
      [
        ["עונות", "/seasons"],
        ["יריבות", "/opponents"],
        ["מתקנים", "/venues"],
        ["מפעלים", "/competitions"],
        ["שחקנים", "/players"],
        ["שירים", "/songs"],
        ["כרטיסים ומנויים", "/tickets"],
        ["כרזות", "/posters"],
        ["ספריה", "/library"],
        ["תארים", "/titles"],
      ],
      [
        ["עונת 2021/22 בכדורגל", "/football/seasons/2021-22"],
        ["עונת 2025/26 בכדורסל", "/basketball/seasons/2025-26"],
      ],
    ]);
  });
  it("has the portals alone when the seasons could not be had", () => {
    const rows = wayOnLinks(EMPTY).map((row) => row.map((link) => link.href));
    expect(rows).toEqual([
      [
        "/seasons",
        "/opponents",
        "/venues",
        "/competitions",
        "/players",
        "/songs",
        "/tickets",
        "/posters",
        "/library",
        "/titles",
      ],
    ]);
  });
});

describe("boardOf, the phone's open menu", () => {
  const entryOf = (
    label: string,
    href: string | null,
    balls: readonly [Branch, string | null][],
  ) => ({
    label,
    href,
    branches: balls.map(([branch, ball]) => ({ branch, href: ball })),
  });

  it("keeps every item of the menu, once, in its order: a line when built, else a name", () => {
    const menu = buildMenu();
    const { sections } = boardOf(menu);
    expect(sections.map((section) => section.label)).toEqual(items(menu).map((i) => i.label));
    for (const [i, section] of sections.entries()) {
      const item = items(menu)[i];
      if (section.kind !== "panel" || item?.kind !== "panel") continue;
      const isSoon = (label: string) => section.soon.includes(label);
      expect(section.built).toEqual(item.entries.filter((e) => !isSoon(e.label)));
      expect(section.built.length + section.soon.length).toBe(item.entries.length);
      expect(section.built.every((e) => e.href !== null)).toBe(true);
      expect(section.soon.every((label) => entry(menu, label).href === null)).toBe(true);
    }
  });

  it("gives a line to an item with one branch built or with none on the wiki, and a column only to a built branch", () => {
    const entries = [
      entryOf("א", null, [
        ["football", null],
        ["basketball", "/b"],
        ["handball", null],
      ]),
      entryOf("ב", null, [["volleyball", null]]),
      entryOf("ג", "/c", []),
    ];
    const panel = { kind: "panel", id: "games", label: "משחקים", entries, columns: [] } as const;
    const { sections, columns } = boardOf({ beforeSymbol: [], afterSymbol: [panel] });
    expect(sections).toEqual([
      { kind: "panel", id: "games", label: "משחקים", built: [entries[0], entries[2]], soon: ["ב"] },
    ]);
    expect(columns).toEqual(["basketball"]);
  });
});
