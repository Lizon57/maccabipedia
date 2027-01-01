// The progress board (T158): every kind of page that is built, the way into it, and what it has and
// lacks. The owner's tool, in the home page's place until the real one (T33). Pure.
import type { Sport } from "../api/types";
import { formatNumber } from "../format";
import { POSTERS_TITLE, SPORT_LABEL, TICKETS_TITLE } from "../labels";
import { LIBRARY_SPORTS } from "../library/words";
import type { PageSet } from "../page-exists";
import { hasToc } from "../page-features";
import { SPORTS } from "../params";
import { BUILT, type PageKind, paths } from "../routes";
import { type RandomKind, randomPath } from "./random";

export const BOARD_TITLE = "לוח התקדמות";
export const BOARD_LEAD =
  "מה יש בכל סוג עמוד ומה עוד חסר בו. כל לחיצה על כדור פותחת עמוד אקראי מהענף.";

export type BoardIcon = "season" | "game" | "player" | "opponent" | "song" | "titles" | "venue";
export type Feature = "toc" | "notes" | "adjacent" | "filter";
export const FEATURE_LABEL: Readonly<Record<Feature, string>> = {
  toc: "תוכן עניינים",
  notes: "הערות",
  adjacent: "קודם והבא",
  filter: "סינון",
};

type Line = {
  label: string;
  icon: BoardIcon;
  /** What its pages have, the contents list apart: that one is asked of `page-features.json`.
   * `e2e/home.spec.ts` holds each mark against a page of the kind. */
  has: readonly Exclude<Feature, "toc">[];
} & (
  | {
      group: "pages";
      random: RandomKind | null;
      count: (pages: PageSet) => number;
      /** Where a ball leads with nothing random; without it, to the branch's cabinet. */
      open?: (sport: Sport) => string;
      /** The branches that have a ball; without it, all. */
      sports?: readonly Sport[];
    }
  | { group: "portals"; href: string }
);

const perSport = (
  pages: PageSet,
  list: "seasons" | "games" | "opponents" | "venues" | "competitions",
): number => [...pages.sports.values()].reduce((sum, sport) => sum + sport[list].size, 0);

/** Every kind of page, in the board's order; null: not built yet. A new kind with no line here fails
 * the type check, and a built one that is still null fails `board.test.ts`. */
export const BOARD: Readonly<Record<Exclude<PageKind, "home">, Line | null>> = {
  season: {
    group: "pages",
    label: "עמוד עונה",
    icon: "season",
    has: ["notes", "adjacent"],
    random: "season",
    count: (pages) => perSport(pages, "seasons"),
  },
  game: {
    group: "pages",
    label: "עמוד משחק",
    icon: "game",
    has: ["notes", "adjacent"],
    random: "game",
    count: (pages) => perSport(pages, "games"),
  },
  player: {
    group: "pages",
    label: "עמוד שחקן",
    icon: "player",
    has: ["notes"],
    random: "player",
    count: (pages) => pages.players.size,
  },
  coach: {
    group: "pages",
    label: "עמוד מאמן",
    icon: "player",
    has: [],
    random: null,
    count: (pages) => pages.coaches.size,
  },
  opponent: {
    group: "pages",
    label: "עמוד יריבה",
    icon: "opponent",
    has: [],
    random: "opponent",
    count: (pages) => perSport(pages, "opponents"),
  },
  venue: {
    group: "pages",
    label: "עמוד מתקן",
    icon: "venue",
    has: [],
    random: "venue",
    count: (pages) => perSport(pages, "venues"),
  },
  competition: {
    group: "pages",
    label: "עמוד מפעל",
    icon: "titles",
    has: [],
    random: "competition",
    count: (pages) => perSport(pages, "competitions"),
  },
  song: {
    group: "pages",
    label: "עמוד שיר",
    icon: "song",
    has: ["notes"],
    random: "song",
    count: (pages) => pages.songs.size,
  },
  libraryItem: {
    group: "pages",
    label: "עמוד ספר",
    icon: "titles",
    has: [],
    random: null,
    count: (pages) => pages.library.size,
    open: (sport) => paths.library({ sport }),
    sports: LIBRARY_SPORTS,
  },
  // One a branch: its ball opens it, nothing is random.
  cabinet: {
    group: "pages",
    label: "ארון תארים",
    icon: "titles",
    has: [],
    random: null,
    count: () => SPORTS.length,
  },
  sportsSeasons: {
    group: "portals",
    label: "עונות",
    icon: "season",
    has: ["filter"],
    href: paths.sportsSeasons(),
  },
  players: {
    group: "portals",
    label: "שחקנים",
    icon: "player",
    has: ["filter"],
    href: paths.players(),
  },
  opponents: {
    group: "portals",
    label: "יריבות",
    icon: "opponent",
    has: ["filter"],
    href: paths.opponents(),
  },
  venues: {
    group: "portals",
    label: "מתקנים",
    icon: "venue",
    has: ["filter"],
    href: paths.venues(),
  },
  competitions: {
    group: "portals",
    label: "מפעלים",
    icon: "titles",
    has: [],
    href: paths.competitions(),
  },
  songs: { group: "portals", label: "שירים", icon: "song", has: ["filter"], href: paths.songs() },
  tickets: {
    group: "portals",
    label: TICKETS_TITLE,
    icon: "game",
    has: ["filter"],
    href: paths.tickets(),
  },
  posters: {
    group: "portals",
    label: POSTERS_TITLE,
    icon: "game",
    has: ["filter"],
    href: paths.posters(),
  },
  library: {
    group: "portals",
    label: "ספריה",
    icon: "titles",
    has: ["filter"],
    href: paths.library(),
  },
  titles: { group: "portals", label: "תארים", icon: "titles", has: [], href: paths.titles() },
  gamesSearch: {
    group: "portals",
    label: "חיפוש משחקים",
    icon: "game",
    has: ["filter"],
    href: paths.gamesSearch(),
  },
  sport: null,
};

export type BoardMark = { feature: Feature; label: string; has: boolean };
/** A branch's ball: `random` ones lead to another page at each press. */
export type BoardBall = { sport: Sport; label: string; name: string; href: string };
export type BoardRow = {
  kind: PageKind;
  label: string;
  icon: BoardIcon;
  marks: BoardMark[];
};
export type BoardModel = {
  /** How many pages there are is null when the list of pages could not be had. */
  pages: (BoardRow & { count: string | null; random: boolean; balls: BoardBall[] })[];
  portals: (BoardRow & { href: string })[];
};

const PAGE_FEATURES: readonly Feature[] = ["toc", "notes", "adjacent"];
const PORTAL_FEATURES: readonly Feature[] = ["toc", "filter"];

export function boardModel(known: PageSet | null): BoardModel {
  const model: BoardModel = { pages: [], portals: [] };
  for (const [key, line] of Object.entries(BOARD)) {
    const kind = key as Exclude<PageKind, "home">;
    if (line === null || !BUILT[kind]) continue;
    const { label, icon } = line;
    const has = (feature: Feature) =>
      feature === "toc" ? hasToc(kind) : line.has.includes(feature);
    const marks = (line.group === "pages" ? PAGE_FEATURES : PORTAL_FEATURES).map((feature) => ({
      feature,
      label: FEATURE_LABEL[feature],
      has: has(feature),
    }));
    if (line.group === "portals") {
      model.portals.push({ kind, label, icon, marks, href: line.href });
      continue;
    }
    const { random, open = paths.cabinet, sports = SPORTS } = line;
    model.pages.push({
      kind,
      label,
      icon,
      marks,
      count: known === null ? null : formatNumber(line.count(known)),
      random: random !== null,
      balls: sports.map((sport) => ({
        sport,
        label: SPORT_LABEL[sport],
        name: `${label}${random === null ? "" : " אקראי"}, ${SPORT_LABEL[sport]}`,
        href: random === null ? open(sport) : randomPath(random, sport),
      })),
    });
  }
  return model;
}
