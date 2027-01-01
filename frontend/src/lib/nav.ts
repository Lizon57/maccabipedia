// The one menu definition: drives the header panels and the phone drawer (D71).
// The items are the live wiki's, in its order and words, and "יריבות"; the balls say which branches an item
// covers there. A link whose page does not exist yet has href null and renders as grey text,
// never an <a>. When a page is built, its entry becomes a link here.
import type { Menu, SeasonRef, Sport } from "./api/types";
import { POSTERS_TITLE, SPORT_LABEL, TICKETS_TITLE } from "./labels";
import { SPORTS } from "./params";
import { links, paths } from "./routes";

/** A branch (ענף) the wiki covers. Handball is not a `Sport` (D40): it has no pages here, so it
 * exists only in the menu. */
export type Branch = Sport | "handball";
export const BRANCHES: readonly Branch[] = [...SPORTS, "handball"];
export const BRANCH_LABEL: Readonly<Record<Branch, string>> = {
  ...SPORT_LABEL,
  handball: "כדוריד",
};

export type SectionId = "maccabi" | "people" | "fans" | "games" | "media";
/** One ball of an entry: that branch's page, or null while it is not built. */
export type MenuBranch = { branch: Branch; href: string | null };
/** A line of a panel: the name stands for all branches, each ball for one. No balls: the wiki
 * does not split the item by branch. */
export type MenuEntry = {
  label: string;
  href: string | null;
  branches: readonly MenuBranch[];
};
export type MenuItem =
  | {
      kind: "panel";
      id: SectionId;
      label: string;
      entries: readonly MenuEntry[];
      /** The ball columns of the panel, in the order of BRANCHES: only those some entry has. */
      columns: readonly Branch[];
    }
  | { kind: "plain"; id: SectionId; label: string; href: string | null };
export type MenuModel = { beforeSymbol: readonly MenuItem[]; afterSymbol: readonly MenuItem[] };

/** The latest seasons of each sport, newest first (empty if they could not be had). */
export type LatestSeasons = Readonly<Record<Sport, readonly SeasonRef[]>>;

export const NO_SEASONS: LatestSeasons = { football: [], basketball: [], volleyball: [] };

/** The API's answer as each sport's seasons. */
export function latestSeasonsOf(menu: Menu): LatestSeasons {
  const latest: { -readonly [S in keyof LatestSeasons]: LatestSeasons[S] } = { ...NO_SEASONS };
  for (const entry of menu.sports) latest[entry.sport] = entry.seasons;
  return latest;
}

const LETTERS: Readonly<Record<string, Branch>> = {
  f: "football",
  b: "basketball",
  v: "volleyball",
  h: "handball",
};

/** The branches an item has on the wiki, as letters (f football, b basketball, v volleyball,
 * h handball). */
function branchesOf(letters: string): Branch[] {
  return [...letters].map((letter) => {
    const branch = LETTERS[letter];
    if (branch === undefined) throw new Error(`unknown branch letter ${letter}`);
    return branch;
  });
}

type Spec = {
  label: string;
  /** The wiki's branches for the item ("" for none). */
  branches: string;
  href?: string | null;
  branchHref?: (branch: Branch) => string | null;
};

function panel(id: SectionId, label: string, specs: readonly Spec[]): MenuItem {
  const entries = specs.map(
    (spec): MenuEntry => ({
      label: spec.label,
      href: spec.href ?? null,
      branches: branchesOf(spec.branches).map((branch) => ({
        branch,
        href: spec.branchHref?.(branch) ?? null,
      })),
    }),
  );
  const columns = BRANCHES.filter((branch) =>
    entries.some((entry) => entry.branches.some((ball) => ball.branch === branch)),
  );
  return { kind: "panel", id, label, entries, columns };
}

export function buildMenu(): MenuModel {
  const seasonsOf = (branch: Branch): string | null =>
    branch === "handball" ? null : links.sportsSeasons({ sport: branch });
  const songsOf = (branch: Branch): string | null =>
    branch === "handball" ? null : links.songs({ sport: branch });

  const ticketsOf = (branch: Branch): string | null =>
    branch === "handball" ? null : links.tickets({ sport: branch });

  const postersOf = (branch: Branch): string | null =>
    branch === "handball" ? null : links.posters({ sport: branch });

  const libraryOf = (branch: Branch): string | null =>
    branch === "handball" ? null : links.library({ sport: branch });

  const playersOf = (branch: Branch): string | null =>
    branch === "handball" ? null : links.players({ sport: branch });

  const opponentsOf = (branch: Branch): string | null =>
    branch === "handball" ? null : links.opponents({ sport: branch });

  const searchOf = (branch: Branch): string | null =>
    branch === "handball" ? null : links.gamesSearch({ sport: branch });

  const venuesOf = (branch: Branch): string | null =>
    branch === "handball" ? null : links.venues({ sport: branch });

  const competitionsOf = (branch: Branch): string | null =>
    branch === "handball" ? null : links.competitions({ sport: branch });

  const maccabi = panel("maccabi", "מכבי תל אביב", [
    { label: "ההיסטוריה", branches: "f" },
    { label: "עונות", branches: "fbv", href: links.sportsSeasons(), branchHref: seasonsOf },
    // The wiki has no basketball tab here; the owner wants all three (T146).
    { label: "מתקנים", branches: "fbv", href: links.venues(), branchHref: venuesOf },
    {
      label: "מפעלים",
      branches: "fbv",
      href: links.competitions(),
      branchHref: competitionsOf,
    },
    // The one item that is not the wiki's (the owner, T58).
    { label: "יריבות", branches: "fbv", href: links.opponents(), branchHref: opponentsOf },
    { label: "מדים", branches: "fbvh" },
    {
      label: "תארים",
      branches: "fbvh",
      href: links.titles(),
      branchHref: (branch) => (branch === "handball" ? null : links.cabinet(branch)),
    },
  ]);
  const people = panel("people", "שחקנים וצוות", [
    { label: "שחקנים", branches: "fbv", href: links.players(), branchHref: playersOf },
    { label: "אנשי צוות", branches: "fv" },
  ]);
  const fans = panel("fans", "אוהדים ותרבות", [
    { label: "שירים", branches: "fbv", href: links.songs(), branchHref: songsOf },
    {
      label: TICKETS_TITLE,
      branches: "fbv",
      href: links.tickets(),
      branchHref: ticketsOf,
    },
    { label: POSTERS_TITLE, branches: "fbvh", href: links.posters(), branchHref: postersOf },
    { label: "קלפים ומדבקות", branches: "fb" },
    { label: "תפאורות", branches: "" },
    { label: "ארגונים", branches: "" },
    { label: "ספריה", branches: "fb", href: links.library(), branchHref: libraryOf },
    { label: "פנזינים", branches: "" },
  ]);
  const games = panel("games", "משחקים", [
    { label: "חיפוש משחק", branches: "fbv", href: links.gamesSearch(), branchHref: searchOf },
    { label: "סטטיסטיקות", branches: "f" },
  ]);
  const media: MenuItem = { kind: "plain", id: "media", label: "מכבימדיה", href: null };
  return { beforeSymbol: [maccabi, people, fans], afterSymbol: [games, media] };
}

/** A section of the phone's open menu: the lines of the built pages, the names of the others. */
export type BoardSection =
  | {
      kind: "panel";
      id: SectionId;
      label: string;
      built: readonly MenuEntry[];
      soon: readonly string[];
    }
  | Extract<MenuItem, { kind: "plain" }>;

/** The phone's open menu: all the sections in the menu's order, and the ball columns they share,
 * only the branches with a page. */
export function boardOf(menu: MenuModel): {
  sections: readonly BoardSection[];
  columns: readonly Branch[];
} {
  const sections = [...menu.beforeSymbol, ...menu.afterSymbol].map((item): BoardSection => {
    if (item.kind === "plain") return item;
    const { kind, id, label, entries } = item;
    const isBuilt = (entry: MenuEntry) =>
      entry.href !== null || entry.branches.some((ball) => ball.href !== null);
    const soon = entries.filter((entry) => !isBuilt(entry)).map((entry) => entry.label);
    return { kind, id, label, built: entries.filter(isBuilt), soon };
  });
  const balls = sections.flatMap((section) =>
    section.kind === "panel" ? section.built.flatMap((entry) => entry.branches) : [],
  );
  const columns = BRANCHES.filter((branch) =>
    balls.some((ball) => ball.branch === branch && ball.href !== null),
  );
  return { sections, columns };
}

// Each section's pages, by path; a section adds its pattern when its first page is built.
const SECTION_PATHS: readonly (readonly [RegExp, SectionId])[] = [
  // The game search: /games.
  [/^\/games$/, "games"],
  // A game page: /<sport>/games/<id>.
  [new RegExp(`^/(${SPORTS.join("|")})/games/[1-9]\\d*$`), "games"],
  // The seasons portal and a season page: /seasons, /<sport>/seasons/<slug> (under the Maccabi heading).
  [new RegExp(`^/(seasons|(${SPORTS.join("|")})/seasons/\\d{4}(-\\d{2})?)$`), "maccabi"],
  // The venues portal and a venue page: /venues, /<sport>/venues/<id> (under the Maccabi heading).
  [new RegExp(`^/(venues|(${SPORTS.join("|")})/venues/[1-9]\\d*)$`), "maccabi"],
  // The opponents portal and an opponent page: /opponents, /<sport>/opponents/<id> (under the Maccabi heading).
  [new RegExp(`^/(opponents|(${SPORTS.join("|")})/opponents/[1-9]\\d*)$`), "maccabi"],
  // The competitions list and a competition page: /competitions, /<sport>/competitions/<id>.
  [new RegExp(`^/(competitions|(${SPORTS.join("|")})/competitions/[1-9]\\d*)$`), "maccabi"],
  // The players portal and a player page: /players, /players/<id>.
  [/^\/players(\/[1-9]\d*)?$/, "people"],
  // A coach page: /coaches/<id>.
  [/^\/coaches\/[1-9]\d*$/, "people"],
  // The titles portal and a branch's cabinet: /titles, /<sport>/titles (under the Maccabi heading).
  [new RegExp(`^/(titles|(${SPORTS.join("|")})/titles)$`), "maccabi"],
  // The songs portal and a song page: /songs, /songs/<id>.
  [/^\/songs(\/[1-9]\d*)?$/, "fans"],
  // The tickets and posters portals: /tickets, /posters.
  [/^\/(tickets|posters)$/, "fans"],
  // The library and a book's page: /library, /library/<id>.
  [/^\/library(\/[1-9]\d*)?$/, "fans"],
];

/** The menu section of a page (marked current in the menu), or null. */
export function sectionForPath(pathname: string): SectionId | null {
  return SECTION_PATHS.find(([pattern]) => pattern.test(pathname))?.[1] ?? null;
}

export type PageLink = { href: string; label: string };

/** Where a reader of the 404 page can go on, a row each: the portals, then each branch's
 * newest season (no such row when the seasons could not be had). */
export function wayOnLinks(latest: LatestSeasons): PageLink[][] {
  const seasons = SPORTS.flatMap((sport) => {
    const newest = latest[sport][0];
    if (newest === undefined) return [];
    const label = `עונת ${newest.label} ב${SPORT_LABEL[sport]}`;
    return [{ href: paths.season(sport, newest.slug), label }];
  });
  const portals = [
    { href: paths.sportsSeasons(), label: "עונות" },
    { href: paths.opponents(), label: "יריבות" },
    { href: paths.venues(), label: "מתקנים" },
    { href: paths.competitions(), label: "מפעלים" },
    { href: paths.players(), label: "שחקנים" },
    { href: paths.songs(), label: "שירים" },
    { href: paths.tickets(), label: TICKETS_TITLE },
    { href: paths.posters(), label: POSTERS_TITLE },
    { href: paths.library(), label: "ספריה" },
    { href: paths.titles(), label: "תארים" },
  ];
  return seasons.length === 0 ? [portals] : [portals, seasons];
}
