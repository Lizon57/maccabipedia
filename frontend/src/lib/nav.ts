// The one menu definition: drives the header panels and the phone drawer (D71).
// A link whose page does not exist yet has href null and renders as grey text, never an <a>.
// When a page is built, its entry becomes a link here.
import type { Sport } from "./api/types";
import { SPORT_LABEL } from "./labels";
import { SPORTS } from "./params";

export type SectionId = "seasons" | "games" | "people" | "titles" | "history" | "fans" | "media";
export type MenuLink = { label: string; href: string | null }; // null: not built yet
export type MenuGroup = { title: string | null; links: readonly MenuLink[] };
export type MenuItem =
  | { kind: "panel"; id: SectionId; label: string; groups: readonly MenuGroup[] }
  | { kind: "plain"; id: SectionId; label: string; href: string | null };
export type Menu = { beforeSymbol: readonly MenuItem[]; afterSymbol: readonly MenuItem[] };

const soon = (label: string): MenuLink => ({ label, href: null });

const SEARCH_GAME = soon("חיפוש משחק");
const STATS = soon("סטטיסטיקות");

// No season page yet: each sport's column holds only a grey "כל העונות". The season page
// task adds the latest seasons here as links.
function seasonsGroup(sport: Sport): MenuGroup {
  return { title: `עונות ${SPORT_LABEL[sport]}`, links: [soon("כל העונות")] };
}

export function buildMenu(): Menu {
  const seasons: MenuItem = {
    kind: "panel",
    id: "seasons",
    label: "עונות",
    groups: [
      ...SPORTS.map(seasonsGroup),
      { title: "חיפוש ונתונים", links: [SEARCH_GAME, STATS, soon("מפעלים")] },
    ],
  };
  const games: MenuItem = {
    kind: "panel",
    id: "games",
    label: "משחקים",
    groups: [{ title: null, links: [SEARCH_GAME, STATS] }],
  };
  const people: MenuItem = {
    kind: "panel",
    id: "people",
    label: "שחקנים וצוות",
    groups: [{ title: null, links: [soon("שחקנים"), soon("אנשי צוות")] }],
  };
  const titles: MenuItem = { kind: "plain", id: "titles", label: "תארים", href: null };
  const history: MenuItem = {
    kind: "panel",
    id: "history",
    label: "ההיסטוריה",
    groups: [{ title: null, links: [soon("ההיסטוריה"), soon("מתקנים"), soon("מדים")] }],
  };
  const fans: MenuItem = {
    kind: "panel",
    id: "fans",
    label: "אוהדים ותרבות",
    groups: [
      {
        title: null,
        links: [
          soon("שירים"),
          soon("כרטיסים ומנויים"),
          soon("כרזות"),
          soon("קלפים ומדבקות"),
          soon("תפאורות"),
          soon("ארגונים"),
          soon("ספריה"),
          soon("פנזינים"),
        ],
      },
    ],
  };
  const media: MenuItem = { kind: "plain", id: "media", label: "מכבימדיה", href: null };
  return { beforeSymbol: [seasons, games, people], afterSymbol: [titles, history, fans, media] };
}

// Each section's pages, by path; a section adds its pattern when its first page is built.
const SECTION_PATHS: readonly (readonly [RegExp, SectionId])[] = [
  // A game page: /<sport>/games/<id>.
  [new RegExp(`^/(${SPORTS.join("|")})/games/[1-9]\\d*$`), "games"],
];

/** The menu section of a page (marked current in the menu), or null. */
export function sectionForPath(pathname: string): SectionId | null {
  return SECTION_PATHS.find(([pattern]) => pattern.test(pathname))?.[1] ?? null;
}
